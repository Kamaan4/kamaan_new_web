import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AdminAuthProvider, useAdminAuth } from './AdminAuthContext';
import { AdminShell } from './components/AdminShell';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { BlogAdminPage } from './pages/BlogAdminPage';
import { ReviewsAdminPage } from './pages/ReviewsAdminPage';
import { ServicesAdminPage } from './pages/ServicesAdminPage';
import { SiteSettingsPage } from './pages/SiteSettingsPage';
import { TeamIntroPage } from './pages/TeamIntroPage';
import { TeamPageAdmin } from './pages/TeamPageAdmin';
import { TrustedFoundersPage } from './pages/TrustedFoundersPage';
import { OurWorksGalleryAdminPage } from './pages/OurWorksGalleryAdminPage';
import { ServicesGalleryAdminPage } from './pages/ServicesGalleryAdminPage';
import { WorksAdminPage } from './pages/WorksAdminPage';
import './admin.css';

function AdminProtectedRoutes() {
  const { auth } = useAdminAuth();
  const location = useLocation();

  if (auth.status === 'loading') {
    return (
      <div className="k-admin">
        <p className="k-admin__loading k-admin__login">Loading CMS…</p>
      </div>
    );
  }

  if (auth.status === 'guest') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return (
    <Routes>
      <Route element={<AdminShell />}>
        <Route index element={<Navigate to="works" replace />} />
        <Route path="works" element={<WorksAdminPage />} />
        <Route path="blog" element={<BlogAdminPage />} />
        <Route path="settings" element={<SiteSettingsPage />} />
        <Route path="services" element={<ServicesAdminPage />} />
        <Route path="services-gallery" element={<ServicesGalleryAdminPage />} />
        <Route path="confessions" element={<ReviewsAdminPage />} />
        <Route path="reviews" element={<Navigate to="/admin/confessions" replace />} />
        <Route path="founders" element={<TrustedFoundersPage />} />
        <Route path="our-works-gallery" element={<OurWorksGalleryAdminPage />} />
        <Route path="team-intro" element={<TeamIntroPage />} />
        <Route path="team-page" element={<TeamPageAdmin />} />
        <Route path="*" element={<Navigate to="works" replace />} />
      </Route>
    </Routes>
  );
}

export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route path="*" element={<AdminProtectedRoutes />} />
      </Routes>
    </AdminAuthProvider>
  );
}
