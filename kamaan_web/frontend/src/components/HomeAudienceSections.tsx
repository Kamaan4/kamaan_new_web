import { Link } from 'react-router-dom';
import { JsonLd } from '@/components/JsonLd';

const AUDIENCES = [
  {
    index: '01',
    title: 'Startups & founders',
    body: 'As a creative agency for startups, we help founders turn an idea into a brand, website, and launch-ready marketing system.',
  },
  {
    index: '02',
    title: 'E-commerce brands',
    body: 'Shopify stores, product pages, and campaigns built to convert browsers into buyers.',
  },
  {
    index: '03',
    title: 'B2B & SaaS companies',
    body: 'Websites, dashboards, and content that explain complex products clearly and generate qualified leads.',
  },
  {
    index: '04',
    title: 'Agencies & white-label partners',
    body: 'Design, development, and marketing delivered behind the scenes under your brand, through our white-label partner programme.',
  },
] as const;

const FAQS = [
  {
    q: 'What does a full-service digital agency do?',
    a: 'Strategy, branding, web design, development, and marketing under one team instead of separate vendors.',
  },
  {
    q: 'What services does Kamaan offer?',
    a: 'Design (brand identity, UI/UX), development (websites, Shopify, SaaS, dashboards), marketing (paid media, social, content, analytics), and ongoing management and retainers.',
  },
  {
    q: 'Do you work with startups and brands outside Pakistan?',
    a: 'Yes — remotely with founders and brands internationally, including clients in the UK, USA, and Switzerland.',
  },
  {
    q: 'Can agencies hire Kamaan white-label?',
    a: "Yes — design, development, and marketing delivered unbranded under the partner agency's brand.",
  },
] as const;

const WHITE_LABEL_PHRASE = "partner agency's brand";

function faqAnswer(answer: string) {
  if (!answer.includes(WHITE_LABEL_PHRASE)) return answer;
  const [before, after] = answer.split(WHITE_LABEL_PHRASE);
  return (
    <>
      {before}
      <Link to="/white-label">{WHITE_LABEL_PHRASE}</Link>
      {after}
    </>
  );
}

function audienceBody(body: string) {
  const phrase = 'white-label partner programme';
  if (!body.includes(phrase)) return body;
  const [before, after] = body.split(phrase);
  return (
    <>
      {before}
      <Link to="/white-label">{phrase}</Link>
      {after}
    </>
  );
}

export function HomeAudienceSection() {
  return (
    <section className="home-help" aria-labelledby="home-help-title">
      <h2 id="home-help-title" className="home-help__title reveal">
        Who we help
      </h2>
      <p className="home-help__intro reveal">
        Founders, stores, product companies, and partner agencies. Explore{' '}
        <Link to="/services">our services</Link>, or <Link to="/works">see our work</Link>.
      </p>
      <div className="home-help__grid">
        {AUDIENCES.map((item) => (
          <article key={item.index} className="home-help__card reveal">
            <span className="home-help__index">{item.index}</span>
            <h3>{item.title}</h3>
            <p>{audienceBody(item.body)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function HomeFaqSection() {
  return (
    <section className="home-faq" aria-labelledby="home-faq-title">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        }}
      />
      <h2 id="home-faq-title" className="home-faq__title reveal">
        Frequently asked questions
      </h2>
      <div className="home-faq__list">
        {FAQS.map((item) => (
          <details key={item.q} className="home-faq__item">
            <summary>{item.q}</summary>
            <p>{faqAnswer(item.a)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
