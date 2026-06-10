import Nav from './components/Nav';
import Hero from './components/Hero';
import Marquee from './components/Marquee';
import WorkGrid from './components/WorkGrid';
import StorySection from './components/StorySection';
import ClientsSection from './components/ClientsSection';
import ServicesSection from './components/ServicesSection';
import HiringCTA from './components/HiringCTA';
import Footer from './components/Footer';

export default function App() {
  return (
    <>
      <Nav />
      <Hero />
      <Marquee />
      <WorkGrid />
      <Marquee variant="alt" />
      <StorySection />
      <ClientsSection />
      <ServicesSection />
      <HiringCTA />
      <Footer />
    </>
  );
}
