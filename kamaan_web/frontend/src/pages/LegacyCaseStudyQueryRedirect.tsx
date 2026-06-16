import { Navigate, useSearchParams } from 'react-router-dom';

/** Supports old URLs like /case-study?slug=foo when SPA is served at site root. */
export function LegacyCaseStudyQueryRedirect() {
  const [params] = useSearchParams();
  const slug = (params.get('slug') || '').trim();
  if (slug) return <Navigate to={`/case-study/${encodeURIComponent(slug)}`} replace />;
  return <Navigate to="/works" replace />;
}
