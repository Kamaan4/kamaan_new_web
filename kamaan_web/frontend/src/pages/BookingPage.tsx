import '@/css/booking.css';
import { Helmet } from 'react-helmet-async';
import { useEffect } from 'react';
import { useSiteSettings } from '@/hooks/useSiteSettings';

export function BookingPage() {
  const { data: settings } = useSiteSettings();

  useEffect(() => {
    document.body.classList.add('booking-body');
    return () => document.body.classList.remove('booking-body');
  }, []);

  return (
    <>
      <Helmet>
        <title>
          {settings.booking_page_title} {settings.seo_site_title_suffix}
        </title>
        <meta name="description" content={settings.seo_default_description} />
      </Helmet>
      <main
        aria-label="Book a call"
        style={{ maxWidth: 1040, margin: '0 auto', padding: '140px 20px 80px' }}
      >
        <header style={{ marginBottom: 28 }}>
          <h1 style={{ margin: '0 0 10px', fontSize: 'clamp(28px, 4vw, 44px)' }}>{settings.booking_page_title}</h1>
          <p style={{ margin: 0, opacity: 0.7, fontSize: 17 }}>{settings.booking_page_subcopy}</p>
        </header>

        <div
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
            title="Booking calendar"
            width="100%"
            height="720"
            frameBorder={0}
            style={{ border: 0, width: '100%', minHeight: 720, display: 'block' }}
          />
        </div>

        <p style={{ marginTop: 18, fontSize: 14, opacity: 0.65 }}>
          {settings.booking_fallback_text}{' '}
          <a href={settings.booking_url} target="_blank" rel="noopener noreferrer">
            Open the booking page in a new tab
          </a>
          .
        </p>
      </main>
    </>
  );
}
