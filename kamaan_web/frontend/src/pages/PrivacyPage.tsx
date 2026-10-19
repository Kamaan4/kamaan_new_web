import '@/css/privacy.css';
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from '@/components/Seo';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbJsonLd } from '@/lib/structuredData';
import { SITE_URL } from '@/lib/siteUrl';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';

const LAST_UPDATED = '19 October 2026';
const LAST_UPDATED_ISO = '2026-10-19';
const CONTACT_EMAIL = DEFAULT_SITE_SETTINGS.contact_email;
const BOOKING_URL = DEFAULT_SITE_SETTINGS.booking_url;
const WHATSAPP_URL = 'https://wa.me/923109622844';
const SITE_HOST = SITE_URL.replace(/^https:\/\//, '');

const SECTIONS = [
  { id: 'who', title: 'Who we are' },
  { id: 'scope', title: 'What this covers' },
  { id: 'collect', title: 'What we collect' },
  { id: 'use', title: 'How we use it' },
  { id: 'cookies', title: 'Cookies' },
  { id: 'analytics', title: 'Analytics & ads' },
  { id: 'google', title: 'Google user data' },
  { id: 'meta', title: 'Meta data' },
  { id: 'sharing', title: 'Who we share with' },
  { id: 'retention', title: 'Retention & security' },
  { id: 'rights', title: 'Your rights' },
  { id: 'children', title: 'Children' },
  { id: 'changes', title: 'Changes' },
  { id: 'contact', title: 'Contact' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

const WEBPAGE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Privacy Policy',
  url: `${SITE_URL}/privacy`,
  dateModified: LAST_UPDATED_ISO,
  isPartOf: { '@type': 'WebSite', name: 'Kamaan Solutions', url: `${SITE_URL}/` },
  publisher: { '@type': 'Organization', name: 'Kamaan Solutions', url: `${SITE_URL}/` },
};

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function PolicySection({ id, children }: { id: SectionId; children: ReactNode }) {
  const index = SECTIONS.findIndex((s) => s.id === id);
  const title = SECTIONS[index].title;
  return (
    <section className="privacy-block" id={id} aria-labelledby={`${id}-title`}>
      <div className="privacy-block-head">
        <span className="privacy-block-num">{String(index + 1).padStart(2, '0')}</span>
        <h2 className="privacy-block-title" id={`${id}-title`}>
          {title}
        </h2>
      </div>
      <div className="privacy-block-content">{children}</div>
    </section>
  );
}

export function PrivacyPage() {
  // RootLayout resets scroll on every route change, so deep links like /privacy#google need a nudge.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, []);

  return (
    <>
      <Seo
        title="Privacy Policy · Kamaan"
        description="How Kamaan Solutions collects, uses, and protects personal data on kamaansolutions.com, our forms, and connected client tools."
      />
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Privacy Policy', path: '/privacy' },
          ]),
          WEBPAGE_SCHEMA,
        ]}
      />

      <main className="privacy-page" aria-label="Privacy policy">
        <header className="privacy-hero">
          <p className="privacy-eyebrow">
            Legal · Updated <time dateTime={LAST_UPDATED_ISO}>{LAST_UPDATED}</time>
          </p>
          <h1>Privacy Policy</h1>
          <p className="privacy-hero-sub">
            What Kamaan actually collects on this website, in our forms, and in the client tools
            we run. Plain language, no surprises.
          </p>
        </header>

        <nav className="privacy-jump" aria-label="Jump to section">
          <ul>
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="privacy-glance" aria-label="At a glance">
          <section className="privacy-glance-card privacy-glance-card--dark">
            <span className="privacy-glance-label">At a glance</span>
            <h2>What we do</h2>
            <ul>
              <li>Use what you send on forms to reply, scope work, and deliver projects.</li>
              <li>Measure the site with Google Analytics, Microsoft Clarity, and the Meta Pixel.</li>
              <li>Keep leads in our own database and CRM so the team can follow up.</li>
              <li>Connect Google or Meta accounts only when a staff member or client signs in to allow it.</li>
            </ul>
          </section>
          <section className="privacy-glance-card">
            <span className="privacy-glance-label">At a glance</span>
            <h2>What we don’t</h2>
            <ul>
              <li>Sell, rent, or trade personal data.</li>
              <li>Ask you to create an account to browse this site.</li>
              <li>Take card payments on {SITE_HOST}.</li>
              <li>Use Google data from connected accounts for advertising or to train AI models.</li>
            </ul>
          </section>
        </div>

        <div className="privacy-blocks">
          <PolicySection id="who">
            <p>
              This policy is for <strong>Kamaan Solutions</strong> (“Kamaan”, “we”, “us”), a design,
              development, and marketing studio. Our public site is{' '}
              <a href={`${SITE_URL}/`}>{SITE_HOST}</a>.
            </p>
            <p>
              Privacy questions go to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
            </p>
          </PolicySection>

          <PolicySection id="scope">
            <p>This policy applies to:</p>
            <ul>
              <li>
                Visitors to {SITE_HOST}, including the <Link to="/contact">contact</Link>,{' '}
                <Link to="/booking">booking</Link>, <Link to="/white-label">white-label</Link>,{' '}
                <Link to="/resources/website-launch-checklist">launch checklist</Link>, and{' '}
                <Link to="/free-audit">free audit</Link> pages.
              </li>
              <li>People who email us, message us on WhatsApp, or book a call.</li>
              <li>Clients and staff who use Kamaan Ops, our internal delivery platform, or a client portal we invite them to.</li>
              <li>
                Google and Meta accounts connected so we can deliver client work: Drive folders,
                Search Console, Analytics, ad accounts, and Page insights.
              </li>
            </ul>
            <p>
              It does not replace a client contract, NDA, or data-processing agreement. Where one
              of those exists, it governs that engagement.
            </p>
          </PolicySection>

          <PolicySection id="collect">
            <h3>What you give us</h3>
            <ul>
              <li>
                <strong>Contact and footer forms:</strong> name, email, phone (optional), company,
                the service you need, subject, and message.
              </li>
              <li>
                <strong>White-label partner form:</strong> the same kind of details, used to discuss
                a partnership.
              </li>
              <li>
                <strong>Website launch checklist:</strong> email, optional name, the page you were
                on, and any UTM tags in the link you followed.
              </li>
              <li>
                <strong>Free audit form:</strong> name, website address, and WhatsApp number.
              </li>
              <li>
                <strong>Booking:</strong> what you enter in the Google Calendar booking page,
                usually your name, email, and chosen time.
              </li>
              <li>
                <strong>WhatsApp:</strong> if you message us at{' '}
                <External href={WHATSAPP_URL}>+92 310 9622844</External>, WhatsApp (Meta) carries
                that chat and we read it to reply.
              </li>
            </ul>
            <h3>What’s collected automatically</h3>
            <ul>
              <li>Pages viewed, browser, device type, and approximate location from your IP address, through Google Analytics.</li>
              <li>Clicks, scrolls, and mouse movement through Microsoft Clarity heatmaps and session recordings.</li>
              <li>
                Visits and form submissions through the Meta Pixel, mirrored from our server to
                Meta’s Conversions API (details under Analytics &amp; ads).
              </li>
              <li>Hidden spam-trap fields on our forms. Anything caught there is thrown away.</li>
            </ul>
            <h3>If you work with us</h3>
            <ul>
              <li>Project files, briefs, invoices, and messages we need to do the work.</li>
              <li>Login details for Kamaan Ops or a client portal, if we invite you. A client portal shows only your own projects.</li>
            </ul>
          </PolicySection>

          <PolicySection id="use">
            <ul>
              <li>Reply to enquiries, usually within 24 hours, and see if we’re a fit.</li>
              <li>Send the checklist PDF and, now and then, a useful note. You can unsubscribe any time.</li>
              <li>Deliver your free audit and follow up on WhatsApp.</li>
              <li>Run the studio: proposals, projects, invoicing, and support.</li>
              <li>See which pages and ads work, so we can improve the site.</li>
              <li>Keep our forms safe with rate limits and spam traps.</li>
              <li>Meet our legal, tax, and accounting obligations.</li>
            </ul>
            <p>
              Form submissions are emailed to our team inbox and saved so we can follow up.
              Checklist and audit sign-ups also go into our CRM and may get an automatic reply
              with a link to book a call.
            </p>
          </PolicySection>

          <PolicySection id="cookies">
            <p>
              We don’t show a cookie wall. Analytics and advertising cookies are set by Google,
              Microsoft, and Meta when their scripts load. You can block them in your browser
              settings or with an extension, and the site still works.
            </p>
            <div className="privacy-table" role="region" aria-label="Cookies we use" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Set by</th>
                    <th scope="col">Purpose</th>
                    <th scope="col">Lasts</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>_ga</code>, <code>_ga_*</code></td>
                    <td>Google Analytics</td>
                    <td>Count visits and how the site is used, in aggregate.</td>
                    <td>Up to 2 years</td>
                  </tr>
                  <tr>
                    <td><code>_clck</code>, <code>_clsk</code></td>
                    <td>Microsoft Clarity</td>
                    <td>Tie page views into one session for heatmaps and recordings.</td>
                    <td>1 year / 1 day</td>
                  </tr>
                  <tr>
                    <td><code>_fbp</code>, <code>_fbc</code></td>
                    <td>Meta Pixel</td>
                    <td>Measure visits from our ads. Also sent with our server-side events.</td>
                    <td>About 90 days</td>
                  </tr>
                  <tr>
                    <td><code>connect.sid</code></td>
                    <td>Kamaan</td>
                    <td>Keeps staff signed in to our site editor. Never set for visitors.</td>
                    <td>7 days</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              The site also keeps two small flags in your browser’s session storage, so the intro
              animation and WhatsApp prompt only show once per visit. They never leave your device.
            </p>
            <p>
              The booking page embeds Google Calendar, which may set its own cookies. See{' '}
              <External href="https://policies.google.com/privacy">Google’s privacy policy</External>.
            </p>
          </PolicySection>

          <PolicySection id="analytics">
            <p>
              <strong>Google Analytics 4</strong> and <strong>Google Tag Manager</strong> record page
              views and actions like form submissions and booking clicks.
            </p>
            <p>
              <strong>Microsoft Clarity</strong> shows us heatmaps and anonymised session recordings
              of how people move through pages, so we can spot confusing layouts. We don’t use it
              to read what you type into forms.
            </p>
            <p>
              The <strong>Meta Pixel</strong> runs in your browser and our server sends a matching
              event to Meta’s <strong>Conversions API</strong>, so one action is counted once. When
              you submit a form, that server event can include your email and first name (hashed,
              never in plain text), your IP address, and your browser details. We don’t send this
              to any other ad network.
            </p>
            <p>
              These providers handle the data under their own policies:{' '}
              <External href="https://policies.google.com/privacy">Google</External>,{' '}
              <External href="https://privacy.microsoft.com/privacystatement">Microsoft</External>,
              and <External href="https://www.facebook.com/privacy/policy/">Meta</External>. You can
              also adjust your{' '}
              <External href="https://www.facebook.com/adpreferences">Meta ad preferences</External>.
            </p>
          </PolicySection>

          <PolicySection id="google">
            <p>
              Kamaan Ops can connect to Google so we can deliver client work. It only gets access
              when someone with the right Google account signs in and allows it. Depending on what
              is connected, that covers:
            </p>
            <ul>
              <li>
                <strong>Google Drive</strong>: creating and managing a “Kamaan Clients” folder and the
                client files inside it.
              </li>
              <li>
                <strong>Search Console</strong> (read-only): search queries, pages, and indexing for
                sites we look after.
              </li>
              <li>
                <strong>Google Analytics</strong> (read-only): traffic and conversion figures for
                sites we look after.
              </li>
              <li>
                <strong>Google Ads</strong>: spend and results through the manager account we use for
                client campaigns.
              </li>
              <li>The email address of the signed-in Google account, shown as a label.</li>
            </ul>
            <p className="privacy-note">
              Kamaan’s use and transfer of information received from Google APIs to any other app
              will adhere to the{' '}
              <External href="https://developers.google.com/terms/api-services-user-data-policy">
                Google API Services User Data Policy
              </External>
              , including the Limited Use requirements.
            </p>
            <p>In practice, we:</p>
            <ul>
              <li>Use Google data only to provide the client service it was connected for.</li>
              <li>Never sell it, use it for advertising, or use it to judge creditworthiness.</li>
              <li>Never use it to train general-purpose AI or machine-learning models.</li>
              <li>Let people view it only to run the engagement, fix a problem, or meet a legal duty.</li>
              <li>Store sign-in tokens encrypted, and delete them when the connection is removed.</li>
            </ul>
          </PolicySection>

          <PolicySection id="meta">
            <p>We use Meta data in two separate ways:</p>
            <ul>
              <li>
                <strong>On this website:</strong> the Pixel and Conversions API described above, to
                see whether our own pages and ads work.
              </li>
              <li>
                <strong>For client work in Ops:</strong> when a client’s Facebook Page, Instagram
                account, or ad account is connected, we read followers, reach, insights, and ad
                performance to report on and manage the engagement. We don’t post or send messages
                on your behalf unless that’s part of the work you hired us for.
              </li>
            </ul>
            <p>
              Access tokens are stored encrypted in our Ops database and deleted when the
              connection is removed. For website events Meta already received, we can stop sending
              new ones, but deleting past data has to be done through Meta’s own tools.
            </p>
          </PolicySection>

          <PolicySection id="sharing">
            <p>We share personal data only where we need to in order to run the studio:</p>
            <ul>
              <li><strong>Hosting:</strong> cloud servers and a PostgreSQL database that run the site and Ops.</li>
              <li><strong>Email:</strong> our email provider sends form notifications from a Kamaan address.</li>
              <li><strong>File storage:</strong> Supabase Storage holds images and downloads we publish.</li>
              <li><strong>Google, Microsoft, and Meta:</strong> for analytics, ad measurement, booking, and connected client accounts.</li>
              <li><strong>The team doing the work:</strong> Kamaan staff, and on white-label projects, the agency that hired us.</li>
              <li><strong>The law:</strong> when we’re legally required to, or to protect someone from serious harm.</li>
            </ul>
            <p>We do not sell personal information, including as defined under the CCPA / CPRA.</p>
          </PolicySection>

          <PolicySection id="retention">
            <ul>
              <li><strong>Enquiries and form records:</strong> while we may work together, then as long as tax and contract rules require.</li>
              <li><strong>Checklist sign-ups:</strong> until you unsubscribe or ask us to delete them.</li>
              <li><strong>Free audit details:</strong> until the follow-up is done or you ask us to delete them.</li>
              <li><strong>Analytics:</strong> per Google’s, Microsoft’s, and Meta’s retention settings.</li>
              <li><strong>Connected-account tokens:</strong> until the connection is removed or the engagement ends.</li>
            </ul>
            <p>
              Tokens and API keys are encrypted at rest, staff sessions use secure HTTP-only
              cookies, and our forms are rate-limited. No system is perfect. If a breach affects
              you, we’ll tell you and the relevant authorities as the law requires.
            </p>
          </PolicySection>

          <PolicySection id="rights">
            <p>
              Wherever you are, including under GDPR, UK GDPR, and CCPA / CPRA, you can ask us to:
            </p>
            <ul>
              <li>Send you a copy of the personal data we hold about you.</li>
              <li>Correct anything that’s wrong.</li>
              <li>Delete it, apart from records we must keep for legal or accounting reasons.</li>
              <li>Stop sending you checklist emails.</li>
              <li>Object to or limit how we use it, where those rights apply.</li>
            </ul>
            <p>
              Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the address (or
              with the WhatsApp number) you used. We may need to confirm it’s you, and we’ll reply
              within one month.
            </p>
            <p>
              If you connected a Google or Meta account to Ops, you can also remove Kamaan’s access
              from that account’s security settings at any time.
            </p>
          </PolicySection>

          <PolicySection id="children">
            <p>
              This site is meant for businesses and adults. We don’t knowingly collect data from
              anyone under 16. If you think we have, email us and we’ll delete it.
            </p>
          </PolicySection>

          <PolicySection id="changes">
            <p>
              If we change what we collect or how we use it, we’ll update this page and the date at
              the top. For changes that affect a client engagement, we’ll also tell the client
              contact we have on file.
            </p>
          </PolicySection>

          <PolicySection id="contact">
            <p>
              <strong>Kamaan Solutions</strong>
              <br />
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
              <br />
              <a href={`${SITE_URL}/`}>{SITE_HOST}</a>
            </p>
            <p>
              Prefer to talk? <External href={BOOKING_URL}>Book a call</External> or message us on{' '}
              <External href={WHATSAPP_URL}>WhatsApp</External>.
            </p>
          </PolicySection>
        </div>
      </main>

      <section className="privacy-cta" aria-labelledby="privacy-cta-title">
        <h2 id="privacy-cta-title">Questions about your data?</h2>
        <p>Send us the email or WhatsApp number you used. We’ll tell you what we hold, or delete it.</p>
        <div className="privacy-cta-actions">
          <a className="privacy-btn privacy-btn--accent" href={`mailto:${CONTACT_EMAIL}`}>
            Email us →
          </a>
          <Link className="privacy-btn privacy-btn--ghost" to="/contact">
            Contact form
          </Link>
        </div>
      </section>
    </>
  );
}
