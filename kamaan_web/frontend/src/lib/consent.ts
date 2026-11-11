/**
 * Cookie consent for the German site. German law (TDDDG § 25 + GDPR) requires
 * a visitor's OK before analytics/ad trackers load. On /de pages the trackers
 * in index.html stay off until the visitor accepts; the English site is
 * unchanged. Keep the storage key in sync with index.html.
 */
export const CONSENT_KEY = 'kamaan_consent_v1';
export type ConsentChoice = 'granted' | 'denied';

declare global {
  interface Window {
    __kamaanLoadTracking?: () => void;
    __kamaanTrackingLoaded?: boolean;
  }
}

export function readConsent(): ConsentChoice | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

export function saveConsent(choice: ConsentChoice): void {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    /* storage blocked — the banner will simply ask again next visit */
  }
  if (choice === 'granted') window.__kamaanLoadTracking?.();
}

export function clearConsent(): void {
  try {
    localStorage.removeItem(CONSENT_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * True when trackers may run: always on the English site, and on the German
 * site only after the visitor accepted. Also covers the server-side Meta
 * events, which must not be sent without consent either.
 */
export function trackingAllowed(): boolean {
  // A visitor who said no on the German site stays "no", even after switching to English.
  if (readConsent() === 'denied') return false;
  if (window.__kamaanTrackingLoaded) return true;
  const path = window.location.pathname;
  const german = path === '/de' || path.startsWith('/de/');
  return !german || readConsent() === 'granted';
}
