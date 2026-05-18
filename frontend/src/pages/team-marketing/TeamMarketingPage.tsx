import { useEffect } from 'react';

import Hero from '@/pages/team-marketing/marketing/Hero';
import Marquee from '@/pages/team-marketing/marketing/Marquee';
import WorkGrid from '@/pages/team-marketing/marketing/WorkGrid';
import StorySection from '@/pages/team-marketing/marketing/StorySection';
import ClientsSection from '@/pages/team-marketing/marketing/ClientsSection';
import ServicesSection from '@/pages/team-marketing/marketing/ServicesSection';
import HiringCTA from '@/pages/team-marketing/marketing/HiringCTA';
import Footer from '@/pages/team-marketing/marketing/Footer';

const STYLE_ID = 'kamaan-team-marketing-styles';

/** Full-page operator / team marketing (from `react-app`). Route: `/team`. */
export function TeamMarketingPage() {
  useEffect(() => {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
    const href = `${base}team-marketing/team-marketing.css`;
    let link = document.getElementById(STYLE_ID) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.id = STYLE_ID;
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
    return () => {
      try {
        link?.remove();
      } catch {
        /* ignore */
      }
    };
  }, []);

  return (
    <>
      <div className="team-marketing-root">
        <Hero />
        <Marquee />
        <WorkGrid />
        <Marquee variant="alt" />
        <StorySection />
        <ClientsSection />
        <ServicesSection />
        <HiringCTA />
        <Footer />
      </div>
    </>
  );
}
