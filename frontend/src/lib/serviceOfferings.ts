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
  // —— Design ——
  {
    category: 'design',
    slug: 'brand-identity',
    title: 'Brand Identity',
    summary: 'Visual identity systems that make your brand easier to recognize and trust.',
    intro: 'We shape how your brand looks, sounds, and shows up — so people understand who you are at a glance.',
    body: [
      'From logos and typography to colour, voice, and usage rules, we build identity systems that work across decks, websites, social, and product.',
      'You get clear guidelines and flexible assets so your team and partners can stay consistent as you grow.',
    ],
    deliverables: [
      'Brand positioning & visual direction',
      'Logo suite & iconography',
      'Typography & colour systems',
      'Brand guidelines (PDF + Figma)',
      'Starter templates for key touchpoints',
    ],
  },
  {
    category: 'design',
    slug: 'ui-ux-design',
    title: 'UI/UX Design',
    summary: 'Interfaces and experiences that are clear, intentional, and ready to build.',
    intro: 'We design websites, products, and flows that feel aligned with your brand and easy for people to use.',
    body: [
      'Wireframes through high-fidelity UI — with responsive layouts, interaction notes, and specs your developers can trust.',
      'Every screen is structured for clarity, conversion, and consistency across marketing and product.',
    ],
    deliverables: [
      'UX flows & wireframes',
      'High-fidelity UI (Figma)',
      'Responsive breakpoints & states',
      'Interaction & component specs',
      'Design–dev handoff package',
    ],
  },
  {
    category: 'design',
    slug: 'pitch-deck-design',
    title: 'Pitch Deck Design',
    summary: 'Decks and presentations that make your story easy to follow and hard to forget.',
    intro: 'We turn your narrative into slides that work in the room and still read well when forwarded.',
    body: [
      'Tight structure, strong visuals, and messaging that supports how you actually pitch — investors, partners, or sales.',
      'Editable masters so your team can update numbers and stories without breaking the design.',
    ],
    deliverables: [
      'Narrative outline & slide structure',
      'Custom slide templates',
      'Data viz & product visuals',
      'Speaker notes & appendix slides',
      'Editable source files (Keynote / PPT / Google Slides)',
    ],
  },
  {
    category: 'design',
    slug: 'social-media-design',
    title: 'Social Media Design',
    summary: 'Campaign and feed creative that stays on-brand across every channel.',
    intro: 'We design social assets and templates that make your message consistent wherever you show up.',
    body: [
      'Carousels, stories, ads, and post systems built for your platforms and formats — not one-off graphics that drift from the brand.',
      'Reusable kits so your team can publish faster without losing quality.',
    ],
    deliverables: [
      'Channel-specific templates',
      'Carousel & story formats',
      'Ad creative size variants',
      'Profile & cover assets',
      'Posting & usage guidelines',
    ],
  },
  {
    category: 'design',
    slug: 'design-systems',
    title: 'Design Systems',
    summary: 'Shared components and rules so design and build stay aligned at scale.',
    intro: 'We document tokens, components, and patterns so your product and marketing don’t diverge over time.',
    body: [
      'Atomic components in Figma with usage docs, states, and accessibility notes.',
      'We map design tokens to code where needed so updates propagate predictably.',
    ],
    deliverables: [
      'Design tokens (colour, type, space)',
      'Component library (Figma)',
      'Usage documentation',
      'Accessibility checklist',
      'Adoption plan for design & engineering',
    ],
  },
  // —— Develop ——
  {
    category: 'develop',
    slug: 'website-development',
    title: 'Website Development',
    summary: 'Fast, maintainable marketing and company sites built to last after launch.',
    intro: 'We build websites that are quick to load, easy to update, and structured for how your business actually operates.',
    body: [
      'Semantic markup, responsive layouts, and CMS or static setups that your team can run without constant developer support.',
      'Performance, SEO basics, and analytics hooks included so you can measure what matters from day one.',
    ],
    deliverables: [
      'Responsive page builds',
      'CMS or content structure (if needed)',
      'SEO meta & Open Graph setup',
      'Performance baseline & QA',
      'Deployment & handoff documentation',
    ],
  },
  {
    category: 'develop',
    slug: 'shopify-development',
    title: 'Shopify Development',
    summary: 'Shopify stores that are fast, on-brand, and straightforward to operate.',
    intro: 'We build and customize Shopify experiences so merchandising, checkout, and content stay under your control.',
    body: [
      'Theme customization or headless setups — with product templates, collections, and apps chosen for maintainability.',
      'We focus on speed, conversion paths, and admin workflows your team will use daily.',
    ],
    deliverables: [
      'Theme build or customization',
      'Product & collection templates',
      'App integration & configuration',
      'Checkout & cart optimization',
      'Merchant training & documentation',
    ],
  },
  {
    category: 'develop',
    slug: 'web-app-development',
    title: 'Web App Development',
    summary: 'Web applications that stay clean, scalable, and aligned with approved design.',
    intro: 'We turn product designs into reliable web apps with clear architecture and room to grow.',
    body: [
      'Component-based front ends, sensible API integration, and auth flows built for real users — not demo paths only.',
      'Code structured so the next feature doesn’t require a rewrite.',
    ],
    deliverables: [
      'Front-end application build',
      'API integration layer',
      'Auth & role-based access (as scoped)',
      'Testing & deployment setup',
      'Technical documentation',
    ],
  },
  {
    category: 'develop',
    slug: 'mobile-app-development',
    title: 'Mobile App Development',
    summary: 'Mobile experiences that match your product vision and ship maintainably.',
    intro: 'We build mobile apps — native or cross-platform — with performance and usability as defaults.',
    body: [
      'From onboarding to core flows, we implement UI that matches design specs and behaves well on real devices.',
      'Release-ready builds with clear separation between app logic, API, and presentation layers.',
    ],
    deliverables: [
      'Mobile UI implementation',
      'API integration',
      'Device testing matrix',
      'App store release support (as scoped)',
      'Maintenance & update plan',
    ],
  },
  {
    category: 'develop',
    slug: 'api-integrations',
    title: 'API Integrations',
    summary: 'Connections between your tools, data, and customer-facing products.',
    intro: 'We wire CRMs, payment, marketing, and custom APIs so information flows without manual copy-paste.',
    body: [
      'Reliable sync patterns, error handling, and logging so integrations don’t fail silently in production.',
      'Documentation your team can extend when vendors change or new tools join the stack.',
    ],
    deliverables: [
      'Integration architecture map',
      'Webhook & API implementation',
      'Error handling & monitoring hooks',
      'Data mapping documentation',
      'Staging & production rollout',
    ],
  },
  {
    category: 'develop',
    slug: 'maintenance-support',
    title: 'Maintenance & Support',
    summary: 'Ongoing care so your site or app stays secure, fast, and up to date.',
    intro: 'We handle updates, fixes, and small improvements after launch — so you’re not stuck maintaining alone.',
    body: [
      'Security patches, dependency updates, content support, and performance checks on a predictable rhythm.',
      'Clear ticketing and response expectations so issues don’t get lost.',
    ],
    deliverables: [
      'Maintenance schedule & SLA',
      'Update & patch workflow',
      'Bug triage & fixes',
      'Performance monitoring checks',
      'Monthly status summary',
    ],
  },
  // —— Market ——
  {
    category: 'market',
    slug: 'social-media-marketing',
    title: 'Social Media Marketing',
    summary: 'Organic and paid social that carries a consistent message and offer.',
    intro: 'We plan and produce social content that helps people understand what you do and why it matters.',
    body: [
      'Channel strategy, content calendars, and creative direction aligned with your brand — not random posts.',
      'Templates and workflows so publishing stays sustainable for your team.',
    ],
    deliverables: [
      'Channel strategy & content pillars',
      'Monthly content calendar',
      'Creative templates & asset kits',
      'Community & posting guidelines',
      'Performance review cadence',
    ],
  },
  {
    category: 'market',
    slug: 'performance-marketing',
    title: 'Performance Marketing',
    summary: 'Paid campaigns built to test, learn, and scale what actually converts.',
    intro: 'We run and optimize paid media so budget goes toward creative and audiences that perform.',
    body: [
      'Campaign structure, ad creative pairs, landing alignment, and tracking so you know what’s working.',
      'Iterative testing — not set-and-forget spends.',
    ],
    deliverables: [
      'Campaign structure & naming',
      'Ad creative sets',
      'Landing page alignment review',
      'Tracking & conversion setup',
      'Optimization & reporting rhythm',
    ],
  },
  {
    category: 'market',
    slug: 'seo-content',
    title: 'SEO Content',
    summary: 'Pages and content structured to earn visibility and explain your offer clearly.',
    intro: 'We create SEO-informed content that still reads like a human wrote it — because it did.',
    body: [
      'Keyword-informed outlines, on-page structure, and articles or landing copy that support organic growth.',
      'Technical SEO basics paired with content so pages can actually rank and convert.',
    ],
    deliverables: [
      'Keyword & topic research',
      'Page IA & URL plan',
      'On-page SEO checklist',
      'Content drafts & optimization',
      'Internal linking recommendations',
    ],
  },
  {
    category: 'market',
    slug: 'campaign-strategy',
    title: 'Campaign Strategy',
    summary: 'Go-to-market plans that tie message, channels, and timing together.',
    intro: 'We define how a launch or season should run — who you reach, what you say, and when it ships.',
    body: [
      'Positioning, channel mix, asset list, and milestones so creative and paid teams work from one plan.',
      'Built for clarity: fewer last-minute pivots, less duplicated work.',
    ],
    deliverables: [
      'Campaign brief & objectives',
      'Audience & messaging framework',
      'Channel & asset plan',
      'Timeline & milestone map',
      'Success metrics definition',
    ],
  },
  {
    category: 'market',
    slug: 'launch-campaigns',
    title: 'Launch Campaigns',
    summary: 'Coordinated launch beats across web, social, email, and paid.',
    intro: 'We plan and produce the assets needed for a product or brand launch — teaser through sustain.',
    body: [
      'One story told across touchpoints: landing pages, social, email, and ads that match message and timing.',
      'Checklists so nothing critical ships the day after go-live.',
    ],
    deliverables: [
      'Launch messaging doc',
      'Landing & email copy',
      'Social beat sheet',
      'Ad & creative sets',
      'Launch day checklist',
    ],
  },
  {
    category: 'market',
    slug: 'email-marketing',
    title: 'Email Marketing',
    summary: 'Email flows and campaigns that nurture leads and keep customers informed.',
    intro: 'We design and write email systems that support sales, onboarding, and retention.',
    body: [
      'Templates, sequences, and campaigns aligned with your brand — with deliverability and tracking in mind.',
      'Automation hooks where they save time without over-engineering.',
    ],
    deliverables: [
      'Email template system',
      'Welcome & nurture sequences',
      'Campaign copy & design',
      'List segmentation plan',
      'Performance reporting setup',
    ],
  },
  // —— Manage ——
  {
    category: 'manage',
    slug: 'workflow-automation',
    title: 'Workflow Automation',
    summary: 'Automations that remove repetitive steps between tools and teams.',
    intro: 'We connect your apps and processes so work moves without someone re-entering the same data.',
    body: [
      'Zapier, Make, native automations, or custom scripts — chosen for reliability and who will maintain them.',
      'Documented flows so changes don’t break silently when someone leaves.',
    ],
    deliverables: [
      'Process mapping & priorities',
      'Automation build & testing',
      'Error alerts & fallbacks',
      'Runbook documentation',
      'Handoff & training',
    ],
  },
  {
    category: 'manage',
    slug: 'ai-workflows',
    title: 'AI Workflows',
    summary: 'Practical AI setups that speed up work without losing quality control.',
    intro: 'We design AI-assisted workflows for content, ops, and support — with clear human review points.',
    body: [
      'Tool selection, prompts, guardrails, and integration into how your team already works — not novelty for its own sake.',
      'Measured against time saved and output quality, not hype.',
    ],
    deliverables: [
      'Use-case assessment',
      'Prompt & workflow design',
      'Tool integration setup',
      'Quality & review guidelines',
      'Pilot → rollout plan',
    ],
  },
  {
    category: 'manage',
    slug: 'crm-lead-systems',
    title: 'CRM & Lead Systems',
    summary: 'Pipelines and CRM structure so leads don’t get lost or duplicated.',
    intro: 'We organize how leads enter, get qualified, and move through your sales process.',
    body: [
      'CRM configuration, stages, fields, and automations that match how you actually sell — not a generic template.',
      'Reporting views so leadership sees pipeline health without spreadsheet exports.',
    ],
    deliverables: [
      'CRM schema & pipeline stages',
      'Lead capture integration',
      'Automation rules',
      'Dashboard & report views',
      'Team training session',
    ],
  },
  {
    category: 'manage',
    slug: 'internal-tools',
    title: 'Internal Tools',
    summary: 'Lightweight tools and dashboards built for how your team operates.',
    intro: 'We build internal apps when off-the-shelf software doesn’t fit your workflow.',
    body: [
      'Dashboards, admin panels, and small web tools that replace spreadsheets and email chains — scoped to solve real bottlenecks.',
      'Structured for maintainability so IT isn’t stuck supporting a fragile hack.',
    ],
    deliverables: [
      'Requirements & scope doc',
      'UI for internal users',
      'Build & deployment',
      'Role-based access',
      'Documentation & support plan',
    ],
  },
  {
    category: 'manage',
    slug: 'sop-documentation',
    title: 'SOP Documentation',
    summary: 'Clear SOPs so work doesn’t depend on one person’s memory.',
    intro: 'We document how critical work gets done — step by step, with owners and checkpoints.',
    body: [
      'Interview-driven SOPs with screenshots and checklists your team will actually use.',
      'Organized in Notion, Confluence, or your wiki of choice.',
    ],
    deliverables: [
      'Process interviews & mapping',
      'SOP drafts with visuals',
      'Review & approval cycle',
      'Published wiki structure',
      'Update & ownership plan',
    ],
  },
  {
    category: 'manage',
    slug: 'operations-setup',
    title: 'Operations Setup',
    summary: 'Foundational ops: tools, folders, rhythms, and ownership.',
    intro: 'We set up how your team runs projects — tools, naming, permissions, and meeting rhythms.',
    body: [
      'From file structure to task boards and status rituals, we reduce chaos when headcount or clients increase.',
      'Practical setup — not bureaucracy for its own sake.',
    ],
    deliverables: [
      'Tool stack recommendation',
      'Folder & naming conventions',
      'Project & task templates',
      'Meeting & status rhythm',
      '90-day adoption checklist',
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
