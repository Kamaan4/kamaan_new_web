import { Seo } from '@/components/Seo';
import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import servicesMainHtml from '@/markup/services-main.html?raw';
import servicesMainHtmlDe from '@/markup/services-main.de.html?raw';
import { useLocale } from '@/lib/locale';
import { ServicesGalleryPortal } from '@/components/ServicesGallerySection';
import { DEFAULT_SERVICES_GALLERY_TILES, normalizeServicesGalleryTiles } from '@/data/servicesGalleryDefaults';
import { renderConfessionsIntoMarquee } from '@/lib/confessionReviewsStore';
import { apiFetch, type ServicesGalleryPayload } from '@/lib/api';

const GALLERY_MARKER = '<!-- SERVICES_GALLERY_PLACEHOLDER -->';
const GALLERY_MOUNT_HTML = '<div id="services-gallery-mount" class="services-v2-frame-visual"></div>';

function injectGalleryMount(html: string): string {
  if (html.includes('id="services-gallery-mount"')) return html;
  if (html.includes(GALLERY_MARKER)) {
    return html.replace(GALLERY_MARKER, GALLERY_MOUNT_HTML);
  }
  return html;
}

export function ServicesPage() {
  usePurgeSpaScrollOnUnmount();
  const de = useLocale() === 'de';
  const { data: cmsLandingHtml = servicesMainHtml } = useQuery({
    queryKey: ['services-landing'],
    queryFn: async () => {
      const data = await apiFetch<{ html_content: string }>('/api/services-landing.php');
      return data.html_content?.trim() ? data.html_content : servicesMainHtml;
    },
    placeholderData: servicesMainHtml,
    enabled: !de,
  });
  // The German page always uses its own hand-written markup (the CMS copy is English).
  const landingHtml = de ? servicesMainHtmlDe : cmsLandingHtml;

  const { data: galleryData } = useQuery({
    queryKey: ['services-gallery'],
    queryFn: () => apiFetch<ServicesGalleryPayload>('/api/services-gallery.php'),
    placeholderData: { tiles: DEFAULT_SERVICES_GALLERY_TILES },
  });

  const galleryTiles = useMemo(
    () => normalizeServicesGalleryTiles(galleryData?.tiles),
    [galleryData?.tiles],
  );
  const pageHtml = useMemo(() => injectGalleryMount(landingHtml), [landingHtml]);

  useEffect(() => {
    document.body.classList.add('services-page-body');
    return () => document.body.classList.remove('services-page-body');
  }, []);

  useEffect(() => {
    const el = document.getElementById('client-confessions-marquee');
    if (el) renderConfessionsIntoMarquee(el as HTMLElement);
  }, [pageHtml]);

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
  }, [pageHtml]);

  return (
    <>
      {de ? (
        <Seo
          title="Leistungen · Kamaan | Design, Entwicklung, Marketing & Management"
          description="Design, Entwicklung, Marketing und Management aus einer Hand – strategische Arbeit vom Briefing bis zum fertigen Ergebnis."
        />
      ) : (
        <Seo
          title="Services · Kamaan | Design, Development, Marketing & Management"
          description="Design, development, marketing, and management under one team — strategy-led work from brief to shipped."
        />
      )}
      <div dangerouslySetInnerHTML={{ __html: pageHtml }} />
      <ServicesGalleryPortal tiles={galleryTiles} landingRevision={pageHtml} />
    </>
  );
}
