import { Link } from 'react-router-dom';

/** Homepage CTA band — black block with Playfair headline (matches `.cta-footer` in main.css). */
export function SiteCta() {
  return (
    <section className="cta-footer reveal" aria-labelledby="site-cta-heading">
      <div className="cta-footer__inner" id="site-cta-content">
        <h2 id="site-cta-heading">
          Interfaces people love.
          <br />
          <em>
            Systems businesses
            <br />
            trust.
          </em>
        </h2>
        <p>Join founders who trust Kamaan to make their vision undeniable.</p>
        <Link to="/contact" className="footer-cta-btn">
          Start a project <span aria-hidden="true">{'\u2197\uFE0E'}</span>
        </Link>
      </div>
    </section>
  );
}
