import { lazy, Suspense, useState, useCallback } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RootLayout } from '@/components/RootLayout';
import { HomePage } from '@/pages/HomePage';
import { Preloader, shouldShowPreloader } from '@/components/Preloader';
import { WhiteLabelPageFallback } from '@/components/WhiteLabelPageFallback';

// HomePage stays eager (it's the landing page / LCP). Every other route is
// code-split so it — and its page-specific CSS — loads only when visited,
// keeping the initial bundle small.
const named = <T,>(p: Promise<Record<string, T>>, key: string) => p.then((m) => ({ default: m[key] }));

const WorksPage = lazy(() => named(import('@/pages/WorksPage'), 'WorksPage'));
const ServicesPage = lazy(() => named(import('@/pages/ServicesPage'), 'ServicesPage'));
const ServiceOfferingPage = lazy(() => named(import('@/pages/ServiceOfferingPage'), 'ServiceOfferingPage'));
const BlogPage = lazy(() => named(import('@/pages/BlogPage'), 'BlogPage'));
const BlogPostPage = lazy(() => named(import('@/pages/BlogPostPage'), 'BlogPostPage'));
const ContactPage = lazy(() => named(import('@/pages/ContactPage'), 'ContactPage'));
const BookingPage = lazy(() => named(import('@/pages/BookingPage'), 'BookingPage'));
const CaseStudyPage = lazy(() => named(import('@/pages/CaseStudyPage'), 'CaseStudyPage'));
const LegacyCaseStudyQueryRedirect = lazy(() => named(import('@/pages/LegacyCaseStudyQueryRedirect'), 'LegacyCaseStudyQueryRedirect'));
const LegacyCaseStudySlugRedirect = lazy(() => named(import('@/pages/LegacyCaseStudySlugRedirect'), 'LegacyCaseStudySlugRedirect'));
const LegacyBlogPostRedirect = lazy(() => named(import('@/pages/LegacyBlogPostRedirect'), 'LegacyBlogPostRedirect'));
const TeamPage = lazy(() => named(import('@/pages/TeamPage'), 'TeamPage'));
const ChecklistPage = lazy(() => named(import('@/pages/ChecklistPage'), 'ChecklistPage'));
const AuditPage = lazy(() => named(import('@/pages/AuditPage'), 'AuditPage'));
const PrivacyPage = lazy(() => named(import('@/pages/PrivacyPage'), 'PrivacyPage'));
const TeamMarketingPage = lazy(() => named(import('@/pages/team-marketing/TeamMarketingPage'), 'TeamMarketingPage'));
const ContactCardPage = lazy(() => named(import('@/pages/ContactCardPage'), 'ContactCardPage'));
const NotFoundPage = lazy(() => named(import('@/pages/NotFoundPage'), 'NotFoundPage'));
const ImpressumPage = lazy(() => named(import('@/pages/de/ImpressumPage'), 'ImpressumPage'));
const DatenschutzPage = lazy(() => named(import('@/pages/de/DatenschutzPage'), 'DatenschutzPage'));

const AdminApp = lazy(() => import('@/admin/AdminApp'));
// Lazy: keeps three.js + GSAP off the main bundle — they load only on /white-label.
const WhiteLabelPage = lazy(() => named(import('@/pages/white-label/WhiteLabelPage'), 'WhiteLabelPage'));

export default function App() {
  const [showPreloader, setShowPreloader] = useState(
    () => shouldShowPreloader() && !window.location.pathname.startsWith('/aubi')
  );
  const handlePreloaderDone = useCallback(() => setShowPreloader(false), []);

  return (
    <>
      {showPreloader && <Preloader onDone={handlePreloaderDone} />}
      <Routes>
        {/* The CMS keeps its own chrome — no marketing header/footer. */}
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={null}>
              <AdminApp />
            </Suspense>
          }
        />

        {/* Aubi's digital business card: hidden page, no header/footer. */}
        <Route
          path="/aubi"
          element={
            <Suspense fallback={<div style={{ minHeight: '100vh', background: '#0a0a0a' }} />}>
              <ContactCardPage />
            </Suspense>
          }
        />

        {/*
          German site (QR-code launch). Same pages, German text; the /de in the
          address keeps visitors in German until they press EN. No team page,
          blog or white-label here — those addresses go to the German home page.
        */}
        <Route path="/de" element={<RootLayout />}>
          <Route index element={<HomePage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="services/:category/:slug" element={<ServiceOfferingPage />} />
          <Route path="works" element={<WorksPage />} />
          <Route path="works/:slug" element={<CaseStudyPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="booking" element={<BookingPage />} />
          <Route path="impressum" element={<ImpressumPage />} />
          <Route path="datenschutz" element={<DatenschutzPage />} />
          <Route path="*" element={<Navigate to="/de" replace />} />
        </Route>

        {/* Everything else shares the site header + footer (including 404). */}
        <Route path="/" element={<RootLayout />}>
          <Route index element={<HomePage />} />
          <Route path="free-audit" element={<AuditPage />} />
          <Route path="works" element={<WorksPage />} />
          <Route path="works/:slug" element={<CaseStudyPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="services/:category/:slug" element={<ServiceOfferingPage />} />
          <Route path="blog" element={<BlogPage />} />
          <Route path="blog/post/:slug" element={<LegacyBlogPostRedirect />} />
          <Route path="blog/:slug" element={<BlogPostPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="team/aubi" element={<TeamMarketingPage />} />
          <Route path="team/founder" element={<TeamMarketingPage />} />
          <Route path="booking" element={<BookingPage />} />
          <Route path="resources/website-launch-checklist" element={<ChecklistPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="privacy-policy" element={<Navigate to="/privacy" replace />} />
          <Route
            path="white-label"
            element={
              <Suspense fallback={<WhiteLabelPageFallback />}>
                <WhiteLabelPage />
              </Suspense>
            }
          />
          <Route path="case-study" element={<LegacyCaseStudyQueryRedirect />} />
          <Route path="case-study/:slug" element={<LegacyCaseStudySlugRedirect />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
