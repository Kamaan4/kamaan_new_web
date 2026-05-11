import { Helmet } from 'react-helmet-async';
import { useEffect } from 'react';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import servicesMainHtml from '@/markup/services-main.html?raw';
import { loadScript } from '@/lib/loadScript';

export function ServicesPage() {
  usePurgeSpaScrollOnUnmount();
  useEffect(() => {
    document.body.classList.add('services-page-body');
    return () => document.body.classList.remove('services-page-body');
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadScript('/js/confession-reviews-store.js')
      .then(() => {
        if (cancelled) return;
        const el = document.getElementById('client-confessions-marquee');
        if (el && window.KamaanConfessions) window.KamaanConfessions.renderIntoMarquee(el as HTMLElement);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <Helmet>
        <title>Services — Kamaan | Brand, Web & Pitch Decks</title>
      </Helmet>
      <div dangerouslySetInnerHTML={{ __html: servicesMainHtml }} />
    </>
  );
}
