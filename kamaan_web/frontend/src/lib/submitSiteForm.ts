import { apiFetch } from '@/lib/api';

export type SiteFormSource = 'contact' | 'footer' | 'partner';

export type SiteFormPayload = {
  source: SiteFormSource;
  name: string;
  email: string;
  message?: string;
  company?: string;
  service?: string;
  phone?: string;
  subject?: string;
  need?: string;
  /** Honeypot — must stay empty. */
  website?: string;
};

export async function submitSiteForm(payload: SiteFormPayload): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/contact-form.php', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
