// The team-marketing section is built from plain .jsx React components (no
// TypeScript). Declare them as typed default-export components so the rest of
// the app can import them under the strict type gate.
declare module '@/pages/team-marketing/marketing/*' {
  import type { ComponentType } from 'react';
  const component: ComponentType<Record<string, unknown>>;
  export default component;
}
