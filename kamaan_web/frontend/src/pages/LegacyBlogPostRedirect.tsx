import { Navigate, useParams } from 'react-router-dom';

/** Redirect old /blog/post/:slug URLs to /blog/:slug */
export function LegacyBlogPostRedirect() {
  const { slug } = useParams();
  const s = (slug || '').trim();
  if (!s) return <Navigate to="/blog" replace />;
  return <Navigate to={`/blog/${encodeURIComponent(s)}`} replace />;
}
