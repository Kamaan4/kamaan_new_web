import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings, type SiteSettingsPayload } from '@/lib/siteSettings';

export function useSiteSettings() {
  return useQuery({
    queryKey: ['site-settings'],
    queryFn: () => apiFetch<SiteSettingsPayload>('/api/site-settings.php'),
    staleTime: 1000 * 60 * 5,
    placeholderData: DEFAULT_SITE_SETTINGS,
    select: (data) => mergeSiteSettings(data),
  });
}
