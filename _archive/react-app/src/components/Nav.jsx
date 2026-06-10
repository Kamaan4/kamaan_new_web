export default function Nav() {
  return (
    <nav>
      <ul className="nav-links">
        <li><a href="#work">Work</a></li>
        <li><a href="#about">About</a></li>
        <li><a href="#services">Services</a></li>
      </ul>
      <div className="nav-logo">AUBI</div>
      <a href="mailto:hello@kamaansolutions.com" className="nav-cta">Contact</a>
    </nav>
  );
}
