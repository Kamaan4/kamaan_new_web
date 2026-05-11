import { Link, useLocation } from 'react-router-dom';

export function SiteNav() {
  const { pathname } = useLocation();
  return (
    <nav>
      <Link to="/" className="nav-logo">
        Kamaan
      </Link>
      <ul className="nav-links">
        <li>
          <Link to="/works">Works</Link>
        </li>
        <li>
          <Link to="/services">Services</Link>
        </li>
        <li>
          <Link to="/blog" aria-current={pathname.startsWith('/blog') ? 'page' : undefined}>
            Blog
          </Link>
        </li>
        <li>
          <Link to="/contact" className="nav-cta">
            Get started →
          </Link>
        </li>
        <li>
          <Link to="/billing/">Workspace</Link>
        </li>
      </ul>
    </nav>
  );
}
