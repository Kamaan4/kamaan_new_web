export default function Footer() {
  return (
    <footer id="contact">
      <div className="footer-top">
        <div className="footer-brand">
          <div className="footer-badge">
            <div className="footer-badge-logo">A</div>
            <div className="footer-badge-sub">Kamaan</div>
          </div>
          <div className="footer-brand-address">
            Islamabad, Pakistan<br />
            hello@kamaansolutions.com<br />
            +92 XXX XXX XXXX
          </div>
        </div>

        <div className="footer-col">
          <span className="footer-col-title">Navigate</span>
          <ul className="footer-links">
            <li><a href="#home">Home</a></li>
            <li><a href="#about">About</a></li>
            <li><a href="#work">Work</a></li>
            <li><a href="#services">Services</a></li>
            <li><a href="#contact">Contact</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <span className="footer-col-title">Contact</span>
          <ul className="footer-links">
            <li><a href="mailto:hello@kamaansolutions.com">hello@kamaansolutions.com</a></li>
            <li><a href="https://kamaansolutions.com" target="_blank" rel="noreferrer">kamaansolutions.com</a></li>
            <li><a href="https://linkedin.com/in/aubi" target="_blank" rel="noreferrer">LinkedIn</a></li>
            <li><a href="https://upwork.com" target="_blank" rel="noreferrer">Upwork</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <span className="footer-col-title">Socials</span>
          <ul className="footer-links">
            <li><a href="https://linkedin.com/in/aubi" target="_blank" rel="noreferrer">LinkedIn</a></li>
            <li><a href="#" target="_blank" rel="noreferrer">Instagram</a></li>
            <li><a href="#" target="_blank" rel="noreferrer">Twitter / X</a></li>
            <li>+92 XXX XXX XXXX</li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-copy">© 2025 Aubi — Kamaan Solutions. All rights reserved.</div>
        <div className="footer-copy">Islamabad, Pakistan — Remote-First</div>
      </div>
    </footer>
  );
}
