import { FormEvent, useEffect, useState } from 'react';
import { footerThemeApi } from '../api';
import type { FooterTheme } from '../types';
import { AdminActions, AdminButton, AdminCard, AdminField, AdminPageHeader } from '../components/ui';

const DEFAULT: FooterTheme = {
  gradient_start: '#000000',
  gradient_end: '#000000',
  glow_color: '#1a1a1a',
  surface_color: '#141414',
  text_color: '#e9f1ea',
};

export function SiteSettingsPage() {
  const [theme, setTheme] = useState<FooterTheme>(DEFAULT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    footerThemeApi
      .get()
      .then((data) => setTheme({ ...DEFAULT, ...data }))
      .catch(() => setTheme(DEFAULT))
      .finally(() => setLoading(false));
  }, []);

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await footerThemeApi.save(theme);
      window.alert('Footer theme saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save footer theme.');
    }
  };

  return (
    <>
      <AdminPageHeader
        title="Site settings"
        hint="Per-page SEO lives in code. Here you can adjust the global footer gradient theme shown on the public site."
      />
      {loading ? (
        <p className="k-admin__loading">Loading…</p>
      ) : (
        <AdminCard title="Footer gradient theme">
          <form onSubmit={(e) => void onSave(e)}>
            {(
              [
                ['gradient_start', 'Gradient start'],
                ['gradient_end', 'Gradient end'],
                ['glow_color', 'Glow color'],
                ['surface_color', 'Card / surface color'],
                ['text_color', 'Text color'],
              ] as const
            ).map(([key, label]) => (
              <AdminField key={key} label={label}>
                <input
                  type="color"
                  value={theme[key] || DEFAULT[key]}
                  onChange={(e) => setTheme((t) => ({ ...t, [key]: e.target.value }))}
                />
              </AdminField>
            ))}
            <AdminActions>
              <AdminButton type="submit">Save footer theme</AdminButton>
            </AdminActions>
          </form>
        </AdminCard>
      )}
    </>
  );
}
