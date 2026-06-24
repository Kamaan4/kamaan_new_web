const services = [
  { num: '01', name: 'Operations Management', tags: ['SOPs', 'Process Design', 'Team Systems'] },
  { num: '02', name: 'eCommerce Growth', tags: ['Store Ops', 'CRO', 'Revenue Scaling'] },
  { num: '03', name: 'Shopify', tags: ['Development', 'Conversion Rate Optimization', 'Apps'] },
  { num: '04', name: 'Paid Marketing', tags: ['Meta Ads', 'Google Ads', 'Email Marketing'] },
  { num: '05', name: 'Sales Operations', tags: ['CRM', 'Cold Outreach', 'Closing'] },
];

export default function ServicesSection() {
  return (
    <section className="services-section" id="services">
      <div className="services-header">
        <div className="services-title">
          <span className="blue">SERVICE</span><br />
          <span>OFFER</span><span className="script">ings</span>
        </div>
      </div>

      <div className="services-list">
        {services.map((s) => (
          <div key={s.num} className="service-row">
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
