import { useLayoutEffect } from 'react';
import { purgeSpaScrollSurface } from '@/motion/spaScrollReset';

/**
 * Kills ScrollTrigger / scroll chrome before React removes this route’s DOM.
 * RootLayout’s layout cleanup runs after subtree deletion during the same commit;
 * pinned/reparented nodes must be released earlier or React’s removeChild can throw.
 */
export function usePurgeSpaScrollOnUnmount(): void {
  useLayoutEffect(
    () => () => {
      purgeSpaScrollSurface();
    },
    []
  );
}
