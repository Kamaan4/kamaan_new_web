import '../../../css/booking.css';
import { Helmet } from 'react-helmet-async';
import { useEffect } from 'react';
import { BOOKING_URL, BOOKING_EMBED_URL } from '@/lib/booking';

export function BookingPage() {
  useEffect(() => {
    document.body.classList.add('booking-body');
    return () => document.body.classList.remove('booking-body');
  }, []);

  return (
    <>
      <Helmet>
        <title>Book a call · Kamaan</title>
      </Helmet>
      <main
        aria-label="Book a call"
        style={{ maxWidth: 1040, margin: '0 auto', padding: '140px 20px 80px' }}
      >
        <header style={{ marginBottom: 28 }}>
          <h1 style={{ margin: '0 0 10px', fontSize: 'clamp(28px, 4vw, 44px)' }}>Book a call</h1>
          <p style={{ margin: 0, opacity: 0.7, fontSize: 17 }}>
            Pick a time that works for you. Times are shown in your own timezone automatically.
          </p>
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
            src={BOOKING_EMBED_URL}
            title="Booking calendar"
            width="100%"
            height="720"
            frameBorder={0}
            style={{ border: 0, width: '100%', minHeight: 720, display: 'block' }}
          />
        </div>

        <p style={{ marginTop: 18, fontSize: 14, opacity: 0.65 }}>
          Calendar not loading?{' '}
          <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer">
            Open the booking page in a new tab
          </a>
          .
        </p>
      </main>
    </>
  );
}
