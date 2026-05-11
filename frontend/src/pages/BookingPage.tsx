import { Helmet } from 'react-helmet-async';
import { useEffect } from 'react';
import bookingMainHtml from '@/markup/booking-main.html?raw';
import { loadScript } from '@/lib/loadScript';

export function BookingPage() {
  useEffect(() => {
    document.body.classList.add('booking-body');
    return () => document.body.classList.remove('booking-body');
  }, []);

  useEffect(() => {
    loadScript('/js/booking.js').catch(() => {});
  }, []);

  return (
    <>
      <Helmet>
        <title>Bookings Calendar — Kamaan</title>
      </Helmet>
      <div dangerouslySetInnerHTML={{ __html: bookingMainHtml }} />
    </>
  );
}
