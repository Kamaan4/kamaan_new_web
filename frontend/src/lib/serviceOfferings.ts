export type ServiceCategory = 'design' | 'develop' | 'market' | 'manage';

export type ServiceOfferingPillar = {
  label: string;
  description: string;
};

export type ServiceRelatedLink = {
  category: ServiceCategory;
  slug: string;
  /** Optional card title when it differs from the offering title */
  title?: string;
  summary?: string;
};

/** Copy + structure for the service detail template (hero, pillars, related). */
export type ServiceOfferingPageContent = {
  headline: string;
  sublines: [string, string];
  pillars: [ServiceOfferingPillar, ServiceOfferingPillar, ServiceOfferingPillar];
  /** Related cards (same category or `category/slug`, e.g. `develop/web-app-development`). */
  related?: ServiceRelatedLink[];
  /** @deprecated Prefer `related` */
  relatedSlugs?: string[];
};

export type ServiceOffering = {
  category: ServiceCategory;
  slug: string;
  title: string;
  summary: string;
  intro: string;
  body: string[];
  deliverables: string[];
  page?: ServiceOfferingPageContent;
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
    page: {
      headline: 'Brand identity that makes you recognizable before you explain yourself.',
      sublines: ['Built for clarity and recall.', 'One system across every touchpoint.'],
      pillars: [
        {
          label: 'CLARITY AT FIRST GLANCE',
          description:
            'A clear identity helps people understand your business faster, trust it sooner, and remember it longer.',
        },
        {
          label: 'ONE SYSTEM, EVERY TOUCHPOINT',
          description:
            'From logo to website to social media, every element works together so the brand feels consistent wherever it appears.',
        },
        {
          label: 'BUILT TO BE USED',
          description:
            'The identity is not just designed to look good. It is structured to stay usable across real applications as the business grows.',
        },
      ],
      related: [
        {
          category: 'design',
          slug: 'ui-ux-design',
          summary: 'Extend the brand into websites, apps, and product interfaces.',
        },
        {
          category: 'design',
          slug: 'social-media-design',
          summary: 'Turn the identity into a consistent content system.',
        },
        {
          category: 'design',
          slug: 'design-systems',
          summary: 'Create reusable rules, layouts, and components for scale.',
        },
      ],
    },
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
    page: {
      headline: 'Interfaces that guide, convert, and feel effortless to use.',
      sublines: ['Every screen designed with intent.', 'Every interaction built for people.'],
      pillars: [
        {
          label: 'DESIGN THAT SERVES A PURPOSE',
          description:
            'Good UI is invisible. It moves users from where they are to where you want them to be without confusion or friction. We map every flow, every state, and every decision before a pixel is placed.',
        },
        {
          label: 'BUILT AROUND YOUR USERS',
          description:
            'We research how your users think, what they expect, and where they drop off. Then we design around that reality, not around assumptions. The result is an experience that feels obvious because it was designed to be.',
        },
        {
          label: 'HANDOFF-READY DELIVERY',
          description:
            'Every project is delivered with organised Figma files, component documentation, and developer notes so your engineering team can build from the designs without second-guessing intent.',
        },
      ],
      related: [
        { category: 'design', slug: 'brand-identity' },
        { category: 'design', slug: 'pitch-deck-design' },
        { category: 'design', slug: 'design-systems' },
      ],
    },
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
    page: {
      headline: 'Pitch decks that tell your story before the room loses interest.',
      sublines: ['Clear structure. Compelling visuals.', 'A narrative investors follow.'],
      pillars: [
        {
          label: 'STRUCTURE BEFORE SLIDES',
          description:
            'A great pitch deck is a story with a spine. We work with you to define the narrative arc — the problem, the insight, the solution, the traction, and the ask — before designing a single slide.',
        },
        {
          label: 'VISUALS THAT SUPPORT THE ARGUMENT',
          description:
            'Charts, diagrams, and layouts are designed to make the data land harder, not distract from it. Every visual element earns its place by doing something the text alone cannot.',
        },
        {
          label: 'DESIGNED FOR TWO CONTEXTS',
          description:
            "We design for both the live presentation and the leave-behind PDF, because the deck needs to work when you're in the room and when you're not. Both versions are clear, on-brand, and built to impress.",
        },
      ],
      related: [
        { category: 'design', slug: 'brand-identity' },
        { category: 'design', slug: 'ui-ux-design' },
        { category: 'design', slug: 'design-systems' },
      ],
    },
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
    page: {
      headline: 'Turn your identity into a consistent content system.',
      sublines: [
        'Templates, formats, and visual standards that scale without losing quality.',
        '',
      ],
      pillars: [
        {
          label: 'CONSISTENCY AT SCALE',
          description:
            'When every post looks like it came from the same place, your brand compounds. We build social media design systems that let you publish confidently and consistently, without starting from scratch each time.',
        },
        {
          label: 'TEMPLATES BUILT FOR YOUR TEAM',
          description:
            'We design customisable Adobe, Canva or Figma templates that your in-house team can use without a designer on call. The format is set. The brand is locked. All your team does is add the content.',
        },
        {
          label: 'BUILT FOR EVERY FORMAT',
          description:
            'Feed posts, stories, reels covers, carousels, ads, we account for every format your channels require and design assets that are optimised for each one without breaking visual consistency.',
        },
      ],
      related: [
        { category: 'design', slug: 'brand-identity' },
        { category: 'market', slug: 'social-media-marketing' },
        {
          category: 'market',
          slug: 'seo-content',
          title: 'Content Marketing',
          summary: 'Pages and content structured to earn visibility and explain your offer clearly.',
        },
      ],
    },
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
    page: {
      headline: 'Create reusable rules, layouts, and components for scale.',
      sublines: [
        'One source of truth for how everything looks, feels, and behaves.',
        'Modular systems your whole team can extend with confidence.',
      ],
      pillars: [
        {
          label: 'FROM CHAOS TO CLARITY',
          description:
            'Without a design system, teams reinvent the same button, colour, and spacing decision dozens of times. We build the single source of truth that makes every new screen faster, more consistent, and easier to hand off.',
        },
        {
          label: 'COMPONENTS THAT SCALE',
          description:
            'We build modular component libraries that map directly to your front-end code, with variants, states, and documentation that both designers and developers can use without translation.',
        },
        {
          label: 'MAINTAINED AND EXTENSIBLE',
          description:
            'A design system is a living document. We structure it so your team can extend it as the product grows, with clear rules for when to use existing components and when to create new ones.',
        },
      ],
      related: [
        { category: 'design', slug: 'ui-ux-design' },
        { category: 'design', slug: 'brand-identity' },
        { category: 'design', slug: 'pitch-deck-design' },
      ],
    },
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
    page: {
      headline: 'Websites built to perform, convert, and represent your brand fully.',
      sublines: [
        'Fast, clean, and built on code your team can actually maintain.',
        '',
      ],
      pillars: [
        {
          label: 'BUILT FOR YOUR BUSINESS GOALS',
          description:
            'Every website we build starts with a clear understanding of what it needs to do, generate leads, establish credibility, drive sales, or support operations. The design and development decisions follow from there.',
        },
        {
          label: 'PERFORMANCE AS A STANDARD',
          description:
            'We build sites that load fast, rank on search engines, and hold up under real traffic. Performance is not an afterthought, it is part of the technical specification from day one.',
        },
        {
          label: 'EASY TO OWN AND UPDATE',
          description:
            "We build on platforms and CMSs your team can use without a developer on standby. You own your site, your content, and your data, with documentation so you're never dependent on us to make changes.",
        },
      ],
      related: [
        { category: 'design', slug: 'ui-ux-design' },
        {
          category: 'market',
          slug: 'seo-content',
          title: 'SEO',
          summary: 'Pages and content structured to earn visibility and explain your offer clearly.',
        },
        { category: 'develop', slug: 'shopify-development' },
      ],
    },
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
    page: {
      headline: 'Shopify stores built for sales, speed, and seamless customer experience.',
      sublines: ['Custom themes, integrations, and flows that grow with your store.', ''],
      pillars: [
        {
          label: 'BUILT TO SELL',
          description:
            'A Shopify store lives or dies by its conversion rate. We design and develop stores with that reality at the centre, clear product pages, fast checkout flows, and trust signals at every decision point.',
        },
        {
          label: 'CUSTOM WITHOUT COMPLEXITY',
          description:
            'We build custom Shopify themes that reflect your brand without sacrificing the flexibility and reliability of the Shopify platform. You get the look you want and the backend you can manage.',
        },
        {
          label: 'INTEGRATED WITH YOUR STACK',
          description:
            "From inventory and fulfilment to email marketing and analytics, we connect your store to the tools your business already runs on, so data flows cleanly and your team isn't doing double work.",
        },
      ],
      related: [
        { category: 'develop', slug: 'website-development' },
        { category: 'market', slug: 'performance-marketing' },
        { category: 'market', slug: 'email-marketing' },
      ],
    },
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
    page: {
      headline: 'Web applications that solve real problems and scale with your business.',
      sublines: ['Custom-built. Reliable. Designed to be used every day.', ''],
      pillars: [
        {
          label: 'BUILT AROUND YOUR WORKFLOW',
          description:
            "We don't build generic software. Every web application we develop is scoped to the specific problem you need to solve, whether that's replacing a manual process, serving your customers, or giving your team better tools.",
        },
        {
          label: 'ARCHITECTURE THAT LASTS',
          description:
            'We build on clean, documented code with a structure that holds up as requirements change. No spaghetti, no black boxes — just well-reasoned decisions your next developer can understand.',
        },
        {
          label: 'FROM SCOPE TO LAUNCH',
          description:
            'We take projects from discovery through design, development, testing, and deployment. Clear goals, realistic timelines, and proactive communication and support so nothing misses out.',
        },
      ],
      related: [
        { category: 'design', slug: 'ui-ux-design' },
        { category: 'develop', slug: 'api-integrations' },
        { category: 'develop', slug: 'mobile-app-development' },
      ],
    },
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
    page: {
      headline: 'Mobile apps your users actually want to open. iOS and Android.',
      sublines: ['Native performance. Purpose-built experience.', ''],
      pillars: [
        {
          label: 'DESIGNED FOR THE PLATFORM',
          description:
            'Mobile is not a smaller website. We design and build for the specific context of how people use their phones, with gestures, speed, offline states, and platform conventions at the core of every decision.',
        },
        {
          label: 'CROSS-PLATFORM WITHOUT COMPROMISE',
          description:
            'We build using React Native to deliver native-quality apps for both iOS and Android from a shared codebase, reducing cost and time to market without sacrificing the experience your users expect.',
        },
        {
          label: 'LAUNCH AND BEYOND',
          description:
            'Submitting to the App Store and Play Store, setting up analytics, monitoring crashes, and planning updates — we handle the operational side of mobile so you can focus on the product.',
        },
      ],
      related: [
        { category: 'develop', slug: 'web-app-development' },
        { category: 'design', slug: 'ui-ux-design' },
        { category: 'develop', slug: 'api-integrations' },
      ],
    },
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
    page: {
      headline: 'Connect your tools. Eliminate the gaps. Make your stack work as one.',
      sublines: [
        'Reliable integrations built to run in the background without breaking.',
        '',
      ],
      pillars: [
        {
          label: 'YOUR TOOLS SHOULD TALK TO EACH OTHER',
          description:
            "Every time data has to be copied manually between systems, there is a risk of error, a delay, and a wasted hour. We build integrations that move data automatically so your team can focus on work that actually needs them.",
        },
        {
          label: 'BUILT FOR RELIABILITY',
          description:
            'An integration that breaks silently is worse than no integration at all. We build with error handling, logging, and alerting so problems surface fast and data never quietly disappears.',
        },
        {
          label: 'ANY STACK, ANY PLATFORM',
          description:
            'Whether you need to connect a CRM to a payment platform, sync inventory with a fulfilment partner, or push data into a reporting tool. If the API exists, we can build the connection.',
        },
      ],
      related: [
        { category: 'develop', slug: 'web-app-development' },
        { category: 'manage', slug: 'workflow-automation' },
        { category: 'manage', slug: 'crm-lead-systems' },
      ],
    },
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
    page: {
      headline: 'Keep your digital systems stable, current, and secure.',
      sublines: [
        'Reliable support for businesses that need ongoing care without building an internal technical team.',
        '',
      ],
      pillars: [
        {
          label: 'PROBLEMS RESOLVED BEFORE THEY ESCALATE',
          description:
            'Digital issues are easier to handle before they turn into failures. We actively monitor your platforms, manage updates, and fix weak points before they affect users, revenue, or daily operations.',
        },
        {
          label: 'FAST SUPPORT WHEN SOMETHING BREAKS',
          description:
            'When a problem appears, every minute matters. We provide clear response timelines, direct escalation paths, and practical support so you are not stuck waiting in a ticket queue while your site is down.',
        },
        {
          label: 'A TEAM THAT UNDERSTANDS YOUR SYSTEM',
          description:
            'Maintenance works best when the people handling it already understand how your platform is built. We keep proper system documentation, track changes, and make every fix with context, not guesswork.',
        },
      ],
      related: [
        { category: 'develop', slug: 'website-development' },
        { category: 'develop', slug: 'web-app-development' },
        { category: 'develop', slug: 'api-integrations' },
      ],
    },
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
    page: {
      headline: 'Social media that builds an audience worth having. Content with a point of view.',
      sublines: ['Strategy with a measurable outcome.', ''],
      pillars: [
        {
          label: 'STRATEGY FIRST, CONTENT SECOND',
          description:
            'Posting without a strategy is just noise. We start by defining what you want social media to do for your business, then build the content plan, platform priorities, and publishing cadence around that objective.',
        },
        {
          label: 'CONTENT THAT EARNS ATTENTION',
          description:
            'We create content that people choose to engage with, not just scroll past. That means a clear point of view, formats that suit the platform, and topics that your audience actually cares about.',
        },
        {
          label: 'REPORTING THAT MEANS SOMETHING',
          description:
            'Follower counts are vanity. We track the metrics that connect to business outcomes, such as reach, saves, link clicks, and conversion events, and use that data to improve every month.',
        },
      ],
      related: [
        { category: 'design', slug: 'social-media-design' },
        {
          category: 'market',
          slug: 'content-marketing',
          title: 'Content Marketing',
        },
        { category: 'market', slug: 'performance-marketing' },
      ],
    },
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
    page: {
      headline: 'Paid media built to earn back its spend.',
      sublines: [
        'Campaigns focused on what matters most: revenue, return, and measurable growth.',
        '',
      ],
      pillars: [
        {
          label: 'SPEND WITH INTENTION',
          description:
            'We manage paid campaigns across Meta, Google, TikTok, and LinkedIn with one clear priority: making every penny work harder. Instead of relying on guesswork or default platform settings, we use data to decide where budget should go, what should be scaled, and what should be stopped.',
        },
        {
          label: 'CREATIVE BUILT FOR PERFORMANCE',
          description:
            'Strong targeting cannot fix weak creative. We develop ad copy, visuals, and video assets that are shaped around the platform, the audience, and the action you want people to take.',
        },
        {
          label: 'OPTIMISATION NEVER STOPS',
          description:
            'Paid media is not a one-time setup. We review performance continuously, test new angles, improve what is working, and remove what is wasting spend. The goal is simple: keep improving ROAS instead of letting results fade over time.',
        },
      ],
      related: [
        { category: 'market', slug: 'social-media-marketing' },
        { category: 'market', slug: 'ppc-advertising', title: 'PPC Advertising' },
        { category: 'market', slug: 'seo-content', title: 'SEO' },
      ],
    },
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
    page: {
      headline: 'Rank for what your customers are already searching for.',
      sublines: ['Organic growth that compounds month over month.', ''],
      pillars: [
        {
          label: 'BUILT ON INTENT SEO',
          description:
            'Works when you rank for what people are actually searching, not just high-volume keywords, but the specific phrases that signal buying intent. We research, map, and target those terms with precision.',
        },
        {
          label: 'TECHNICAL FOUNDATIONS FIRST',
          description:
            'Before content, before links, the site has to be crawlable, fast, and structured correctly. We audit and fix the technical issues that prevent Google from understanding and ranking your pages.',
        },
        {
          label: 'CONTENT THAT RANKS AND CONVERTS',
          description:
            'We produce SEO content that earns rankings and turns visitors into enquiries. Every piece is written to answer a real question, optimised for search, and structured to guide the reader toward action.',
        },
      ],
      related: [
        { category: 'market', slug: 'content-marketing', title: 'Content Marketing' },
        { category: 'develop', slug: 'website-development' },
        { category: 'market', slug: 'performance-marketing' },
      ],
    },
  },
  {
    category: 'market',
    slug: 'ppc-advertising',
    title: 'PPC Advertising',
    summary: 'Google Ads and paid search campaigns built to turn clicks into qualified leads.',
    intro: 'We build and optimise pay-per-click campaigns around search intent, conversion paths, and measurable return.',
    body: [
      'Search, Shopping, Display, and Performance Max — chosen for your offer and funnel, not platform defaults.',
      'Landing pages aligned with ad messaging so spend converts after the click.',
    ],
    deliverables: [
      'Campaign & ad group structure',
      'Keyword research & negative lists',
      'Ad copy & extension sets',
      'Conversion tracking setup',
      'Landing page alignment review',
    ],
    page: {
      headline: 'Pay-per-click campaigns built to turn attention into leads.',
      sublines: [
        'Google Ads and paid search systems designed for action, not empty visibility.',
        '',
      ],
      pillars: [
        {
          label: 'EVERY CLICK HAS A JOB',
          description:
            'PPC should do more than bring people to your website. It should bring the right people, at the right cost, with a clear path to convert. We build campaigns around search intent, conversion signals, keyword quality, and bid control, so budget is spent where it has the strongest chance of producing return.',
        },
        {
          label: 'THE RIGHT FORMAT FOR THE RIGHT GOAL',
          description:
            'Not every campaign belongs in the same place. Search, Shopping, Display, Performance Max, and Demand Gen each work differently. We choose the format based on your offer, audience, and sales journey — not because the platform suggests it by default.',
        },
        {
          label: 'FROM AD TO LANDING PAGE',
          description:
            'A strong ad can still fail if the page does not continue the message. We review, design, and test landing pages for your PPC traffic so the promise in the ad matches what users see after the click.',
        },
      ],
      related: [
        { category: 'market', slug: 'performance-marketing' },
        { category: 'market', slug: 'seo-content', title: 'SEO' },
        { category: 'market', slug: 'social-media-marketing' },
      ],
    },
  },
  {
    category: 'market',
    slug: 'content-marketing',
    title: 'Content Marketing',
    summary: 'Articles, guides, and assets that build authority and bring customers to you.',
    intro: 'We plan and produce content with a distribution strategy across SEO, social, email, and partnerships.',
    body: [
      'Blog posts, case studies, whitepapers, and newsletters planned as one system — not one-off pieces.',
      'Every format tied to funnel stage and measurable outcomes.',
    ],
    deliverables: [
      'Content strategy & editorial calendar',
      'Blog posts & long-form guides',
      'Case studies & proof assets',
      'Distribution plan (SEO, social, email)',
      'Performance reporting',
    ],
    page: {
      headline: 'Content that builds authority and brings customers to you.',
      sublines: ['Articles, guides, and assets your audience comes back for.', ''],
      pillars: [
        {
          label: 'AUTHORITY BEFORE ADVERTISING',
          description:
            'The brands that win long-term are the ones that become the answer to questions their customers are already asking. Content marketing builds that position, systematically, with compounding returns over time.',
        },
        {
          label: 'CONTENT WITH A DISTRIBUTION PLAN',
          description:
            "We don't just write. We plan how each piece gets in front of the right people, through SEO, social, email, and partnerships. Content without distribution is a diary no one reads.",
        },
        {
          label: 'EVERY FORMAT, ONE STRATEGY',
          description:
            'Blog posts, whitepapers, video scripts, case studies, newsletters, each format plays a different role in your funnel. We plan them together so the whole system works as one.',
        },
      ],
      related: [
        { category: 'market', slug: 'seo-content', title: 'SEO' },
        { category: 'market', slug: 'social-media-marketing' },
        { category: 'market', slug: 'email-marketing' },
      ],
    },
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
    page: {
      headline: 'Email that gets opened, read, and acted on.',
      sublines: ['Automated sequences and campaigns that nurture and convert.', ''],
      pillars: [
        {
          label: 'THE CHANNEL YOU OWN',
          description:
            "Unlike social media, your email list belongs to you. We help you build it, segment it, and communicate to it in a way that keeps subscribers engaged and primed to buy when they're ready.",
        },
        {
          label: 'AUTOMATION THAT WORKS WHILE YOU SLEEP',
          description:
            'Welcome sequences, abandoned cart flows, post-purchase nurture, re-engagement campaigns, we set up the automations that deliver the right message at the right moment without manual intervention.',
        },
        {
          label: 'COPY AND DESIGN THAT PERFORM',
          description:
            'We write emails people want to read and design them to render correctly across every client. Every send is tracked, and every sequence is optimised based on what the data tells us.',
        },
      ],
      related: [
        { category: 'market', slug: 'content-marketing', title: 'Content Marketing' },
        { category: 'market', slug: 'performance-marketing' },
        { category: 'manage', slug: 'crm-lead-systems', title: 'CRM & Lead Systems' },
      ],
    },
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
    page: {
      headline: 'Automate the repetitive. Focus on the work that actually needs you.',
      sublines: ['Systems that run without manual input and never forget a step.', ''],
      pillars: [
        {
          label: 'FIND THE BOTTLENECK, BUILD THE FIX',
          description:
            'We map your current processes to identify where time is being lost to manual data entry, copy-pasting, follow-up reminders, and repeated tasks, we build automations that eliminate those moments entirely.',
        },
        {
          label: 'TOOLS THAT WORK TOGETHER',
          description:
            'We connect your existing tools using platforms like Make, Zapier, and n8n, building workflows that trigger automatically, route data correctly, and keep every system in sync without human handholding.',
        },
        {
          label: 'DOCUMENTED AND MAINTAINABLE',
          description:
            'Every automation we build is documented so your team understands what it does, why it exists, and how to adjust it if the process changes. No black boxes. No single points of failure.',
        },
      ],
      related: [
        { category: 'manage', slug: 'ai-workflows', title: 'AI Workflows' },
        { category: 'develop', slug: 'api-integrations', title: 'API Integrations' },
        { category: 'manage', slug: 'crm-lead-systems', title: 'CRM & Lead Systems' },
      ],
    },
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
    page: {
      headline: 'Put AI to work inside the processes that run your business.',
      sublines: ['Practical AI integration. No hype. Just faster, smarter operations.', ''],
      pillars: [
        {
          label: 'AI WHERE IT ACTUALLY HELPS',
          description:
            "We don't apply AI because it's fashionable. We identify the specific tasks in your business, such as classification, summarisation, generation, and extraction, where AI delivers a genuine and measurable time saving.",
        },
        {
          label: 'BUILT INTO YOUR EXISTING SYSTEMS',
          description:
            'AI workflows are most powerful when they sit inside the tools your team already uses. We integrate AI capabilities into your CRM, inbox, documents, and dashboards, not as a separate tool to learn, but as an enhancement to what already exists.',
        },
        {
          label: 'TESTED, MONITORED, IMPROVED',
          description:
            'AI outputs need human oversight until trust is established. We build monitoring into every workflow so errors are caught, edge cases are logged, and the system improves over time rather than drifting.',
        },
      ],
      related: [
        { category: 'manage', slug: 'workflow-automation', title: 'Workflow Automation' },
        { category: 'manage', slug: 'internal-tools', title: 'Internal Tools' },
        { category: 'develop', slug: 'api-integrations', title: 'API Integrations' },
      ],
    },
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
    page: {
      headline: 'Never lose a lead. Never miss a follow-up. Close more deals.',
      sublines: [
        'CRM setup and lead management systems built around how your team actually sells.',
        '',
      ],
      pillars: [
        {
          label: 'A CRM THAT GETS USED',
          description:
            "Most CRM implementations fail because they're set up for the tool's logic, not the team's workflow. We design your CRM around how your sales process actually works, so adoption is natural, not forced.",
        },
        {
          label: 'LEADS THAT NEVER FALL THROUGH',
          description:
            'We build automated lead capture, assignment, and follow-up sequences that ensure every enquiry is actioned at the right time, whether it comes in through the website, an ad, a referral, or an event.',
        },
        {
          label: 'VISIBILITY ACROSS THE PIPELINE',
          description:
            'Dashboards, reports, and alerts that give leadership real-time visibility into pipeline health, conversion rates, and team activity, so decisions are made on data, not memory.',
        },
      ],
      related: [
        { category: 'manage', slug: 'workflow-automation', title: 'Workflow Automation' },
        { category: 'manage', slug: 'ai-workflows', title: 'AI Workflows' },
        { category: 'market', slug: 'email-marketing', title: 'Email Marketing' },
      ],
    },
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
    page: {
      headline: 'Custom tools that make your team faster and your processes tighter.',
      sublines: ['Built for the way your business actually operates. Not the generic way.', ''],
      pillars: [
        {
          label: "WHEN OFF-THE-SHELF DOESN'T FIT",
          description:
            "There are processes in your business that no SaaS product was built to handle. Because they're specific to how you operate. We build the internal tools that fill those gaps without forcing your team to work around the software.",
        },
        {
          label: 'FAST TO DEPLOY, EASY TO USE',
          description:
            "Internal tools don't need to be beautiful. They need to be fast, reliable, and intuitive for the people using them every day. We prioritise function, clarity, and ease of adoption over aesthetics.",
        },
        {
          label: 'INTEGRATED WITH WHAT YOU HAVE',
          description:
            'Your internal tools should pull from and push to the systems your business already relies on, such as CRMs, databases, spreadsheets, communication tools. We make sure nothing operates in isolation.',
        },
      ],
      related: [
        { category: 'manage', slug: 'workflow-automation', title: 'Workflow Automation' },
        { category: 'develop', slug: 'web-app-development', title: 'Web App Development' },
        { category: 'develop', slug: 'api-integrations', title: 'API Integrations' },
      ],
    },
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
    page: {
      headline: 'Turn daily work into clear instructions.',
      sublines: ['SOPs that help your team work without waiting for you.', ''],
      pillars: [
        {
          label: 'KNOWLEDGE THAT STAYS IN THE BUSINESS',
          description:
            'When only one person knows the process, the business depends on memory. We turn that knowledge into clear documentation, so new people onboard faster, mistakes drop, and work continues even when someone is unavailable.',
        },
        {
          label: 'MADE FOR REAL TEAM USE',
          description:
            'SOPs should not feel like manuals no one reads. We write them in a clear, practical format with steps, examples, screenshots, and notes where needed, so your team can actually follow them.',
        },
        {
          label: 'EASY TO FIND, EASY TO FOLLOW',
          description:
            'Good documentation is useless if it is buried. We organise your SOPs with simple naming, clean folders, and searchable structure so the right process is easy to find when it matters.',
        },
      ],
      related: [
        { category: 'manage', slug: 'operations-setup', title: 'Operations Setup' },
        { category: 'manage', slug: 'internal-tools', title: 'Internal Tools' },
        { category: 'manage', slug: 'workflow-automation', title: 'Workflow Automation' },
      ],
    },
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
    page: {
      headline: 'Build the operational backbone your business needs to scale cleanly.',
      sublines: ['Systems, structure, and tools — set up right from the start.', ''],
      pillars: [
        {
          label: 'BUILT TO SCALE, NOT JUST SURVIVE',
          description:
            "Most businesses outgrow the systems they started with. We design operational setups that accommodate growth, so adding people, clients, or revenue doesn't require rebuilding everything from scratch.",
        },
        {
          label: 'THE RIGHT TOOLS FOR YOUR STAGE',
          description:
            "We assess where you are, where you're going, and what tools make sense at your current scale, avoiding the trap of overpaying for complexity you don't need or underinvesting in systems that can't grow with you.",
        },
        {
          label: 'IMPLEMENTATION, NOT JUST ADVICE',
          description:
            "We don't hand you a recommendation deck and leave. We set up the tools, build the workflows, document the processes, and train your team, so the operational system is running before we step back.",
        },
      ],
      related: [
        { category: 'manage', slug: 'sop-documentation', title: 'SOP Documentation' },
        { category: 'manage', slug: 'workflow-automation', title: 'Workflow Automation' },
        { category: 'manage', slug: 'crm-lead-systems', title: 'CRM & Lead Systems' },
      ],
    },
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

function sentence(text: string): string {
  const t = text.trim();
  if (!t) return '';
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/** Resolved page copy for the service detail template (custom or generated). */
export function getServiceOfferingPageContent(offering: ServiceOffering): ServiceOfferingPageContent {
  if (offering.page) return offering.page;

  const summary = sentence(offering.summary);
  const headline = `${offering.title} that ${summary.charAt(0).toLowerCase()}${summary.slice(1)}`;

  const sublines: [string, string] = [
    sentence(offering.intro),
    sentence(offering.body[0] ?? offering.deliverables[0] ?? ''),
  ];

  const pillars: ServiceOfferingPageContent['pillars'] = [
    {
      label: 'WHY IT MATTERS',
      description: offering.intro,
    },
    {
      label: 'HOW WE APPROACH IT',
      description: offering.body[0] ?? offering.summary,
    },
    {
      label: 'BUILT TO LAST',
      description:
        offering.body[1] ??
        `You get ${offering.deliverables.slice(0, 2).join(', ').toLowerCase()}, and more — scoped to how you actually work.`,
    },
  ];

  return { headline, sublines, pillars };
}

export type ResolvedServiceRelated = {
  offering: ServiceOffering;
  title?: string;
  summary?: string;
};

function parseRelatedRef(ref: string, defaultCategory: ServiceCategory): ServiceRelatedLink {
  if (ref.includes('/')) {
    const [category, slug] = ref.split('/') as [ServiceCategory, string];
    return { category, slug };
  }
  return { category: defaultCategory, slug: ref };
}

/** Other design panel tags (same field on /services) for in-page related navigation. */
export function getDesignFieldSiblingLinks(currentSlug: string): ServiceRelatedLink[] {
  return DESIGN_SERVICE_PANEL_SLUGS.filter((slug) => slug !== currentSlug).map((slug) => ({
    category: 'design' as const,
    slug,
  }));
}

/** Related offerings for the bottom cards (custom order, including other categories). */
export function getRelatedServiceOfferings(
  offering: ServiceOffering,
  limit = 3
): ResolvedServiceRelated[] {
  const page = offering.page;
  const isDesignPanel = (
    offering.category === 'design' &&
    (DESIGN_SERVICE_PANEL_SLUGS as readonly string[]).includes(offering.slug)
  );

  const links: ServiceRelatedLink[] =
    page?.related ??
    page?.relatedSlugs?.map((ref) => parseRelatedRef(ref, offering.category)) ??
    (isDesignPanel ? getDesignFieldSiblingLinks(offering.slug) : []);

  if (links.length) {
    return links
      .map((link) => {
        const resolved = getServiceOffering(link.category, link.slug);
        if (!resolved) return null;
        return {
          offering: resolved,
          title: link.title,
          summary: link.summary,
        };
      })
      .filter((row): row is ResolvedServiceRelated => Boolean(row))
      .slice(0, limit);
  }

  const siblings = getOfferingsByCategory(offering.category).filter((o) => o.slug !== offering.slug);
  return siblings.slice(0, limit).map((o) => ({ offering: o }));
}

/** Design tags shown on the main Services page (clickable field buttons). */
export const DESIGN_SERVICE_PANEL_SLUGS = [
  'brand-identity',
  'ui-ux-design',
  'pitch-deck-design',
  'social-media-design',
  'design-systems',
] as const;

export function getDesignPanelOfferings(): ServiceOffering[] {
  return DESIGN_SERVICE_PANEL_SLUGS.map((slug) =>
    SERVICE_OFFERINGS.find((o) => o.category === 'design' && o.slug === slug)
  ).filter((o): o is ServiceOffering => Boolean(o));
}

/** Develop tags shown on the main Services page (clickable field buttons). */
export const DEVELOP_SERVICE_PANEL_SLUGS = [
  'website-development',
  'shopify-development',
  'web-app-development',
  'mobile-app-development',
  'api-integrations',
  'maintenance-support',
] as const;

/** Market tags shown on the main Services page (clickable field buttons). */
export const MARKET_SERVICE_PANEL_SLUGS = [
  'social-media-marketing',
  'performance-marketing',
  'seo-content',
  'ppc-advertising',
  'content-marketing',
  'email-marketing',
] as const;

/** Manage tags shown on the main Services page (clickable field buttons). */
export const MANAGE_SERVICE_PANEL_SLUGS = [
  'workflow-automation',
  'ai-workflows',
  'crm-lead-systems',
  'internal-tools',
  'sop-documentation',
  'operations-setup',
] as const;
