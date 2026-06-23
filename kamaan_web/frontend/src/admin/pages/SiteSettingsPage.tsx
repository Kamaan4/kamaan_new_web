import { FormEvent, useEffect, useState } from 'react';
import { siteSettingsApi } from '../api';
import type { SiteSettingsPayload } from '../types';
import { DEFAULT_SITE_SETTINGS } from '@/lib/siteSettings';
import { AdminActions, AdminButton, AdminCard, AdminField, AdminPageHeader } from '../components/ui';

const SECTIONS: { title: string; fields: { key: keyof SiteSettingsPayload; label: string; multiline?: boolean }[] }[] = [
  {
    title: 'Contact',
    fields: [
      { key: 'contact_email', label: 'Contact email' },
      { key: 'contact_reply_sla', label: 'Reply SLA text' },
      { key: 'contact_hero_title', label: 'Contact page headline' },
      { key: 'contact_hero_subcopy', label: 'Contact page subcopy', multiline: true },
      { key: 'contact_success_message', label: 'Form success message', multiline: true },
    ],
  },
  {
    title: 'Booking',
    fields: [
      { key: 'booking_url', label: 'Booking page URL' },
      { key: 'booking_embed_url', label: 'Calendar embed URL' },
      { key: 'booking_page_title', label: 'Booking page title' },
      { key: 'booking_page_subcopy', label: 'Booking page subcopy', multiline: true },
      { key: 'booking_fallback_text', label: 'Fallback link text' },
    ],
  },
  {
    title: 'Social links',
    fields: [
      { key: 'social_upwork_url', label: 'Upwork URL' },
      { key: 'social_instagram_url', label: 'Instagram URL' },
      { key: 'social_linkedin_url', label: 'LinkedIn URL' },
      { key: 'footer_contact_heading', label: 'Footer contact heading', multiline: true },
    ],
  },
  {
    title: 'Global SEO',
    fields: [
      { key: 'seo_site_title_suffix', label: 'Site title suffix (e.g. · Kamaan)' },
      { key: 'seo_default_description', label: 'Default meta description', multiline: true },
      { key: 'seo_og_image_url', label: 'Default OG image URL' },
    ],
  },
  {
    title: 'Homepage hero',
    fields: [
      { key: 'home_hero_title', label: 'Hero headline' },
      { key: 'home_hero_subcopy', label: 'Hero subcopy', multiline: true },
      { key: 'home_hero_cta_label', label: 'Hero CTA label' },
      { key: 'home_hero_cta_url', label: 'Hero CTA URL' },
    ],
  },
];

export function SiteSettingsPage() {
  const [settings, setSettings] = useState<SiteSettingsPayload>(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    siteSettingsApi
      .get()
      .then((data) => setSettings({ ...DEFAULT_SITE_SETTINGS, ...data }))
      .catch(() => setSettings(DEFAULT_SITE_SETTINGS))
      .finally(() => setLoading(false));
  }, []);

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await siteSettingsApi.save(settings);
      window.alert('Site settings saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save site settings.');
    }
  };

  return (
    <>
      <AdminPageHeader
        title="Site settings"
        hint="Global contact info, booking links, social URLs, SEO defaults, and homepage hero copy."
      />
      {loading ? (
        <p className="k-admin__loading">Loading…</p>
      ) : (
        <form onSubmit={(e) => void onSave(e)}>
          {SECTIONS.map((section) => (
            <AdminCard key={section.title} title={section.title}>
              {section.fields.map(({ key, label, multiline }) => (
                <AdminField key={key} label={label}>
                  {multiline ? (
                    <textarea
                      rows={3}
                      value={settings[key]}
                      onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.value }))}
                    />
                  ) : (
                    <input
                      value={settings[key]}
                      onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.value }))}
                    />
                  )}
                </AdminField>
              ))}
            </AdminCard>
          ))}
          <AdminActions>
            <AdminButton type="submit">Save site settings</AdminButton>
          </AdminActions>
        </form>
      )}
    </>
  );
}
