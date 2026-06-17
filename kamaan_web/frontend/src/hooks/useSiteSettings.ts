import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings, type SiteSettingsPayload } from '@/lib/siteSettings';

export function useSiteSettings() {
  const query = useQuery({
    queryKey: ['site-settings'],
    queryFn: () => apiFetch<SiteSettingsPayload>('/api/site-settings.php'),
    staleTime: 1000 * 60 * 5,
    select: (data) => mergeSiteSettings(data),
  });

  return {
    ...query,
    data: query.data ?? mergeSiteSettings(DEFAULT_SITE_SETTINGS),
  };
}
