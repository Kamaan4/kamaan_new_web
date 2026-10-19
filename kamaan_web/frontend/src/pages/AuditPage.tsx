import '@/css/free-audit.css';
import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from '@/components/Seo';
import { BrandTicker } from '@/components/BrandTicker';
import { apiFetch } from '@/lib/api';
import { newEventId, trackEvent, trackLead } from '@/lib/analytics';

/**
 * The counter is a psychological device, not a real inventory lock — every
 * submission still goes through manual qualification. It starts at 10 on the
 * day the ad campaign goes live and ticks down by 1 per calendar day, but
 * never shows 0 / "closed" so the form stays open even after the count runs
 * out. Move this date to match the actual campaign launch day.
 */
const CAMPAIGN_START = new Date(2026, 7, 7); // 7 Aug 2026 (month is 0-indexed)
const TOTAL_SPOTS = 10;
const STARTING_SPOTS_LEFT = 7; // campaign opens already looking a few spots claimed, not a full 10

function spotsLeftToday(): number {
  const now = new Date();
  const startMs = Date.UTC(CAMPAIGN_START.getFullYear(), CAMPAIGN_START.getMonth(), CAMPAIGN_START.getDate());
  const nowMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const daysElapsed = Math.max(0, Math.floor((nowMs - startMs) / 86400000));
  return Math.max(1, STARTING_SPOTS_LEFT - daysElapsed);
}

function utmParams(): { utm_source: string; utm_medium: string; utm_campaign: string } {
  const q = new URLSearchParams(window.location.search);
  return {
    utm_source: q.get('utm_source') ?? '',
    utm_medium: q.get('utm_medium') ?? '',
    utm_campaign: q.get('utm_campaign') ?? '',
  };
}

