import { tmAsset } from '../teamMarketingAssets';

const showcases = [
  {
    label: '/ Client Work',
    title: 'Interior Moderna',
    desc: 'Scaled a NYC interior design brand from the ground up to 8-figure revenue through ops systems, vendor management, and growth strategy.',
    tag: 'NYC · Interior Design',
    img: tmAsset('/images/Interior Moderna Logo (1).webp'),
  },
  {
    label: '/ Client Work',
    title: 'Helvetic Padel Series',
    desc: 'Operations and business strategy for Switzerland\'s largest padel league — 500+ players, multi-city league management, sponsor pipeline.',
    tag: 'Switzerland · Sports',
    img: tmAsset('/images/Helvetic logo (1).png'),
  },
  {
    label: '/ Self Funded Startup',
    title: 'Dentaria',
    desc: 'Full-scale operations and growth strategy for a premium dental brand — systems, patient experience design, and scaling infrastructure.',
    tag: 'Pakistan · Healthcare',
    img: tmAsset('/images/Dentaria Logo-18 (1).png'),
  },
];

export default function WorkGrid() {
  return (
    <section className="work-section" id="work">
      <div className="showcase-grid">
        {showcases.map((s, i) => (
          <div key={i} className="showcase-col">
            <div className="showcase-top">
              <div className="showcase-label">{s.label}</div>
              <div className="showcase-title">{s.title}</div>
              <div className="showcase-desc">{s.desc}</div>
              <div className="showcase-tag">{s.tag}</div>
            </div>
            <div className="showcase-bottom">
              <div className="showcase-thumb">
                <img src={s.img} alt={s.title} />
              </div>
              <div className="showcase-arrow">↗</div>
            </div>
          </div>
        ))}

        {/* Tall vertical card — rightmost */}
        <div className="work-card-tall">
          <div className="work-card-tall-img">
            <img src={tmAsset('/images/work-card-image.png')} alt="Kamaan Solutions" />
          </div>
          <div className="work-card-tall-text">
            <div className="work-card-tall-vertical">KAMAAN</div>
            <div className="work-card-tall-label">/ Studio</div>
            <div className="work-card-tall-script">Kamaan</div>
            <div className="work-card-tall-name">SOLUTIONS</div>
          </div>
        </div>
      </div>
    </section>
  );
}
