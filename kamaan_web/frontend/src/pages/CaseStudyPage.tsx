import '@/css/case-study.css';
import { Seo } from '@/components/Seo';
import { JsonLd } from '@/components/JsonLd';
import { useLayoutEffect, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import caseStudyRootHtml from '@/markup/case-study-root.html?raw';
import { initCaseStudyPage } from '@/motion/caseStudyPage';
import { breadcrumbJsonLd } from '@/lib/structuredData';

import { worksDetailPath } from '@/lib/slugify';

const CASE_STUDY_MOBILE_MQ = '(max-width: 900px)';

function isCaseStudyMobileViewport() {
  return typeof window.matchMedia === 'function' && window.matchMedia(CASE_STUDY_MOBILE_MQ).matches;
}

function syncCaseStudyScrollLock() {
  document.documentElement.classList.toggle('case-study-lock', !isCaseStudyMobileViewport());
}

function wireWorksDetailPath(slug: string) {
  const path = worksDetailPath(slug);
  window.history.replaceState(window.history.state, '', path);
}

export function CaseStudyPage() {
  const { slug: slugParam } = useParams();
  const slug = (slugParam || '').trim();

  useLayoutEffect(() => {
    if (!slug) return;
    wireWorksDetailPath(slug);

    try {
      if (sessionStorage.getItem('cs-slide-enter') === '1') {
        sessionStorage.removeItem('cs-slide-enter');
        document.body.classList.add('cs-ref-slide-enter-pending');
        requestAnimationFrame(() => {
          document.body.classList.remove('cs-ref-slide-enter-pending');
          document.body.classList.add('cs-ref-slide-entering');
        });
        const enterTimer = window.setTimeout(() => {
          document.body.classList.remove('cs-ref-slide-entering');
        }, 540);
        return () => window.clearTimeout(enterTimer);
      }
    } catch {
      /* ignore */
    }
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    syncCaseStudyScrollLock();
    document.body.className = 'case-study-page case-study-page--case-ref';

    const cleanupCaseStudy = initCaseStudyPage(slug);

    const onResize = () => syncCaseStudyScrollLock();
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      cleanupCaseStudy();
      document.documentElement.classList.remove('case-study-lock');
      document.body.classList.remove('cs-ref-slide-exiting', 'cs-ref-slide-entering', 'cs-ref-slide-enter-pending');
      document.body.className = '';
    };
  }, [slug]);

  if (!slug) {
    return <p className="case-study-error">Missing slug.</p>;
  }

  const displayTitle = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <>
      <Seo
        title={`${displayTitle} · Case Study · Kamaan`}
        description="A Kamaan case study — the strategy, design, and build behind the work."
        type="article"
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Works', path: '/works' },
          { name: displayTitle, path: worksDetailPath(slug) },
        ])}
      />
      <div key={slug} dangerouslySetInnerHTML={{ __html: caseStudyRootHtml.trim() }} />
    </>
  );
}
