/// <reference types="vite/client" />

declare module '*.html?raw' {
  const html: string;
  export default html;
}

interface ImportMetaEnv {
  readonly VITE_DEV_PROXY?: string;
  /** TinyMCE Cloud API key — admin blog rich text editor (build-time, browser-safe). */
  readonly VITE_TINYMCE_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare global {
  interface Window {
    gsap?: typeof import('gsap').default;
    ScrollTrigger?: typeof import('gsap/ScrollTrigger').ScrollTrigger;
    kamaanSetupSpotlightTrack?: (
      trackEl: Element | null,
      prevBtn: Element | null,
      nextBtn: Element | null,
      options?: Record<string, unknown>
    ) => void;
    KamaanConfessions?: {
      renderIntoMarquee: (el: HTMLElement) => void;
      [key: string]: unknown;
    };
  }
}

export {};
