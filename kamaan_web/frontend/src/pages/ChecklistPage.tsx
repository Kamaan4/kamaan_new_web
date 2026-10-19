import '@/css/checklist.css';
import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { Seo } from '@/components/Seo';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbJsonLd } from '@/lib/structuredData';
import { apiFetch } from '@/lib/api';
import { newEventId, trackEvent, trackLead } from '@/lib/analytics';

const PDF_PATH = '/downloads/kamaan-website-launch-checklist.pdf';

/** UTM params captured from the current URL so we know where each lead came from. */
function utmParams(): { utm_source: string; utm_medium: string; utm_campaign: string } {
  const q = new URLSearchParams(window.location.search);
  return {
    utm_source: q.get('utm_source') ?? '',
    utm_medium: q.get('utm_medium') ?? '',
    utm_campaign: q.get('utm_campaign') ?? '',
  };
}

export function ChecklistPage() {
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const fd = new FormData(e.currentTarget);
    setSubmitting(true);
    const eventId = newEventId();
    try {
      await apiFetch<{ ok: boolean }>('/api/leads.php', {
        method: 'POST',
        body: JSON.stringify({
          source: 'launch_checklist',
          name: String(fd.get('name') || ''),
          email: String(fd.get('email') || ''),
          website: String(fd.get('website') || ''),
          page_path: window.location.pathname,
          meta_event_id: eventId,
          ...utmParams(),
        }),
      });
      trackLead('launch_checklist', eventId);
      trackEvent('checklist_download');
      setDone(true);
      // Kick off the download right away — the success box keeps a manual link.
      window.location.assign(PDF_PATH);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save your email. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Seo
        title="Free Website Launch Checklist | Kamaan"
        description="The 25-point checklist we run before every client website goes live — design, speed, SEO, tracking, and security. Free PDF download."
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Website Launch Checklist', path: '/resources/website-launch-checklist' },
        ])}
      />
      <main className="checklist-page" aria-label="Website launch checklist download">
        <p className="checklist-kicker">Free download</p>
        <h1>The Website Launch Checklist</h1>
        <p className="checklist-sub">
          The exact 25-point pre-launch check we run on every client project — covering design,
          speed, SEO, tracking, and security. Use it before your next launch and catch the
          problems that cost traffic and trust later.
        </p>

        <div className="checklist-card">
          {done ? (
            <div className="checklist-success" role="status">
              Your download is starting. If it doesn&apos;t,{' '}
              <a href={PDF_PATH} download>
                click here to get the checklist
              </a>
              . We&apos;ve also saved your email — if you ever want help with a launch, just reply
              to any note from us.
            </div>
          ) : (
            <>
              <h2>Get the checklist</h2>
              <p>Enter your email and the PDF downloads instantly. No spam — ever.</p>
              <form className="checklist-form" onSubmit={(e) => void onSubmit(e)}>
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  className="checklist-honeypot"
                  aria-hidden="true"
                />
                <input type="text" name="name" autoComplete="name" placeholder="Your name (optional)" />
                <input type="email" name="email" autoComplete="email" placeholder="you@company.com" required />
                <button type="submit" disabled={submitting}>
                  {submitting ? 'One moment…' : 'Download free PDF'}
                </button>
              </form>
              <p className="checklist-privacy">
                We store your email to send the download and the occasional genuinely useful note.
                Unsubscribe any time.{' '}
                <Link to="/privacy">Privacy Policy</Link>
              </p>
            </>
          )}
        </div>

        <section className="checklist-preview" aria-label="What's inside">
          <h3>What&apos;s inside</h3>
          <ol>
            <li>Design & first impressions — the 5 things visitors judge in 3 seconds</li>
            <li>Speed — the checks that keep Google (and impatient visitors) happy</li>
            <li>SEO foundations — titles, descriptions, sitemap, and structured data</li>
            <li>Tracking — know where every enquiry comes from, from day one</li>
            <li>Security & trust — HTTPS, backups, and the details clients notice</li>
          </ol>
        </section>
      </main>
    </>
  );
}
