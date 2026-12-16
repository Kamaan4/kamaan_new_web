export type ExpertiseSuit = 'diamonds' | 'spades' | 'hearts' | 'clubs';

export type ExpertiseCard = {
  id: string;
  title: string;
  suit: ExpertiseSuit;
  kicker: string;
  items: readonly string[];
};

export const SUIT_GLYPH: Record<ExpertiseSuit, string> = {
  diamonds: '♦',
  hearts: '♥',
  spades: '♠',
  clubs: '♣',
};

export function suitTone(suit: ExpertiseSuit): 'red' | 'black' {
  return suit === 'diamonds' || suit === 'hearts' ? 'red' : 'black';
}

export const EXPERTISE_CARDS: readonly ExpertiseCard[] = [
  {
    id: 'design',
    title: 'Design',
    suit: 'diamonds',
    kicker:
      'Design is decision-making made visible, not decoration. Every color, typeface, and pixel argues for how a brand should be understood. As a digital branding agency, we build branding, UI/UX, 3D/AI imagery, and product photography that make trust instant.',
    items: [
      'Brand identity',
      'UI/UX design',
      'Ad creative',
      'Pitch decks',
      'Design systems',
    ],
  },
  {
    id: 'development',
    title: 'Development',
    suit: 'spades',
    kicker:
      'Code is the part nobody sees, yet the part that holds everything together. We build for permanence, not just polish. Web development in React and Node.js, Shopify and WordPress systems, SaaS products, and dashboards engineered to scale.',
    items: [
      'Landing pages',
      'Frontend builds',
      'Shopify & WordPress',
      'Integrations',
      'Responsive QA',
    ],
  },
  {
    id: 'marketing',
    title: 'Marketing',
    suit: 'hearts',
    kicker:
      'Visibility without strategy is just noise. Startups choose us as their digital marketing agency for startups because strategy, creative, and media sit in one team. Meta Ads, social management, SEO content, and reporting built around CTR, CPC, CPA, and ROAS, turning reach into results.',
    items: [
      'Campaign strategy',
      'Paid media',
      'Funnels & landing flows',
      'Content production',
      'Analytics & reporting',
    ],
  },
  {
    id: 'management',
    title: 'Management',
    suit: 'clubs',
    kicker:
      'What goes unseen is usually what makes everything else possible. We run the behind-the-scenes work that keeps a brand moving daily, ongoing social media management, website retainers, and direct VA support, all handled with the same accountability as the work people actually see.',
    items: [
      'Project planning',
      'Client communication',
      'Revision cycles',
      'Internal QA',
      'Final handoff',
    ],
  },
] as const;

export const EXPERTISE_HERO_COPY =
  'One full service creative agency holding the whole deck. Design, develop, market, manage — one team from brief to shipped work.';
