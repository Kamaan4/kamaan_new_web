import { DynamicFooter } from '@/components/DynamicFooter';
import { BottomNav } from '@/components/BottomNav';

/** Global site footer: link cards, contact form, and bottom nav (rendered from RootLayout). */
export function SiteFooter() {
  return (
    <>
      <DynamicFooter />
      <BottomNav />
    </>
  );
}
