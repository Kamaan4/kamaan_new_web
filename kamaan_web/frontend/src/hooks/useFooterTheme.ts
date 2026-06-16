import { useEffect } from 'react';
import { apiFetch, type FooterTheme } from '@/lib/api';

export function useFooterTheme(footerId = 'dynamic-footer') {
  useEffect(() => {
    const footer = document.getElementById(footerId);
    if (!footer) return;

    let cancelled = false;
    apiFetch<FooterTheme>('/api/footer-theme.php')
      .then((data) => {
        if (cancelled || !data) return;
        const root = document.documentElement;
        const set = (k: string, v: string) => {
          root.style.setProperty(k, v);
          footer.style.setProperty(k, v);
        };
        set('--footer-gradient-start', data.gradient_start || '#000000');
        set('--footer-gradient-end', data.gradient_end || '#000000');
        set('--footer-glow-color', data.glow_color || '#1a1a1a');
        set('--footer-surface-color', data.surface_color || '#141414');
        set('--footer-text-color', data.text_color || '#e9f1ea');
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [footerId]);
}
