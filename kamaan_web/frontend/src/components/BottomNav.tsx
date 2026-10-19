import { Link } from 'react-router-dom';
import { SiteLogoLink } from '@/components/SiteLogoLink';

export function BottomNav() {
  return (
    <div className="bottom-nav">
      <SiteLogoLink className="bottom-nav-logo" imgClassName="bottom-nav-logo-img" />
      <ul className="bottom-nav-links">
        <li>
          <Link to="/works">Works</Link>
        </li>
        <li>
          <Link to="/services">Services</Link>
        </li>
        <li>
          <Link to="/white-label">White Label</Link>
        </li>
        <li>
          <Link to="/team">Team</Link>
        </li>
        <li>
          <Link to="/blog">Blog</Link>
        </li>
        <li>
          <Link to="/contact">Contact</Link>
        </li>
        <li>
          <Link to="/privacy">Privacy</Link>
        </li>
      </ul>
    </div>
  );
}
