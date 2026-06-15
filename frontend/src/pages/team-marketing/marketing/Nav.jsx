import { Link } from 'react-router-dom';

export default function Nav() {
  return (
    <nav>
      <ul className="nav-links">
        <li><a href="#work">Work</a></li>
        <li><a href="#about">About</a></li>
        <li><a href="#services">Services</a></li>
      </ul>
      <Link to="/" className="nav-logo" style={{ textDecoration: 'none', color: 'inherit' }}>
        AUBI
      </Link>
      <a href="mailto:Hello@kamaansolutions.com" className="nav-cta">Contact</a>
    </nav>
  );
}
