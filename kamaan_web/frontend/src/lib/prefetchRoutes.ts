import { apiFetch } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';

/** Warm the lazy white-label chunk (Three.js + page shell). */
export function prefetchWhiteLabelPage(): void {
  void import('@/pages/white-label/WhiteLabelPage');
}

/** Warm team grid API data before navigation. */
export function prefetchTeamPageData(): void {
  void queryClient.prefetchQuery({
    queryKey: ['team-page'],
    queryFn: () => apiFetch('/api/team-page.php'),
  });
}

/** Warm works playground API data before navigation. */
export function prefetchWorksPageData(): void {
  void queryClient.prefetchQuery({
    queryKey: ['works-projects'],
    queryFn: () => apiFetch('/api/works-projects.php'),
  });
}
