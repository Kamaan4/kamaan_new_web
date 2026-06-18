import { Helmet } from 'react-helmet-async';
import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import servicesMainHtml from '@/markup/services-main.html?raw';
import { ServicesGallerySection } from '@/components/ServicesGallerySection';
import { DEFAULT_SERVICES_GALLERY_TILES, normalizeServicesGalleryTiles } from '@/data/servicesGalleryDefaults';
import { renderConfessionsIntoMarquee } from '@/lib/confessionReviewsStore';
import { apiFetch, type ServicesGalleryPayload } from '@/lib/api';

const GALLERY_MARKER = '<!-- SERVICES_GALLERY_PLACEHOLDER -->';

function splitServicesLandingHtml(html: string): { before: string; after: string } {
  const idx = html.indexOf(GALLERY_MARKER);
  if (idx === -1) return { before: html, after: '' };
  return {
    before: html.slice(0, idx),
    after: html.slice(idx + GALLERY_MARKER.length),
  };
}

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

  const { data: galleryData } = useQuery({
    queryKey: ['services-gallery'],
    queryFn: () => apiFetch<ServicesGalleryPayload>('/api/services-gallery.php'),
    placeholderData: { tiles: DEFAULT_SERVICES_GALLERY_TILES },
  });

  const galleryTiles = useMemo(
    () => normalizeServicesGalleryTiles(galleryData?.tiles),
    [galleryData?.tiles],
  );
  const { before, after } = useMemo(() => splitServicesLandingHtml(landingHtml), [landingHtml]);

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
      <div dangerouslySetInnerHTML={{ __html: before }} />
      <ServicesGallerySection tiles={galleryTiles} />
      <div dangerouslySetInnerHTML={{ __html: after }} />
    </>
  );
}
