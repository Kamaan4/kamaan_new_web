import { config } from './config.js';

/**
 * Forward a website lead into the ops CRM (Contact + Sales-board Deal).
 *
 * Best-effort by design: the lead has already been saved and/or emailed before
 * this runs, so a slow or down ops API must never break the public form. We use
 * a short timeout and swallow every error (logged for the operator).
 */

export type CrmLeadPayload = {
  /** contact | footer | partner | launch_checklist */
  source: string;
  email: string;
  name?: string;
  phone?: string;
  company?: string;
  service?: string;
  message?: string;
  pagePath?: string;
  utm?: { source?: string; medium?: string; campaign?: string };
};

const TIMEOUT_MS = 4000;

export async function forwardLeadToCrm(payload: CrmLeadPayload): Promise<void> {
  const base = config.opsInternalUrl?.trim();
  if (!base) return;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.leadIntakeSecret) headers['x-intake-secret'] = config.leadIntakeSecret;

    const res = await fetch(`${base.replace(/\/$/, '')}/api/crm/intake`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => res.statusText);
      console.error(`[crm-intake] ops returned ${res.status}: ${detail.slice(0, 300)}`);
    }
  } catch (e) {
    console.error('[crm-intake] forward failed:', e instanceof Error ? e.message : e);
  } finally {
    clearTimeout(timer);
  }
}
