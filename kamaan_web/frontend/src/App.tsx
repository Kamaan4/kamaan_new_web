import { lazy, Suspense, useState, useCallback } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RootLayout } from '@/components/RootLayout';
import { HomePage } from '@/pages/HomePage';
import { WorksPage } from '@/pages/WorksPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { ServiceOfferingPage } from '@/pages/ServiceOfferingPage';
import { BlogPage } from '@/pages/BlogPage';
import { BlogPostPage } from '@/pages/BlogPostPage';
import { ContactPage } from '@/pages/ContactPage';
import { BookingPage } from '@/pages/BookingPage';
import { CaseStudyPage } from '@/pages/CaseStudyPage';
import { LegacyCaseStudyQueryRedirect } from '@/pages/LegacyCaseStudyQueryRedirect';
import { LegacyCaseStudySlugRedirect } from '@/pages/LegacyCaseStudySlugRedirect';
import { LegacyBlogPostRedirect } from '@/pages/LegacyBlogPostRedirect';
import { TeamPage } from '@/pages/TeamPage';
import { TeamMarketingPage } from '@/pages/team-marketing/TeamMarketingPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { Preloader, shouldShowPreloader } from '@/components/Preloader';
import { WhiteLabelPageFallback } from '@/components/WhiteLabelPageFallback';

const AdminApp = lazy(() => import('@/admin/AdminApp'));
// Lazy: keeps three.js + GSAP off the main bundle — they load only on /white-label.
const WhiteLabelPage = lazy(() =>
  import('@/pages/white-label/WhiteLabelPage').then((m) => ({ default: m.WhiteLabelPage })),
);

export default function App() {
  const [showPreloader, setShowPreloader] = useState(() => shouldShowPreloader());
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

        {/* Everything else shares the site header + footer (including 404). */}
        <Route path="/" element={<RootLayout />}>
          <Route index element={<HomePage />} />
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
