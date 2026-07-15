/**
 * Outbound email for Ops (invoice/quote send-to-client).
 * Uses Resend when RESEND_API_KEY is set; otherwise SMTP via raw nodemailer is not required —
 * falls back to RESEND or reports not configured.
 */

export function isOpsEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && (process.env.EMAIL_FROM || process.env.OPS_EMAIL_FROM));
}

function emailFrom(): string {
  return (process.env.OPS_EMAIL_FROM || process.env.EMAIL_FROM || "noreply@kamaan.com").trim();
}

export async function sendOpsEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("Email is not configured (set RESEND_API_KEY and EMAIL_FROM / OPS_EMAIL_FROM)");
  }

  const payload: Record<string, unknown> = {
    from: emailFrom(),
    to: [opts.to],
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
  };

  if (opts.attachments?.length) {
    payload.attachments = opts.attachments.map((a) => ({
      filename: a.filename,
      content: a.content.toString("base64"),
      content_type: a.contentType || "application/pdf",
    }));
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Email provider error (${res.status}): ${body.slice(0, 200)}`);
  }
}
