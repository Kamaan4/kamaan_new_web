import nodemailer from 'nodemailer';
import { config } from './config.js';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!config.smtpHost || !config.emailFrom) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      auth:
        config.smtpUser && config.smtpPass
          ? { user: config.smtpUser, pass: config.smtpPass }
          : undefined,
    });
  }
  return transporter;
}

export function isEmailConfigured(): boolean {
  return Boolean(config.resendApiKey || (config.smtpHost && config.emailFrom));
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fieldBlock(label: string, value: string): string {
  const v = value.trim();
  if (!v) return '';
  return `<tr><td style="padding:8px 12px 4px;font-weight:600;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:8px 12px 4px;">${escapeHtml(v).replace(/\n/g, '<br>')}</td></tr>`;
}

function buildBodies(opts: {
  sourceLabel: string;
  gmailLabel: string;
  fields: Record<string, string>;
}): { html: string; text: string } {
  const rows = Object.entries(opts.fields)
    .map(([label, value]) => fieldBlock(label, value))
    .filter(Boolean)
    .join('');

  const html = `
    <p style="font-family:sans-serif;font-size:14px;">New submission from <strong>${escapeHtml(opts.sourceLabel)}</strong>.</p>
    <p style="font-family:sans-serif;font-size:12px;color:#666;">Gmail label: <strong>${escapeHtml(opts.gmailLabel)}</strong></p>
    <table style="font-family:sans-serif;font-size:14px;border-collapse:collapse;max-width:640px;">${rows}</table>
  `.trim();

  const textLines = [
    `New submission from ${opts.sourceLabel}`,
    `Gmail label: ${opts.gmailLabel}`,
    '',
    ...Object.entries(opts.fields)
      .filter(([, v]) => v.trim())
      .map(([k, v]) => `${k}: ${v.trim()}`),
  ];

  return { html, text: textLines.join('\n') };
}

async function sendViaResend(opts: {
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  gmailLabel: string;
}): Promise<void> {
  const payload: Record<string, unknown> = {
    from: config.emailFrom,
    to: [config.contactFormTo],
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
    reply_to: opts.replyTo?.trim() || undefined,
    headers: {
      'X-Kamaan-Form-Label': opts.gmailLabel,
    },
  };
  if (config.contactFormCc.length) {
    payload.cc = config.contactFormCc;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (res.ok) return;

  let detail = res.statusText;
  try {
    const body = (await res.json()) as { message?: string };
    if (body.message) detail = body.message;
  } catch {
    /* ignore */
  }
  throw new Error(`Resend error: ${detail}`);
}

async function sendViaSmtp(opts: {
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  gmailLabel: string;
}): Promise<void> {
  const transport = getTransporter();
  if (!transport) {
    throw new Error('SMTP is not configured (SMTP_HOST).');
  }

  await transport.sendMail({
    from: config.emailFrom,
    to: config.contactFormTo,
    cc: config.contactFormCc.length ? config.contactFormCc.join(', ') : undefined,
    replyTo: opts.replyTo?.trim() || undefined,
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
    headers: {
      'X-Kamaan-Form-Label': opts.gmailLabel,
    },
  });
}

export async function sendSiteFormEmail(opts: {
  subject: string;
  sourceLabel: string;
  gmailLabel: string;
  fields: Record<string, string>;
  replyTo?: string;
}): Promise<void> {
  const { html, text } = buildBodies(opts);

  if (config.resendApiKey) {
    await sendViaResend({
      subject: opts.subject,
      html,
      text,
      replyTo: opts.replyTo,
      gmailLabel: opts.gmailLabel,
    });
    return;
  }

  const transport = getTransporter();
  if (!transport) {
    if (process.env.NODE_ENV !== 'production') {
      console.info('[site-form-email] Email not configured — would send:');
      console.info(`  To: ${config.contactFormTo}`);
      if (config.contactFormCc.length) console.info(`  CC: ${config.contactFormCc.join(', ')}`);
      console.info(`  Label: ${opts.gmailLabel}`);
      console.info(`  Subject: ${opts.subject}`);
      console.info(text);
      return;
    }
    throw new Error('Email is not configured (set RESEND_API_KEY on the server).');
  }

  await sendViaSmtp({
    subject: opts.subject,
    html,
    text,
    replyTo: opts.replyTo,
    gmailLabel: opts.gmailLabel,
  });
}
