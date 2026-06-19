import { Navigate, useParams } from 'react-router-dom';
import { worksDetailPath } from '@/lib/slugify';

/** Redirect /case-study/:slug → /works/:slug */
export function LegacyCaseStudySlugRedirect() {
  const { slug } = useParams();
  const s = (slug || '').trim();
  if (s) return <Navigate to={worksDetailPath(s)} replace />;
  return <Navigate to="/works" replace />;
}
