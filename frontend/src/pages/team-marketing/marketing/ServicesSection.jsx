import { useState, useRef } from 'react';
import { tmAsset } from '../teamMarketingAssets';

const services = [
  { num: '01', name: 'Operations Management', tags: ['SOPs', 'Process Design', 'Team Systems'], img: tmAsset('/images/work-card-image.png') },
  { num: '02', name: 'eCommerce Growth', tags: ['Store Ops', 'CRO', 'Revenue Scaling'], img: tmAsset('/images/story-right.png') },
  { num: '03', name: 'Shopify Development', tags: ['Liquid Dev', 'Theme Build', 'App Integration'], img: tmAsset('/images/hero-photo.png') },
  { num: '04', name: 'Paid Marketing', tags: ['Meta Ads', 'Google Ads', 'Email Marketing'], img: tmAsset('/images/featured-bg.png') },
  { num: '05', name: 'Sales Operations', tags: ['CRM', 'Cold Outreach', 'Closing'], img: tmAsset('/images/hiring-cta.png') },
];

export default function ServicesSection() {
  const [hover, setHover] = useState(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const sectionRef = useRef(null);

  function onMouseMove(e) {
    const rect = sectionRef.current.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }

  return (
    <section
      className="services-section"
      id="services"
      ref={sectionRef}
      onMouseMove={onMouseMove}
      style={{ position: 'relative' }}
    >
      {/* Floating image */}
      <div
        className="service-hover-img"
        style={{
          opacity: hover !== null ? 1 : 0,
          transform: hover !== null
            ? `translate(${pos.x + 24}px, ${pos.y - 80}px) scale(1)`
            : `translate(${pos.x + 24}px, ${pos.y - 80}px) scale(0.88)`,
        }}
      >
        {hover !== null && (
          <img src={services[hover].img} alt={services[hover].name} />
        )}
      </div>

      <div className="services-header">
        <div className="services-title">
          <span className="blue">SERVICE</span><br />
          <span>OFFER</span><span className="script">ings</span>
        </div>
        <div className="services-intro">
          Lean operations consulting for brands that want systems, not seat-warmers. Every engagement is scoped, executed, and handed off clean.
        </div>
      </div>

      <div className="services-list">
        {services.map((s, i) => (
          <div
            key={s.num}
            className="service-row"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <div className="service-num">{s.num}</div>
            <div className="service-name">{s.name}</div>
            <div className="service-tags">
              {s.tags.map((tag) => (
                <span key={tag} className="service-tag">{tag}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
