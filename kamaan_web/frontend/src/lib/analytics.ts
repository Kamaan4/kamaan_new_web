/**
 * GA4 event helpers — thin wrapper over the gtag snippet in index.html.
 * Tracking must never break the site: every call is fire-and-forget and
 * swallows errors (ad blockers commonly remove window.gtag).
 *
 * Event names follow GA4 recommended events where one exists
 * (generate_lead); custom names use snake_case.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

type EventParams = Record<string, string | number | boolean | undefined>;

export function trackEvent(name: string, params: EventParams = {}): void {
  try {
    window.gtag?.('event', name, params);
  } catch {
    /* never let analytics break the page */
  }
}

/** Any "Book a call / meeting" CTA. `location` says which button was clicked. */
export function trackBookCallClick(location: string): void {
  trackEvent('book_call_click', { link_location: location });
}

/** WhatsApp deep-link clicks. */
export function trackWhatsAppClick(location: string): void {
  trackEvent('whatsapp_click', { link_location: location });
}

/** Successful form submission — GA4 recommended lead event. */
export function trackLead(formSource: string): void {
  trackEvent('generate_lead', { form_source: formSource });
}

/** Outbound social profile clicks (footer cards). */
export function trackSocialClick(network: string): void {
  trackEvent('social_profile_click', { network });
}
