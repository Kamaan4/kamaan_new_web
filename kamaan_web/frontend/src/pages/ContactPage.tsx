import { Seo } from '@/components/Seo';
import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { submitSiteForm } from '@/lib/submitSiteForm';
import { formMetaEventId, newEventId, trackLead, trackWhatsAppClick } from '@/lib/analytics';
import { useLocale } from '@/lib/locale';
import { DE, DE_PHONE_DISPLAY, DE_PHONE_TEL, DE_WHATSAPP_NUMBER } from '@/i18n/de';
import { DE_LEAD_TAG } from '@/components/DynamicFooter';

export function ContactPage() {
  usePurgeSpaScrollOnUnmount();
  const { data: settings } = useSiteSettings();
  const de = useLocale() === 'de';
  const t = DE.contact;
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setSubmitting(true);
    const eventId = newEventId();
    try {
      await submitSiteForm({
        source: 'contact',
        name: String(fd.get('name') || ''),
        email: String(fd.get('email') || ''),
        company: String(fd.get('company') || ''),
        service: String(fd.get('service') || ''),
        message: (de ? `${DE_LEAD_TAG} ` : '') + String(fd.get('message') || ''),
        website: String(fd.get('website') || ''),
        meta_event_id: formMetaEventId(eventId),
      });
      trackLead('contact', eventId);
      form.reset();
      window.alert(settings.contact_success_message);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : de ? DE.footer.error : 'Could not send your message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
       <Seo title={de ? t.seoTitle : 'Contact Kamaan | Start a project'} description={settings.seo_default_description} />
      <div className="sidebar">
        <div className="sidebar-dot active" />
        <div className="sidebar-dot" />
      </div>

      <section className="page-hero contact-hero">
        <h1 className="reveal">{settings.contact_hero_title}</h1>
        <p className="reveal">{settings.contact_hero_subcopy}</p>
      </section>

      <section className="contact-section">
        <form className="contact-form reveal" method="post" id="contact-form" onSubmit={(e) => void onSubmit(e)}>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="contact-form-honeypot" aria-hidden="true" />
          <div className="form-row">
            <div>
              <label htmlFor="name">{de ? t.name : 'Name'}</label>
              <input type="text" id="name" name="name" autoComplete="name" placeholder={de ? t.namePlaceholder : 'Your name'} required />
            </div>
            <div>
              <label htmlFor="email">{de ? t.email : 'Email'}</label>
              <input type="email" id="email" name="email" autoComplete="email" placeholder={de ? t.emailPlaceholder : 'you@company.com'} required />
            </div>
          </div>
          <div>
            <label htmlFor="company">{de ? t.company : 'Company / Project'}</label>
            <input type="text" id="company" name="company" autoComplete="organization" placeholder={de ? t.optional : 'Optional'} />
          </div>
          <div>
            <label htmlFor="service">{de ? t.need : 'What do you need?'}</label>
            <select id="service" name="service">
              <option value="">{de ? t.select : 'Select an option'}</option>
              <option value="design">Design</option>
              <option value="development">{de ? t.development : 'Development'}</option>
              <option value="marketing">Marketing</option>
              <option value="management">Management</option>
            </select>
          </div>
          <div>
            <label htmlFor="message">{de ? t.message : 'Tell us about your project'}</label>
            <textarea
              id="message"
              name="message"
              autoComplete="off"
              placeholder={de ? t.messagePlaceholder : 'Goals, timeline, budget, whatever helps us understand how we can help.'}
              required
            />
          </div>
          <button type="submit" className="form-submit accent" disabled={submitting}>
            {submitting ? (de ? t.sending : 'Sending…') : de ? t.send : 'Send message →'}
          </button>
        </form>
        {de ? (
          <p className="contact-extra reveal">
            {t.preferTalk} <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a> · {t.phone}:{' '}
            <a href={`tel:${DE_PHONE_TEL}`}>{DE_PHONE_DISPLAY}</a> (
            <a
              href={`https://wa.me/${DE_WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick('contact_page_de')}
            >
              WhatsApp
            </a>
            ) · {settings.contact_reply_sla}. <Link to="/de/datenschutz">{t.privacy}</Link>.
          </p>
        ) : (
          <>
            <p className="contact-extra reveal">
              Prefer to talk?{' '}
              <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a> · {settings.contact_reply_sla}.
              {' '}
              <Link to="/privacy">Privacy Policy</Link>.
            </p>
            <p className="contact-extra reveal">
              Not ready to start yet? Grab our free{' '}
              <Link to="/resources/website-launch-checklist">Website Launch Checklist</Link> — the
              25-point check we run before every launch.
            </p>
          </>
        )}
      </section>
    </>
  );
}
