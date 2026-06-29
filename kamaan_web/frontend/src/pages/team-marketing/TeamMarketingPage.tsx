import { Helmet } from 'react-helmet-async';
import { Seo } from '@/components/Seo';

import Hero from '@/pages/team-marketing/marketing/Hero';
import Marquee from '@/pages/team-marketing/marketing/Marquee';
import WorkGrid from '@/pages/team-marketing/marketing/WorkGrid';
import StorySection from '@/pages/team-marketing/marketing/StorySection';
import ClientsSection from '@/pages/team-marketing/marketing/ClientsSection';
import ServicesSection from '@/pages/team-marketing/marketing/ServicesSection';
import HiringCTA from '@/pages/team-marketing/marketing/HiringCTA';
import { tmAsset } from '@/pages/team-marketing/teamMarketingAssets';
import '@/pages/team-marketing/teamMarketing.css';

const HERO_PHOTO = tmAsset('/images/hero-photo.png');

/** Full-page operator / team marketing. Routes: `/team/aubi`, `/team/founder`. */
export function TeamMarketingPage() {
  return (
    <>
      <Seo
        title="Aubi Khan · Kamaan"
        description="Aubi Khan — founder of Kamaan Solutions. Design, development, and marketing for brands that want to scale."
      />
      <Helmet>
        <link rel="preload" as="image" href={HERO_PHOTO} />
        <link
          rel="preload"
          as="style"
          href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow+Condensed:wght@400;600;700&family=DM+Serif+Display:ital@0;1&family=IBM+Plex+Mono:wght@400;600&display=swap"
        />
      </Helmet>
      <div className="team-marketing-root">
        <Hero heroPhotoSrc={HERO_PHOTO} />
        <Marquee />
        <WorkGrid />
        <Marquee variant="alt" />
        <StorySection />
        <ClientsSection />
        <ServicesSection />
        <HiringCTA />
      </div>
    </>
  );
}
