import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings, type SiteSettingsPayload } from '@/lib/siteSettings';
import { useLocale } from '@/lib/locale';
import { DE_SITE_SETTINGS_TEXT } from '@/i18n/de';

export function useSiteSettings() {
  const locale = useLocale();
  const query = useQuery({
    queryKey: ['site-settings'],
    queryFn: () => apiFetch<SiteSettingsPayload>('/api/site-settings.php'),
    staleTime: 1000 * 60 * 5,
    select: (data) => mergeSiteSettings(data),
  });

  const base = query.data ?? mergeSiteSettings(DEFAULT_SITE_SETTINGS);
  // German pages keep the CMS links/email/calendar but swap the wording.
  const data = useMemo(
    () => (locale === 'de' ? { ...base, ...DE_SITE_SETTINGS_TEXT } : base),
    [base, locale],
  );

  return { ...query, data };
}
