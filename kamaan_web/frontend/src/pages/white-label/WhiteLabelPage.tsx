import { useState, type CSSProperties, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from '@/components/Seo';
import { BOOKING_URL } from '@/lib/booking';
import { submitSiteForm } from '@/lib/submitSiteForm';
import { newEventId, trackBookCallClick, trackLead, trackWhatsAppClick } from '@/lib/analytics';
import { WhiteLabelGlobe } from './WhiteLabelGlobe';
import { ResellDeck } from './ResellDeck';
import { PromiseWall } from './PromiseWall';
import { CountUp } from './CountUp';
import { BeforeAfter } from './BeforeAfter';
import { useInView } from './useInView';
import './whiteLabel.css';

/**
 * White-label partner landing page (discreet — linked from the footer, not the main nav).
 */

const WHATSAPP_URL = 'https://wa.me/923109622844?text=Hi%20Kamaan%2C%20I%27d%20like%20to%20partner%20%28white-label%29.';

const CAPABILITIES = [
  { key: 'Design', body: 'Brand identity, UI/UX, pitch decks, social and design systems. Senior craft, your logo on it.', items: ['Brand & identity', 'UI/UX', 'Pitch decks', 'Design systems'] },
  { key: 'Develop', body: 'Websites, Shopify, web & mobile apps, and integrations. Shipped clean and unbranded.', items: ['Websites', 'Shopify', 'Web & mobile apps', 'Integrations'] },
  { key: 'Market', body: 'SEO content, performance marketing, email and social. Strategy before spend.', items: ['SEO content', 'Paid performance', 'Email', 'Social'] },
  { key: 'Manage', body: 'Workflow automation, CRM and lead systems. The ops layer that keeps delivery smooth.', items: ['Automation', 'CRM & leads', 'Reporting', 'Ongoing retainers'] },
] as const;

const STEPS = [
  { n: '01', title: 'You pitch & win', body: 'You sell the work to your client under your own brand and pricing.' },
  { n: '02', title: 'We scope under NDA', body: 'We agree scope, timeline and a fixed partner rate, all covered by a signed NDA.' },
  { n: '03', title: 'We deliver in your brand', body: 'Unbranded, white-label deliverables, ready for you to hand over as your own.' },
  { n: '04', title: 'You bill your client', body: 'You keep the relationship and your margin. We stay invisible.' },
] as const;

const STATS = [
  { to: 9, suffix: '', label: 'partner agencies' },
  { to: 85, suffix: '+', label: 'projects shipped' },
  { to: 2, suffix: '', label: 'years, quietly' },
  { to: 0, suffix: '', label: 'clients ever knew' },
] as const;

const CASES = [
  {
    label: 'Client A',
    tag: 'E-commerce · furniture & interiors',
    scope: 'Brand identity + storefront rebuild',
    result: 'delivered fully white-label in 6 weeks',
    metricFrom: '2%',
    metricTo: 11,
    metricSuffix: '%',
    metricDecimals: 0,
    metricLabel: 'conversion rate',
    accent: '#ff4d1c',
  },
  {
    label: 'Client B',
    tag: 'Sport · racquet brand',
    scope: 'Seasonal campaign + content series',
    result: "shipped under the agency's name",
    metricFrom: '',
    metricTo: 2.1,
    metricSuffix: 'M',
    metricDecimals: 1,
    metricLabel: 'campaign reach',
    accent: '#0a2a6d',
  },
] as const;

const TESTIMONIALS = [
  { quote: 'They feel like our own senior team. Our clients have no idea.', role: 'Founder, boutique brand agency' },
  { quote: 'We pitched, they built, we shipped. Margins protected, deadlines hit.', role: 'Creative Director, digital studio' },
] as const;

const FAQS = [
  { q: 'How does pricing work?', a: 'You get a fixed partner rate per project or a monthly retainer. You mark it up however you like, and your client only sees your price.' },
  { q: 'What’s the typical turnaround?', a: 'Scopes are agreed up front with clear timelines. Most projects run in defined sprints so you can promise dates confidently.' },
  { q: 'Who talks to my client?', a: 'You do, always. We stay fully behind the scenes and never contact your client unless you explicitly ask us to.' },
  { q: 'Can you match my brand?', a: 'Yes. Deliverables ship unbranded or styled to your brand guidelines, ready to hand over as your own work.' },
  { q: 'What do you need to start?', a: 'A short brief and a signed NDA. From there we scope, agree a rate, and begin.' },
] as const;

/** A stylised landing-page thumbnail — branded vs unbranded — for the before/after wipe. */
function CaseMock({ label, accent, branded }: { label: string; accent: string; branded: boolean }) {
  return (
    <div className={`wl-mock${branded ? ' is-branded' : ''}`} style={branded ? ({ '--mock-accent': accent } as CSSProperties) : undefined}>
      <div className="wl-mock-bar">
        <span className="wl-mock-dot" />
        <span className="wl-mock-dot" />
        <span className="wl-mock-dot" />
        <span className="wl-mock-url">{branded ? 'client-site.com' : 'untitled-draft'}</span>
      </div>
      <div className="wl-mock-body">
        <div className="wl-mock-hero" />
        <div className="wl-mock-brand">{branded ? label : 'Unbranded'}</div>
        <div className="wl-mock-line" />
        <div className="wl-mock-line short" />
        <div className="wl-mock-btn">{branded ? 'View work' : ' '}</div>
      </div>
    </div>
  );
}

export function WhiteLabelPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [submitting, setSubmitting] = useState(false);

  // 2C — stamp / wipe reveal: looping OUR WORK → YOUR LOGO, started on scroll-in
  const handoff = useInView<HTMLDivElement>({ threshold: 0.5 });

  const onApplySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSubmitting(true);
    const eventId = newEventId();
    try {
      await submitSiteForm({
        source: 'partner',
        name: String(fd.get('name') || ''),
        email: String(fd.get('email') || ''),
        company: String(fd.get('company') || ''),
        need: String(fd.get('need') || ''),
        message: String(fd.get('message') || ''),
        website: String(fd.get('website') || ''),
        meta_event_id: eventId,
      });
      trackLead('partner', eventId);
      form.reset();
      window.alert("Thanks — we'll reply with next steps and an NDA, usually within one business day.");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not send your application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wl-page">
      <Seo
        title="White-Label Partner Programme · Kamaan"
        description="Kamaan builds design, web, and marketing work white-label, delivered under your agency's brand."
        noindex
      />

      {/* 1 — HERO */}
      <section className="wl-hero">
        <WhiteLabelGlobe className="wl-globe-canvas" />
        <div className="wl-hero-inner">
          <p className="wl-eyebrow">Partner programme</p>
          <h1 className="wl-title">Your clients. Our team. Your name on it.</h1>
          <p className="wl-sub">
            Kamaan builds design, web, and marketing work behind the scenes, delivered
            white-label, under your brand, on your timeline. Your client never sees us.
          </p>
          <div className="wl-cta-row">
            <a href="#apply" className="wl-btn wl-btn-primary">Become a partner</a>
            <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className="wl-btn wl-btn-secondary" onClick={() => trackBookCallClick('white_label_hero')}>Book a call</a>
          </div>
        </div>
        <div className="wl-trust">
          <span className="wl-trust-label">Quietly powering</span>
          <div className="wl-trust-logos">Brand studios · Digital agencies · E-commerce teams · Startups</div>
          <span className="wl-trust-wink">…we’re just not allowed to say which.</span>
        </div>
      </section>

      {/* 3 — THE OFFER (2C stamp / wipe reveal) */}
      <section className="wl-section wl-offer">
        <p className="wl-eyebrow wl-eyebrow-dark">What it is</p>
        <h2 className="wl-offer-statement">
          You sell it. <span>We build it.</span> Your brand stays front.
        </h2>
        <p className="wl-section-lead">
          White-label means the work is ours, but the credit is yours. You win the client and
          set the price; we deliver the design, development and marketing behind the scenes,
          unbranded, on time, ready for you to hand over as your own.
        </p>

        <div className={`wl-handoff${handoff.inView ? ' is-live' : ''}`} ref={handoff.ref}>
          <span className="wl-handoff-cap">we build it unbranded</span>
          <div className="wl-stamp">
            <div className="wl-stamp-work">
              <span className="wl-stamp-label">OUR&nbsp;WORK</span>
              <span className="wl-stamp-sheen" aria-hidden="true" />
            </div>
            <div className="wl-stamp-logo">YOUR&nbsp;LOGO</div>
          </div>
          <span className="wl-handoff-cap">you ship it as yours</span>
        </div>
      </section>

      {/* 4 — WHAT YOU CAN RESELL (deal & reveal deck) */}
      <section className="wl-section wl-light wl-resell-section">
        <ResellDeck items={CAPABILITIES} />
      </section>

      {/* 5 — HOW IT WORKS */}
      <section className="wl-section">
        <div className="wl-section-head">
          <p className="wl-eyebrow wl-eyebrow-dark">How it works</p>
          <h2 className="wl-h2">Four steps, fully behind the scenes</h2>
        </div>
        <ol className="wl-steps">
          {STEPS.map((s) => (
            <li key={s.n} className="wl-step">
              <span className="wl-step-n">{s.n}</span>
              <h3 className="wl-step-title">{s.title}</h3>
              <p className="wl-step-body">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 7 — THE WHITE-LABEL PROMISE (cross out the BS → standing commitments) */}
      <PromiseWall />

      {/* 8 — PROOF (stat band + anonymised cases + role-only testimonials) */}
      <section className="wl-section wl-light">
        <div className="wl-section-head">
          <p className="wl-eyebrow wl-eyebrow-dark">Proof</p>
          <h2 className="wl-h2">Delivered behind other brands</h2>
          <p className="wl-section-lead">Real outcomes, names withheld on purpose.</p>
        </div>

        <div className="wl-statband">
          {STATS.map((s) => (
            <div key={s.label} className="wl-stat">
              <span className="wl-stat-num">
                <CountUp value={s.to} suffix={s.suffix} />
              </span>
              <span className="wl-stat-label">{s.label}</span>
            </div>
          ))}
        </div>

        <p className="wl-proof-note">
          We could show you the logos. Our partners would rather we didn’t, which is exactly why
          they hired us. Drag each card to see the hand-off: unbranded build → delivered under the brand.
        </p>

        <div className="wl-case-grid">
          {CASES.map((c) => (
            <article key={c.label} className="wl-case-card">
              <BeforeAfter
                beforeLabel="Unbranded build"
                afterLabel="Delivered as brand"
                before={<CaseMock label={c.label} accent={c.accent} branded={false} />}
                after={<CaseMock label={c.label} accent={c.accent} branded />}
              />
              <span className="wl-case-tag">{c.tag}</span>
              <h3 className="wl-case-name">{c.label}</h3>
              <p className="wl-case-result">
                {c.scope}, {c.result}.
              </p>
              <p className="wl-case-metric" style={{ color: c.accent }}>
                {c.metricFrom ? (
                  <span className="wl-metric-pair">
                    <span className="wl-metric-from">{c.metricFrom}</span>
                    <span className="wl-metric-arrow">→</span>
                    <CountUp value={c.metricTo} suffix={c.metricSuffix} decimals={c.metricDecimals} />
                  </span>
                ) : (
                  <CountUp value={c.metricTo} suffix={c.metricSuffix} decimals={c.metricDecimals} />
                )}
                <span className="wl-case-metric-label">{c.metricLabel}</span>
              </p>
            </article>
          ))}
        </div>

        <div className="wl-quotes">
          {TESTIMONIALS.map((t) => (
            <figure key={t.quote} className="wl-quote">
              <blockquote>“{t.quote}”</blockquote>
              <figcaption>{t.role}</figcaption>
            </figure>
          ))}
        </div>

        <p className="wl-refs-note">References shared privately, partner-to-partner, under NDA.</p>
      </section>

      {/* 9 — APPLY (centered form) */}
      <section id="apply" className="wl-section wl-dark wl-apply">
        <div className="wl-section-head">
          <p className="wl-eyebrow">Become a partner</p>
          <h2 className="wl-h2 wl-h2-light">Let’s build under your name.</h2>
          <p className="wl-section-lead wl-section-lead-light">
            Tell us a little about your agency and what you need. We’ll reply with next steps and
            an NDA, usually within one business day.
          </p>
        </div>

        <form className="wl-form" method="post" onSubmit={(e) => void onApplySubmit(e)}>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="wl-form-honeypot" aria-hidden="true" />
          <div className="wl-form-row">
            <label className="wl-field">
              <span>Your name</span>
              <input type="text" name="name" autoComplete="name" required />
            </label>
            <label className="wl-field">
              <span>Agency / company</span>
              <input type="text" name="company" autoComplete="organization" placeholder="Your agency" required />
            </label>
          </div>
          <div className="wl-form-row">
            <label className="wl-field">
              <span>Work email</span>
              <input type="email" name="email" autoComplete="email" required />
            </label>
            <label className="wl-field">
              <span>What do you need?</span>
              <select name="need" defaultValue="">
                <option value="" disabled>Select…</option>
                <option>Design</option>
                <option>Development</option>
                <option>Marketing</option>
                <option>Ongoing partner / retainer</option>
              </select>
            </label>
          </div>
          <label className="wl-field">
            <span>Tell us more (optional)</span>
            <textarea name="message" rows={4} />
          </label>

          <div className="wl-apply-actions">
            <button type="submit" className="wl-btn wl-btn-primary" disabled={submitting}>
              {submitting ? 'Sending…' : 'Apply to partner'}
            </button>
            <p className="wl-apply-or" aria-hidden="true">
              OR
            </p>
            <div className="wl-apply-alt">
              <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className="wl-btn wl-btn-ghost" onClick={() => trackBookCallClick('white_label_footer')}>
                Book a call
              </a>
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="wl-btn wl-btn-ghost" onClick={() => trackWhatsAppClick('white_label_footer')}>
                WhatsApp
              </a>
            </div>
          </div>
        </form>

        <p className="wl-apply-foot">
          Prefer email? <a href="mailto:info@kamaansolutions.com">info@kamaansolutions.com</a>
          {' · '}
          <Link to="/privacy">Privacy Policy</Link>
        </p>
      </section>

      {/* 10 — FAQ (8A smooth accordion) */}
      <section className="wl-section">
        <div className="wl-section-head">
          <p className="wl-eyebrow wl-eyebrow-dark">Questions</p>
          <h2 className="wl-h2">Partner FAQ</h2>
        </div>
        <div className="wl-faq">
          {FAQS.map((f, i) => {
            const open = openFaq === i;
            return (
              <div key={f.q} className={`wl-faq-item${open ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="wl-faq-q"
                  aria-expanded={open}
                  onClick={() => setOpenFaq(open ? null : i)}
                >
                  {f.q}
                  <span className="wl-faq-icon" aria-hidden />
                </button>
                <div className="wl-faq-a">
                  <div className="wl-faq-a-inner">
                    <p>{f.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
