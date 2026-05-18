export type ServiceCategory = 'design' | 'develop' | 'market' | 'manage';

export type ServiceOffering = {
  category: ServiceCategory;
  slug: string;
  title: string;
  summary: string;
  intro: string;
  body: string[];
  deliverables: string[];
};

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  design: 'Design',
  develop: 'Develop',
  market: 'Market',
  manage: 'Manage',
};

export const SERVICE_OFFERINGS: ServiceOffering[] = [
  {
    category: 'design',
    slug: 'brand-visual-identity',
    title: 'Brand & Visual Identity',
    summary: 'Logos, type, colour, and brand systems built to stay consistent as you grow.',
    intro:
      'We define how your brand looks, sounds, and shows up — so every touchpoint feels unmistakably yours.',
    body: [
      'From naming workshops and positioning to logo suites and brand guidelines, we build identity systems that work in pitch decks, product UI, and social feeds alike.',
      'You get flexible assets (master marks, sub-brands, patterns) plus clear rules so internal teams and partners can execute without drift.',
    ],
    deliverables: [
      'Brand strategy & positioning workshop',
      'Logo suite & iconography',
      'Typography & colour systems',
      'Brand guidelines (PDF + Figma)',
      'Social & deck starter templates',
    ],
  },
  {
    category: 'design',
    slug: 'web-product-ui',
    title: 'Web & Product UI',
    summary: 'Marketing sites and product interfaces that feel premium and convert.',
    intro: 'We design responsive web and product experiences that balance clarity, craft, and conversion.',
    body: [
      'Wireframes through high-fidelity UI — with responsive breakpoints, interaction notes, and dev-ready specs.',
      'We align layout, hierarchy, and motion with your brand system so marketing and product feel like one company.',
    ],
    deliverables: [
      'UX flows & wireframes',
      'High-fidelity UI (Figma)',
      'Responsive layouts & component specs',
      'Interaction & motion notes',
      'Design–dev handoff package',
    ],
  },
  {
    category: 'design',
    slug: 'pitch-sales-decks',
    title: 'Pitch & Sales Decks',
    summary: 'Investor and sales narratives that land the story in the room.',
    intro: 'Decks built for live pitches — tight narrative, strong visuals, and slides that survive forwarding.',
    body: [
      'We structure your story arc, refine messaging, and design slides that read at a glance on a projector or a phone.',
      'Export-ready files for Keynote, PowerPoint, Google Slides, and PDF — plus editable masters for your team.',
    ],
    deliverables: [
      'Narrative outline & slide structure',
      'Custom slide templates',
      'Data viz & product screenshots',
      'Speaker notes & appendix slides',
      'Editable source files',
    ],
  },
  {
    category: 'design',
    slug: 'art-direction',
    title: 'Art Direction',
    summary: 'Photography, illustration, and campaign look-and-feel with a single creative lead.',
    intro: 'We set the visual direction for campaigns, launches, and brand moments — and brief vendors to match.',
    body: [
      'Mood boards, shot lists, and art direction for photo, video, and illustration partners.',
      'On-set or remote direction so deliverables match the brand system and the brief.',
    ],
    deliverables: [
      'Creative brief & mood boards',
      'Shot lists & styling direction',
      'Vendor selection support',
      'Review & retouching guidance',
      'Asset library organisation',
    ],
  },
  {
    category: 'design',
    slug: 'design-systems',
    title: 'Design Systems',
    summary: 'Scalable component libraries that keep product and marketing aligned.',
    intro: 'We document tokens, components, and patterns so your team ships faster with fewer inconsistencies.',
    body: [
      'Atomic components in Figma with usage docs, states, and accessibility notes.',
      'We map tokens to code where needed so design and engineering share one source of truth.',
    ],
    deliverables: [
      'Design tokens (colour, type, space)',
      'Component library (Figma)',
      'Usage documentation',
      'Accessibility checklist',
      'Dev sync & adoption plan',
    ],
  },
  {
    category: 'design',
    slug: 'motion-storyboards',
    title: 'Motion & Storyboards',
    summary: 'Storyboards and motion specs for product, social, and hero moments.',
    intro: 'We plan and design motion that supports the message — from UI micro-interactions to launch films.',
    body: [
      'Storyboards and animatics for campaigns, explainers, and product demos.',
      'Lottie, CSS, or video handoff specs so motion ships reliably in production.',
    ],
    deliverables: [
      'Storyboards & animatics',
      'Motion style frames',
      'UI motion specifications',
      'Export assets (Lottie / video)',
      'Producer & dev handoff notes',
    ],
  },
  {
    category: 'develop',
    slug: 'front-end-development',
    title: 'Front-end Development',
    summary: 'Clean, responsive builds from approved designs — no drift from the system.',
    intro: 'We implement marketing sites and product UI with modern front-end stacks and maintainable structure.',
    body: [
      'Semantic HTML, accessible patterns, and component-based architecture.',
      'We work from your Figma files and design tokens so the live site matches what was signed off.',
    ],
    deliverables: [
      'Responsive page builds',
      'Component implementation',
      'Cross-browser QA',
      'Performance baseline',
      'Repository & deployment setup',
    ],
  },
  {
    category: 'develop',
    slug: 'cms-content',
    title: 'CMS & Content',
    summary: 'Editable content structures your marketing team can run without dev tickets.',
    intro: 'We wire CMS schemas, blocks, and previews so non-technical teams can publish confidently.',
    body: [
      'Headless or traditional CMS setup with sensible field types, previews, and roles.',
      'Training and short docs so updates do not break layout or SEO.',
    ],
    deliverables: [
      'CMS schema & content models',
      'Block / section library',
      'Preview & staging workflow',
      'Editor documentation',
      'Migration support (if needed)',
    ],
  },
  {
    category: 'develop',
    slug: 'landing-marketing-sites',
    title: 'Landing & Marketing Sites',
    summary: 'Fast launch pages and multi-page marketing sites tuned for campaigns.',
    intro: 'Campaign landers and marketing sites built to ship quickly and iterate after launch.',
    body: [
      'Template-based or custom builds with forms, analytics hooks, and SEO basics in place.',
      'We optimise for Core Web Vitals and mobile-first traffic patterns.',
    ],
    deliverables: [
      'Landing page build',
      'Form & integration wiring',
      'SEO meta & Open Graph',
      'Analytics events',
      'Post-launch tweak window',
    ],
  },
  {
    category: 'develop',
    slug: 'component-libraries',
    title: 'Component Libraries',
    summary: 'Reusable UI components in code that mirror your design system.',
    intro: 'We translate design systems into documented code components your product team can import.',
    body: [
      'Storybook (or similar) with props, states, and usage examples.',
      'Aligned with design tokens so updates propagate predictably.',
    ],
    deliverables: [
      'Component package setup',
      'Token → CSS / theme mapping',
      'Storybook documentation',
      'Unit / visual test hooks',
      'Adoption guide for engineers',
    ],
  },
  {
    category: 'develop',
    slug: 'performance-qa',
    title: 'Performance & QA',
    summary: 'Audits and fixes so pages load fast and behave correctly everywhere.',
    intro: 'We benchmark, fix bottlenecks, and run structured QA before and after launch.',
    body: [
      'Lighthouse and real-device testing with actionable fix lists.',
      'Regression checks on critical flows so releases do not break conversions.',
    ],
    deliverables: [
      'Performance audit report',
      'Image & asset optimisation',
      'Accessibility scan (WCAG-oriented)',
      'Cross-device QA checklist',
      'Pre-launch sign-off',
    ],
  },
  {
    category: 'develop',
    slug: 'handoff-documentation',
    title: 'Handoff & Documentation',
    summary: 'Specs, READMEs, and walkthroughs so your team owns the codebase.',
    intro: 'Clear handoff packages so internal teams or agencies can maintain what we built.',
    body: [
      'Architecture overview, env setup, deployment steps, and component map.',
      'Recorded walkthrough optional for larger engagements.',
    ],
    deliverables: [
      'Technical README',
      'Environment & deploy guide',
      'Component / route map',
      'Figma ↔ code alignment notes',
      'Support period & escalation path',
    ],
  },
  {
    category: 'market',
    slug: 'campaign-creative',
    title: 'Campaign Creative',
    summary: 'Cohesive creative kits for launches, seasons, and paid bursts.',
    intro: 'We produce campaign visuals and copy frameworks that work across channels from day one.',
    body: [
      'Hero concepts, ad sizes, and email headers from one creative platform.',
      'Built to pair with landing pages and tracking so performance is measurable.',
    ],
    deliverables: [
      'Campaign concept & key visual',
      'Ad & social size variants',
      'Email / nurture templates',
      'Copy framework & CTAs',
      'Asset export package',
    ],
  },
  {
    category: 'market',
    slug: 'social-content-kits',
    title: 'Social & Content Kits',
    summary: 'Templates and content rhythms your team can post without redesigning every week.',
    intro: 'Reusable social templates, carousels, and short-form formats aligned to brand.',
    body: [
      'Canva or Figma kits with safe zones, type styles, and example posts.',
      'Optional content calendar structure for the first launch month.',
    ],
    deliverables: [
      'Platform-specific templates',
      'Carousel & story formats',
      'Profile & cover assets',
      'Posting guidelines',
      'Sample content set',
    ],
  },
  {
    category: 'market',
    slug: 'launch-narratives',
    title: 'Launch Narratives',
    summary: 'Messaging arcs and launch assets that tell one story across touchpoints.',
    intro: 'We align announcement copy, landing pages, and social beats for product and brand launches.',
    body: [
      'Timeline of beats: teaser, reveal, sustain — with channel-specific adaptations.',
      'Works with PR, founders, and sales so nothing contradicts the core story.',
    ],
    deliverables: [
      'Launch messaging doc',
      'Landing & email copy',
      'Social beat sheet',
      'Press / partner one-pager',
      'FAQ & objection handling',
    ],
  },
  {
    category: 'market',
    slug: 'ads-landing-pairs',
    title: 'Ads & Landing Pairs',
    summary: 'Ad creative and matched landing pages built to convert together.',
    intro: 'We design ad → landing pairs so message match and conversion paths stay tight.',
    body: [
      'Variant testing hooks and UTM-friendly structures for paid teams.',
      'Fast iteration cycles when creative fatigue sets in.',
    ],
    deliverables: [
      'Ad creative sets',
      'Matched landing pages',
      'Message-match review',
      'A/B variant frames',
      'Conversion tracking setup',
    ],
  },
  {
    category: 'market',
    slug: 'seo-ready-pages',
    title: 'SEO-ready Pages',
    summary: 'Pages structured for search without sacrificing brand or readability.',
    intro: 'We build marketing pages with sensible IA, meta, schema, and content blocks for organic growth.',
    body: [
      'Keyword-informed outlines that still read like human copy — not keyword stuffing.',
      'Technical SEO basics: titles, descriptions, headings, internal links, and performance.',
    ],
    deliverables: [
      'Page IA & URL plan',
      'On-page SEO checklist',
      'Meta & OG tags',
      'Schema markup (where relevant)',
      'Content block templates',
    ],
  },
  {
    category: 'market',
    slug: 'analytics-hooks',
    title: 'Analytics Hooks',
    summary: 'Event plans and implementations so you know what is working.',
    intro: 'We define and implement tracking for campaigns, forms, and key user actions.',
    body: [
      'GA4, GTM, or your stack — with a simple event dictionary your team can extend.',
      'Dashboard-friendly naming so reporting stays consistent quarter to quarter.',
    ],
    deliverables: [
      'Measurement plan',
      'GTM / pixel setup',
      'Event naming convention',
      'Conversion goals',
      'QA & validation report',
    ],
  },
  {
    category: 'manage',
    slug: 'strategy-oversight',
    title: 'Strategy Oversight',
    summary: 'A single thread from brand strategy through execution — fewer gaps and reversals.',
    intro: 'We sit above vendors and internal teams to keep direction clear and decisions documented.',
    body: [
      'Regular checkpoints, decision logs, and scope guardrails so projects do not drift.',
      'Ideal when founders need a creative lead without hiring full-time yet.',
    ],
    deliverables: [
      'Project roadmap & milestones',
      'Stakeholder alignment sessions',
      'Decision & scope log',
      'Risk & dependency tracking',
      'Executive status summaries',
    ],
  },
  {
    category: 'manage',
    slug: 'brand-guidelines',
    title: 'Brand Guidelines',
    summary: 'Living guidelines your team and partners actually use.',
    intro: 'We maintain and extend brand rules as you add products, regions, and channels.',
    body: [
      'Not a PDF that collects dust — practical do/don’t examples and template links.',
      'Updates when identity, product, or campaign needs evolve.',
    ],
    deliverables: [
      'Guidelines audit & refresh',
      'Usage examples by channel',
      'Partner / vendor brief pack',
      'Template library links',
      'Governance & approval flow',
    ],
  },
  {
    category: 'manage',
    slug: 'ui-ux-direction',
    title: 'UI/UX Direction',
    summary: 'Design direction for product and web so UX stays coherent across squads.',
    intro: 'We review flows, critique UI, and unblock teams with clear design direction.',
    body: [
      'Office hours, async reviews, and critique sessions for internal or agency designers.',
      'Patterns and exceptions documented so speed does not sacrifice quality.',
    ],
    deliverables: [
      'UX review cadence',
      'Pattern library updates',
      'Critique & approval workflow',
      'Accessibility priorities',
      'Design debt backlog',
    ],
  },
  {
    category: 'manage',
    slug: 'execution-management',
    title: 'Execution Management',
    summary: 'Timelines, vendors, and deliverables managed end to end.',
    intro: 'We run the work: briefs, reviews, approvals, and delivery so you focus on the business.',
    body: [
      'Tool-agnostic — Notion, Linear, Asana, or your stack — with visible status for stakeholders.',
      'Escalation paths when creative, dev, or content block each other.',
    ],
    deliverables: [
      'Workback schedule',
      'Vendor briefs & SOWs',
      'Review & approval cycles',
      'Asset delivery checklist',
      'Launch readiness sign-off',
    ],
  },
  {
    category: 'manage',
    slug: 'design-consistency',
    title: 'Design Consistency',
    summary: 'Quality control so every ship looks on-brand.',
    intro: 'We audit outgoing work against the system and flag drift before it goes live.',
    body: [
      'Pre-flight checks on decks, UI, social, and email before publish.',
      'Lightweight scorecards so teams learn what “good” looks like.',
    ],
    deliverables: [
      'Brand compliance checklist',
      'Pre-publish reviews',
      'Drift report & fixes',
      'Template updates',
      'Team coaching notes',
    ],
  },
  {
    category: 'manage',
    slug: 'scalable-systems',
    title: 'Scalable Systems',
    summary: 'Processes and libraries that grow with headcount and markets.',
    intro: 'We design how design scales — roles, files, naming, and release rhythms.',
    body: [
      'From two-person startups to multi-market teams: the right amount of process, not bureaucracy.',
      'Handoffs between brand, product, and marketing stay documented and repeatable.',
    ],
    deliverables: [
      'Operating model recommendation',
      'File & naming conventions',
      'Release / sprint rhythm',
      'Tooling stack map',
      '90-day adoption plan',
    ],
  },
];

const offeringKey = (category: string, slug: string) => `${category}/${slug}`;

const OFFERING_MAP = new Map(
  SERVICE_OFFERINGS.map((o) => [offeringKey(o.category, o.slug), o] as const)
);

export function getServiceOffering(category: string, slug: string): ServiceOffering | undefined {
  return OFFERING_MAP.get(offeringKey(category, slug));
}

export function getServiceOfferingPath(offering: ServiceOffering): string {
  return `/services/${offering.category}/${offering.slug}`;
}

export function getOfferingsByCategory(category: ServiceCategory): ServiceOffering[] {
  return SERVICE_OFFERINGS.filter((o) => o.category === category);
}
