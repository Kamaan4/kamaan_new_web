import { Link } from 'react-router-dom';
import { trackEvent } from '@/lib/analytics';

/** Homepage CTA band — black block with Playfair headline (matches `.cta-footer` in main.css). */
export function SiteCta() {
  return (
    <section className="cta-footer reveal" aria-labelledby="site-cta-heading">
      <div className="cta-footer__inner" id="site-cta-content">
        <h2 id="site-cta-heading">
          Interfaces People Love
          <br />
          <em>Systems Businesses Trust.</em>
        </h2>
        <p>Join founders who trust Kamaan to make their vision undeniable.</p>
        <Link
          to="/contact"
          className="footer-cta-btn"
          onClick={() => trackEvent('start_project_click', { link_location: 'cta_band' })}
        >
          Start a project <span aria-hidden="true">{'\u2197\uFE0E'}</span>
        </Link>
      </div>
    </section>
  );
}
