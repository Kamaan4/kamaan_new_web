import { tmAsset } from '../teamMarketingAssets';

const DEFAULT_HERO_PHOTO = tmAsset('/images/hero-photo.png');

export default function Hero({ heroPhotoSrc = DEFAULT_HERO_PHOTO }) {
  return (
    <section className="tm-hero" id="home">
      <div className="tm-hero-inner">
        <div className="tm-hero-ghost">KAMAAN</div>

        <div className="tm-hero-type-top">
          FOUNDER<br />
          <span>OPERATOR</span><br />
          <span>BUILDER</span><br />
          <span>STRATEGIST</span>
        </div>

        <p className="tm-hero-info">
          Serving US / EU / Asia
          <span className="tm-hero-info-gap" aria-hidden="true">
            {' '}
            ·{' '}
          </span>
          Islamabad, PK
        </p>
        <p className="tm-hero-year-block">
          <span className="tm-hero-est-year">2023</span>
          <span className="tm-hero-est"> EST.</span>
        </p>

        <div className="tm-hero-name-right">
          <span className="tm-hero-name-first">Aubi</span>
          <span className="tm-hero-name-last">Khan</span>
        </div>

        <div className="tm-hero-photo-wrap">
          <div className="tm-hero-photo-placeholder">
            <img src={heroPhotoSrc} alt="Aubi Khan" fetchPriority="high" decoding="async" />
          </div>
        </div>

        <a href="#work" className="tm-hero-btn">
          See My Work
        </a>
      </div>
    </section>
  );
}
