/**
 * Conversion tracking — thin wrapper over the GA4 (gtag) and Meta (fbq)
 * snippets in index.html. Tracking must never break the site: every call is
 * fire-and-forget and swallows errors (ad blockers commonly remove these
 * globals entirely).
 *
 * Meta events use a shared `event_id` between the browser Pixel call here
 * and the matching server-side Conversions API call (see
 * kamaan_web/server/src/metaCapi.ts), so Meta deduplicates the two into one
 * event instead of double-counting.
 */

import { trackingAllowed } from '@/lib/consent';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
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

/**
 * SPA route change → GA4 page_view + Meta PageView. The inline snippets in
 * index.html fire both once, on the very first hard page load, but never again —
 * React Router then swaps pages client-side without a real navigation, so every
 * page after the first went untracked (no page_view, no PageView, for any route
 * a visitor reached by clicking through the site). Call this on every route
 * change EXCEPT the first, which index.html already covers.
 */
export function trackPageView(pathname: string): void {
  try {
    window.gtag?.('event', 'page_view', { page_path: pathname });
  } catch {
    /* never let analytics break the page */
  }
  try {
    window.fbq?.('track', 'PageView');
  } catch {
    /* never let analytics break the page */
  }
}

/**
 * Event id to send with a form so the server mirrors it to Meta — or
 * undefined when the visitor has not allowed tracking (German site without
 * consent), in which case the server sends nothing to Meta.
 */
export function formMetaEventId(eventId: string): string | undefined {
  return trackingAllowed() ? eventId : undefined;
}

export function newEventId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

function trackMeta(eventName: string, eventId: string): void {
  try {
    window.fbq?.('track', eventName, {}, { eventID: eventId });
  } catch {
    /* never let analytics break the page */
  }
}

/** Mirrors a click-only event (no form data) to the server so it also reaches Meta's Conversions API. */
function beaconMetaEvent(eventName: string, eventId: string): void {
  if (!trackingAllowed()) return;
  try {
    void fetch('/api/meta-events.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_name: eventName,
        event_id: eventId,
        event_source_url: window.location.href,
      }),
    });
  } catch {
    /* never let analytics break the page */
  }
}

/** formSource → Meta standard event. Keep in sync with server/src/routesForms.ts and routesLeads.ts. */
const META_LEAD_EVENT_BY_SOURCE: Record<string, string> = {
  contact: 'Lead',
  footer: 'Lead',
  launch_checklist: 'Lead',
  free_audit: 'Lead',
  partner: 'SubmitApplication',
};

/** Any "Book a call / meeting" CTA. `location` says which button was clicked. */
export function trackBookCallClick(location: string): void {
  trackEvent('book_call_click', { link_location: location });
  const eventId = newEventId();
  trackMeta('Schedule', eventId);
  beaconMetaEvent('Schedule', eventId);
}

/** WhatsApp deep-link clicks. */
export function trackWhatsAppClick(location: string): void {
  trackEvent('whatsapp_click', { link_location: location });
  const eventId = newEventId();
  trackMeta('Contact', eventId);
  beaconMetaEvent('Contact', eventId);
}

/** Visitor engaged with the booking calendar embed — the strongest signal we get from a cross-origin widget. */
export function trackBookingCalendarInteract(): void {
  trackEvent('booking_calendar_interact');
  const eventId = newEventId();
  trackMeta('CompleteRegistration', eventId);
  beaconMetaEvent('CompleteRegistration', eventId);
}

/**
 * Fires GA4 + the Meta Pixel for a successful form submission. `eventId` must be the
 * same id already sent to the server in the form payload (see newEventId()) so the
 * browser Pixel and the server-side Conversions API call dedupe into one event.
 */
export function trackLead(formSource: string, eventId: string): void {
  trackEvent('generate_lead', { form_source: formSource });
  trackMeta(META_LEAD_EVENT_BY_SOURCE[formSource] ?? 'Lead', eventId);
}

/** Outbound social profile clicks (footer cards). */
export function trackSocialClick(network: string): void {
  trackEvent('social_profile_click', { network });
}
