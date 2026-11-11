import '@/css/booking.css';
import { Seo } from '@/components/Seo';
import { useEffect, useRef } from 'react';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { trackBookCallClick, trackBookingCalendarInteract, trackEvent } from '@/lib/analytics';
import { useLocale } from '@/lib/locale';
import { DE } from '@/i18n/de';

export function BookingPage() {
  const { data: settings } = useSiteSettings();
  const de = useLocale() === 'de';
  const iframeWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.body.classList.add('booking-body');
    return () => document.body.classList.remove('booking-body');
  }, []);

  useEffect(() => {
    trackEvent('booking_page_view');
  }, []);

  // The Google calendar iframe is cross-origin, so clicks inside it are
  // invisible to us. When the window loses focus while the calendar iframe is
  // the active element, the visitor has clicked into it — the closest signal
  // to "started booking" we can get from outside.
  useEffect(() => {
    let fired = false;
    const onBlur = () => {
      if (fired) return;
      const active = document.activeElement;
      if (active?.tagName === 'IFRAME' && iframeWrapRef.current?.contains(active)) {
        fired = true;
        trackBookingCalendarInteract();
      }
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  return (
    <>
      <Seo title={de ? DE.booking.seoTitle : 'Book a call · Kamaan'}description={settings.seo_default_description} />
      <main
        aria-label={settings.booking_page_title}
        style={{ maxWidth: 1040, margin: '0 auto', padding: '140px 20px 80px' }}
      >
        <header style={{ marginBottom: 28 }}>
          <h1 style={{ margin: '0 0 10px', fontSize: 'clamp(28px, 4vw, 44px)' }}>{settings.booking_page_title}</h1>
          <p style={{ margin: 0, opacity: 0.7, fontSize: 17 }}>{settings.booking_page_subcopy}</p>
        </header>

        <div
          ref={iframeWrapRef}
          style={{
            position: 'relative',
            width: '100%',
            minHeight: 720,
            borderRadius: 16,
            overflow: 'hidden',
            boxShadow: '0 10px 40px rgba(0,0,0,0.08)',
          }}
        >
          <iframe
            src={settings.booking_embed_url}
            title={de ? DE.booking.calendarTitle : 'Booking calendar'}
            width="100%"
            height="720"
            frameBorder={0}
            style={{ border: 0, width: '100%', minHeight: 720, display: 'block' }}
          />
        </div>

        <p style={{ marginTop: 18, fontSize: 14, opacity: 0.65 }}>
          {settings.booking_fallback_text}{' '}
          <a
            href={settings.booking_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackBookCallClick('booking_page_fallback')}
          >
            {de ? DE.booking.openInTab : 'Open the booking page in a new tab'}
          </a>
          .
        </p>
      </main>
    </>
  );
}