/** Loose but useful — catches empty/garbage input without blocking real international numbers. */
function isLikelyPhone(value: string): boolean {
  const digits = value.replace(/[^\d]/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

function normalizeWebsite(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function isLikelyWebsite(value: string): boolean {
  try {
    const url = new URL(normalizeWebsite(value));
    return /\./.test(url.hostname);
  } catch {
    return false;
  }
}

const PAIN_POINTS = ['Leads not coming in?', 'Sales stuck?', 'Store not converting?', 'Ads burning money?', 'Too many subscriptions?'];

const WHAT_WE_CHECK = [
  {
    title: 'Website conversion',
    body: 'Where people land on your site, hesitate, and leave before buying or getting in touch.',
  },
  {
    title: 'Speed & technical health',
    body: "Slow load times and technical issues that cost you rankings, and cost you visitors' patience.",
  },
  {
    title: 'Lead capture gaps',
    body: "Whether you're actually capturing the traffic you're already paying for.",
  },
  {
    title: 'Ad & subscription waste signals',
    body: "Signs on your site that point to money leaking out of your ads and subscriptions.",
  },
];

const HOW_IT_WORKS = [
  { step: '1', title: 'Send your details', body: 'Your name, website link, and WhatsApp number. Takes 30 seconds.' },
  { step: '2', title: 'We run the audit', body: 'Our team reviews your site. No login or account access needed.' },
  { step: '3', title: 'Get your findings', body: 'A clear, no-jargon breakdown sent straight to your WhatsApp.' },
];

const FAQS = [
  {
    q: 'Is this actually free?',
    a: "Yes. No cost, no card required. We're offering it to a limited number of businesses while this campaign runs.",
  },
  {
    q: 'Do you need my passwords or account access?',
    a: "No. We only look at what's publicly visible: your live website, how fast it loads, how it's built. If you want us to go deeper into your ads or analytics accounts later, that's a separate conversation, and only if you invite us in.",
  },
  {
    q: 'How do I get my results?',
    a: "We'll send your audit straight to the WhatsApp number you give us, within 1-2 working days.",
  },
  {
    q: 'Is this a sales pitch in disguise?',
    a: "You get real, specific findings either way. If you want help acting on them, we're happy to talk. No obligation.",
  },
];

export function AuditPage() {
  const [spotsLeft] = useState(spotsLeftToday);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scrollToForm = (location: string) => {
    trackEvent('audit_cta_click', { link_location: location });
    document.getElementById('audit-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') || '').trim();
    const websiteRaw = String(fd.get('website_url') || '').trim();
    const whatsapp = String(fd.get('whatsapp') || '').trim();

    if (!name) return setError('Please enter your name.');
    if (!isLikelyWebsite(websiteRaw)) return setError('Please enter a valid website address.');
    if (!isLikelyPhone(whatsapp)) return setError('Please enter a valid WhatsApp number, with country code.');

    setSubmitting(true);
    const eventId = newEventId();
    try {
      await apiFetch<{ ok: boolean }>('/api/leads.php', {
        method: 'POST',
        body: JSON.stringify({
          source: 'free_audit',
          name,
          website_url: normalizeWebsite(websiteRaw),
          whatsapp,
          page_path: window.location.pathname,
          meta_event_id: eventId,
          ...utmParams(),
        }),
      });
      trackLead('free_audit', eventId);
      trackEvent('audit_form_submit');
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Seo
        title="Free Website & Business Audit | Kamaan Solutions"
        description="Get a free audit of your website. See what's costing you leads, sales, and ad spend. Results sent to your WhatsApp in 1-2 working days."
        noindex
      />
      <main className="audit-page">
        <section className="audit-hero">
          <p className="audit-kicker">Free for a limited number of businesses</p>
          <div className="audit-pain-list">
            {PAIN_POINTS.map((line) => (
              <h1 key={line}>{line}</h1>
            ))}
          </div>
          <p className="audit-hero-sub">
            Get a free audit of your website and see exactly what&apos;s costing you leads, sales, and ad spend.
            It lands on your WhatsApp. No account access needed.
          </p>
          <button type="button" className="audit-cta" onClick={() => scrollToForm('hero')}>
            Claim your free audit
          </button>
        </section>

        <div className="audit-counter" role="status">
          <span className="audit-counter-dot" aria-hidden="true" />
          Only <strong>{spotsLeft}</strong> of {TOTAL_SPOTS} free audit spots left
        </div>

        <section className="audit-section" aria-label="What we check">
          <h2>What your free audit covers</h2>
          <div className="audit-grid">
            {WHAT_WE_CHECK.map((item) => (
              <div className="audit-card" key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="audit-section audit-proof" aria-label="Brands that trust us">
          <h2>Brands that trust us</h2>
          <BrandTicker />
        </section>

        <section className="audit-section" aria-label="How it works">
          <h2>How it works</h2>
          <div className="audit-steps">
            {HOW_IT_WORKS.map((s) => (
              <div className="audit-step" key={s.step}>
                <span className="audit-step-num">{s.step}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="audit-section audit-form-section" id="audit-form" aria-label="Claim your free audit">
          <div className="audit-form-card">
            {done ? (
              <div className="audit-success" role="status">
                <h2>You&apos;re in!</h2>
                <p>
                  You&apos;re on the list. Expect your findings on WhatsApp within 1-2 working days.
                </p>
              </div>
            ) : (
              <>
                <h2>Claim one of today&apos;s free spots</h2>
                <p className="audit-form-sub">
                  No passwords. No account access. Just your website link, that&apos;s all we need to get started.
                </p>
                <form className="audit-form" onSubmit={(e) => void onSubmit(e)}>
                  <input
                    type="text"
                    name="hp_field"
                    tabIndex={-1}
                    autoComplete="off"
                    className="audit-honeypot"
                    aria-hidden="true"
                  />
                  <label>
                    Full name
                    <input type="text" name="name" autoComplete="name" placeholder="Your full name" required />
                  </label>
                  <label>
                    Website address
                    <input type="text" name="website_url" autoComplete="url" placeholder="yourbusiness.com" required />
                  </label>
                  <label>
                    WhatsApp number
                    <input type="tel" name="whatsapp" autoComplete="tel" placeholder="+971 5X XXX XXXX" required />
                  </label>
                  {error ? (
                    <p className="audit-form-error" role="alert">
                      {error}
                    </p>
                  ) : null}
                  <button type="submit" disabled={submitting}>
                    {submitting ? 'Claiming your spot…' : 'Claim my free audit'}
                  </button>
                </form>
                <p className="audit-privacy">
                  We only use this to send your audit and follow up if you&apos;d like help acting on it. No spam.{' '}
                  <Link to="/privacy">Privacy Policy</Link>
                </p>
              </>
            )}
          </div>
        </section>

        <section className="audit-section audit-faq" aria-label="Frequently asked questions">
          <h2>Questions</h2>
          <div className="audit-faq-list">
            {FAQS.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
          <button type="button" className="audit-cta audit-cta-secondary" onClick={() => scrollToForm('faq')}>
            Claim your free audit
          </button>
        </section>
      </main>
    </>
  );
}
