import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RootLayout } from '@/components/RootLayout';
import { HomePage } from '@/pages/HomePage';
import { WorksPage } from '@/pages/WorksPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { BlogPage } from '@/pages/BlogPage';
import { BlogPostPage } from '@/pages/BlogPostPage';
import { ContactPage } from '@/pages/ContactPage';
import { BookingPage } from '@/pages/BookingPage';
import { CaseStudyPage } from '@/pages/CaseStudyPage';
import { LegacyCaseStudyQueryRedirect } from '@/pages/LegacyCaseStudyQueryRedirect';

const AdminLanding = lazy(() => import('@/pages/AdminLanding'));

export default function App() {
  return (
    <Routes>
      <Route path="/booking" element={<BookingPage />} />
      <Route path="/case-study" element={<LegacyCaseStudyQueryRedirect />} />
      <Route path="/case-study/:slug" element={<CaseStudyPage />} />
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={null}>
            <AdminLanding />
          </Suspense>
        }
      />
      <Route path="/" element={<RootLayout />}>
        <Route index element={<HomePage />} />
        <Route path="works" element={<WorksPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="blog" element={<BlogPage />} />
        <Route path="blog/post/:slug" element={<BlogPostPage />} />
        <Route path="contact" element={<ContactPage />} />
      </Route>
    </Routes>
  );
}
