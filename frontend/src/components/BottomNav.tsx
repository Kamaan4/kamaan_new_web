import { Link } from 'react-router-dom';

export function BottomNav() {
  return (
    <div className="bottom-nav">
      <Link to="/" className="bottom-nav-logo">
        Kamaan
      </Link>
      <ul className="bottom-nav-links">
        <li>
          <Link to="/works">Works</Link>
        </li>
        <li>
          <Link to="/services">Services</Link>
        </li>
        <li>
          <Link to="/blog">Blog</Link>
        </li>
        <li>
          <Link to="/team">Team</Link>
        </li>
        <li>
          <Link to="/contact">Contact</Link>
        </li>
      </ul>
    </div>
  );
}
