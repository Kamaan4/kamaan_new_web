import { tmAsset } from '../teamMarketingAssets';

export default function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-inner">
        <div className="hero-ghost">KAMAAN</div>

        <div className="hero-type-top">
          FOUNDER<br />
          <span>OPERATOR</span><br />
          <span>BUILDER</span><br />
          <span>STRATEGIST</span>
        </div>

        <p className="hero-info">
          Serving US / EU / Asia
          <span className="hero-info-gap" aria-hidden="true">
            {' '}
            ·{' '}
          </span>
          Islamabad, PK
        </p>
        <p className="hero-year-block">
          <span className="hero-est-year">2023</span>
          <span className="hero-est"> EST.</span>
        </p>

        <div className="hero-name-right">
          <span className="hero-name-first">Aubi</span>
          <span className="hero-name-last">Khan</span>
        </div>

        <div className="hero-photo-wrap">
          <div className="hero-photo-placeholder">
            <img src={tmAsset('/images/hero-photo.png')} alt="Aubi Khan" />
          </div>
        </div>

        <a href="#work" className="hero-btn">See My Work</a>
      </div>
    </section>
  );
}
