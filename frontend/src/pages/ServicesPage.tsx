import { Helmet } from 'react-helmet-async';
import { useEffect } from 'react';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import servicesMainHtml from '@/markup/services-main.html?raw';
import { renderConfessionsIntoMarquee } from '@/lib/confessionReviewsStore';

export function ServicesPage() {
  usePurgeSpaScrollOnUnmount();
  useEffect(() => {
    document.body.classList.add('services-page-body');
    return () => document.body.classList.remove('services-page-body');
  }, []);

  useEffect(() => {
    const el = document.getElementById('client-confessions-marquee');
    if (el) renderConfessionsIntoMarquee(el as HTMLElement);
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
