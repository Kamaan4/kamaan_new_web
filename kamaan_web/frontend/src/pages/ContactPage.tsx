import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useEffect } from 'react';
import { usePurgeSpaScrollOnUnmount } from '@/hooks/usePurgeSpaScrollOnUnmount';
import { useSiteSettings } from '@/hooks/useSiteSettings';

export function ContactPage() {
  usePurgeSpaScrollOnUnmount();
  const { data: settings } = useSiteSettings();

  useEffect(() => {
    const form = document.getElementById('contact-form');
    if (!form) return;
    const onSubmit = (e: Event) => {
      e.preventDefault();
      alert(settings.contact_success_message);
      (form as HTMLFormElement).reset();
    };
    form.addEventListener('submit', onSubmit);
    return () => form.removeEventListener('submit', onSubmit);
  }, [settings.contact_success_message]);

  return (
    <>
      <Helmet>
        <title>Contact {settings.seo_site_title_suffix} | Start a project</title>
        <meta name="description" content={settings.seo_default_description} />
      </Helmet>
      <div className="sidebar">
        <div className="sidebar-dot active" />
        <div className="sidebar-dot" />
      </div>

      <section className="page-hero contact-hero">
        <h1 className="reveal">{settings.contact_hero_title}</h1>
        <p className="reveal">{settings.contact_hero_subcopy}</p>
      </section>

      <section className="contact-section">
        <form className="contact-form reveal" action="#" method="post" id="contact-form">
          <div className="form-row">
            <div>
              <label htmlFor="name">Name</label>
              <input type="text" id="name" name="name" autoComplete="name" placeholder="Your name" required />
            </div>
            <div>
              <label htmlFor="email">Email</label>
              <input type="email" id="email" name="email" autoComplete="email" placeholder="you@company.com" required />
            </div>
          </div>
          <div>
            <label htmlFor="company">Company / Project</label>
            <input type="text" id="company" name="company" autoComplete="organization" placeholder="Optional" />
          </div>
          <div>
            <label htmlFor="service">What do you need?</label>
            <select id="service" name="service">
              <option value="">Select an option</option>
              <option value="design">Design</option>
              <option value="development">Development</option>
              <option value="marketing">Marketing</option>
              <option value="management">Management</option>
            </select>
          </div>
          <div>
            <label htmlFor="message">Tell us about your project</label>
            <textarea
              id="message"
              name="message"
              autoComplete="off"
              placeholder="Goals, timeline, budget, whatever helps us understand how we can help."
              required
            />
          </div>
          <button type="submit" className="form-submit accent">
            Send message →
          </button>
        </form>
        <p className="contact-extra reveal">
          Prefer to talk?{' '}
          <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a> · {settings.contact_reply_sla}.
        </p>
      </section>
    </>
  );
}
