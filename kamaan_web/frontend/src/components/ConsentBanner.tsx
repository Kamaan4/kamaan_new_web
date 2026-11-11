import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { readConsent, saveConsent } from '@/lib/consent';

/** Event the Datenschutz page fires to reopen the banner ("Cookie-Einstellungen ändern"). */
export const REOPEN_CONSENT_EVENT = 'kamaan:reopen-consent';

/**
 * Cookie banner for the German site. Both choices are equally easy (German
 * regulators require that). Nothing tracks until "Alle akzeptieren".
 */
export function ConsentBanner() {
  const [open, setOpen] = useState(() => readConsent() === null);

  useEffect(() => {
    const reopen = () => setOpen(true);
    window.addEventListener(REOPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(REOPEN_CONSENT_EVENT, reopen);
  }, []);

  if (!open) return null;

  const choose = (choice: 'granted' | 'denied') => {
    const wasGranted = readConsent() === 'granted';
    saveConsent(choice);
    setOpen(false);
    // Trackers can't be unloaded from a running page — reload so a withdrawn OK takes effect.
    if (wasGranted && choice === 'denied') window.location.reload();
  };

  return (
    <div className="consent-banner" role="dialog" aria-modal="false" aria-labelledby="consent-title" lang="de">
      <p className="consent-banner__title" id="consent-title">
        Cookies &amp; Statistik
      </p>
      <p className="consent-banner__text">
        Wir möchten mit Google Analytics, Microsoft Clarity und dem Meta Pixel verstehen, wie unsere Website
        genutzt wird, und unsere Werbung messen. Dafür brauchen wir Ihre Einwilligung. Sie können sie jederzeit
        auf der Seite <Link to="/de/datenschutz">Datenschutz</Link> widerrufen.
      </p>
      <div className="consent-banner__actions">
        <button type="button" className="consent-banner__btn" onClick={() => choose('denied')}>
          Nur notwendige
        </button>
        <button type="button" className="consent-banner__btn" onClick={() => choose('granted')}>
          Alle akzeptieren
        </button>
      </div>
    </div>
  );
}
