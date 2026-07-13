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

/**
 * Auto-reply sent to the lead themselves — a warm "we've got it, book a call"
 * acknowledgement. Best-effort: callers wrap this in try/catch so a failure
 * never affects the enquiry that was already captured.
 */
export async function sendLeadAutoReply(opts: { to: string; name?: string }): Promise<void> {
  const to = opts.to.trim();
  if (!to) return;

  const firstName = (opts.name || '').trim().split(/\s+/)[0] || 'there';
  const booking = config.bookingUrl;
  const subject = 'Thanks for reaching out to Kamaan Solutions';

  const html = `
    <div style="font-family:sans-serif;font-size:15px;line-height:1.6;color:#10213e;max-width:560px;">
      <p>Hi ${escapeHtml(firstName)},</p>
      <p>Thanks for getting in touch with <strong>Kamaan Solutions</strong> — your message has landed with us and we'll get back to you personally, usually within one business day.</p>
      <p>If you'd like to move faster, you can grab a time that suits you right here:</p>
      <p>
        <a href="${escapeHtml(booking)}" style="display:inline-block;background:#ff4d1c;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;">Book a call →</a>
      </p>
      <p style="color:#70819e;font-size:13px;">Or just reply to this email — it comes straight to our team.</p>
      <p style="margin-top:28px;">Talk soon,<br><strong>The Kamaan Solutions team</strong><br><a href="https://kamaansolutions.com" style="color:#ff4d1c;">kamaansolutions.com</a></p>
    </div>
  `.trim();

  const text = [
    `Hi ${firstName},`,
    '',
    "Thanks for getting in touch with Kamaan Solutions — your message has landed with us and we'll get back to you personally, usually within one business day.",
    '',
    `Prefer to move faster? Book a call: ${booking}`,
    '',
    'Or just reply to this email — it comes straight to our team.',
    '',
    'Talk soon,',
    'The Kamaan Solutions team',
    'https://kamaansolutions.com',
  ].join('\n');

  if (config.resendApiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: config.emailFrom, to: [to], subject, html, text }),
    });
    if (!res.ok) {
      let detail = res.statusText;
      try {
        const body = (await res.json()) as { message?: string };
        if (body.message) detail = body.message;
      } catch {
        /* ignore */
      }
      throw new Error(`Resend error (auto-reply): ${detail}`);
    }
    return;
  }

  const transport = getTransporter();
  if (!transport) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[lead-auto-reply] Email not configured — would send auto-reply to ${to}`);
      return;
    }
    throw new Error('Email is not configured (set RESEND_API_KEY on the server).');
  }
  await transport.sendMail({ from: config.emailFrom, to, subject, text, html });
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
