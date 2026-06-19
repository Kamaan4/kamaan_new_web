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
