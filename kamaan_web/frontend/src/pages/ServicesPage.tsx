import { Helmet } from 'react-helmet-async';
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import servicesMainHtml from '@/markup/services-main.html?raw';
import { renderConfessionsIntoMarquee } from '@/lib/confessionReviewsStore';
import { apiFetch } from '@/lib/api';

export function ServicesPage() {
  usePurgeSpaScrollOnUnmount();
  const { data: landingHtml = servicesMainHtml } = useQuery({
    queryKey: ['services-landing'],
    queryFn: async () => {
      const data = await apiFetch<{ html_content: string }>('/api/services-landing.php');
      return data.html_content?.trim() ? data.html_content : servicesMainHtml;
    },
    placeholderData: servicesMainHtml,
  });

  useEffect(() => {
    document.body.classList.add('services-page-body');
    return () => document.body.classList.remove('services-page-body');
  }, []);

  useEffect(() => {
    const el = document.getElementById('client-confessions-marquee');
    if (el) renderConfessionsIntoMarquee(el as HTMLElement);
  }, [landingHtml]);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | null = null;
    let frame = 0;

    const run = () => {
      if (cancelled) return;
      void import('@/motion/initServicesPage').then(({ initServicesPage }) => {
        if (cancelled) return;
        dispose?.();
        dispose = initServicesPage();
      });
    };

    // After RootLayout purge + data-kamaan-route (layout effects run parent-last).
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(run);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      dispose?.();
    };
  }, [landingHtml]);

  return (
    <>
      <Helmet>
        <title>Services · Kamaan | Brand, Web & Pitch Decks</title>
      </Helmet>
      <div dangerouslySetInnerHTML={{ __html: landingHtml }} />
    </>
  );
}
