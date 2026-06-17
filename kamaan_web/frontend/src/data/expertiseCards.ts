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
    kicker: 'Visual systems',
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
    kicker: 'Web & product',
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
    kicker: 'Growth execution',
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
    kicker: 'Delivery ops',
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
  'Design, build, market, and manage — one team from brief to shipped work.';
