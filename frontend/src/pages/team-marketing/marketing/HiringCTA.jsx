import { tmAsset } from '../teamMarketingAssets';

export default function HiringCTA() {
  return (
    <section className="hiring-section">

      {/* Top: text */}
      <div className="hiring-top">
        <div className="hiring-eyebrow" style={{color: 'var(--blue)'}}>/ Now Accepting Clients</div>
        <div className="hiring-title">
          HIRING<br />
          <span style={{color: 'var(--blue)'}}>NEW</span><br />
          CLIENTS
        </div>
        <div className="hiring-subtitle">If you&apos;re past the idea stage and stuck on execution, that&apos;s exactly where I come in.</div>

        {/* CTA — desktop: inline below subtitle */}
        <div className="hiring-cta-corner">
          <div className="hiring-location">Book a free consultation call</div>
          <a href="https://calendar.app.google/iiEgTzZgiza6uzX38" target="_blank" rel="noreferrer" className="hiring-btn-primary">
            LET&apos;S TALK ↗
          </a>
        </div>
      </div>

      {/* Centre: image */}
      <div className="hiring-img-wrap">
        <img src={tmAsset('/images/hiring-cta.png')} alt="Aubi Khan — On the phone" />
      </div>

    </section>
  );
}
