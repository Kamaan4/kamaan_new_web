import { Link } from 'react-router-dom';
import { trackEvent } from '@/lib/analytics';
import { useLocale } from '@/lib/locale';
import { DE } from '@/i18n/de';

/** Homepage CTA band — black block with Playfair headline (matches `.cta-footer` in main.css). */
export function SiteCta() {
  const de = useLocale() === 'de';
  return (
    <section className="cta-footer reveal" aria-labelledby="site-cta-heading">
      <div className="cta-footer__inner" id="site-cta-content">
        <h2 id="site-cta-heading">
          {de ? DE.cta.line1 : 'Interfaces People Love'}
          <br />
          <em>{de ? DE.cta.line2 : 'Systems Businesses Trust.'}</em>
        </h2>
        <p>{de ? DE.cta.body : 'Join founders who trust Kamaan to make their vision undeniable.'}</p>
        <Link
          to={de ? '/de/contact' : '/contact'}
          className="footer-cta-btn"
          onClick={() => trackEvent('start_project_click', { link_location: 'cta_band' })}
        >
          {de ? DE.cta.button : 'Start a project'} <span aria-hidden="true">{'↗︎'}</span>
        </Link>
      </div>
    </section>
  );
}
