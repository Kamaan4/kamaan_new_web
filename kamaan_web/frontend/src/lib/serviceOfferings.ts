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

/** One "sound familiar?" pain card in the story-scroll template. */
export type ServiceStoryPain = {
  title: string;
  text: string;
};

/** One numbered step in the "how we work" part of the story-scroll template. */
export type ServiceStoryStep = {
  title: string;
  text: string;
};

/**
 * Copy for the story-scroll service template: the page reads like a short
 * story (the problem → why it happens → how we fix it → life after → CTA).
 * When an offering has `page.story`, the detail route renders this layout
 * instead of the classic hero + pillars one.
 */
export type ServiceStoryContent = {
  headline: string;
  lede: string;
  painLabel: string;
  pains: ServiceStoryPain[];
  shiftLabel: string;
  shiftTitle: string;
  shiftParagraphs: string[];
  approachLabel: string;
  steps: ServiceStoryStep[];
  /** Heading over the deliverables chips (chips come from `deliverables`). */
  deliverablesLabel: string;
  afterLabel: string;
  afterTitle: string;
  afterItems: string[];
  closingTitle: string;
  closingText: string;
  ctaLabel: string;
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
  /** When set, the detail route renders the story-scroll layout instead. */
  story?: ServiceStoryContent;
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

/** Catalog for the 25 public /services/:category/:slug pages.
 *  If you add or rename one, also update kamaan_web/service-routes.json (sitemap + Googlebot 200). */
export const SERVICE_OFFERINGS: ServiceOffering[] = [
  // —— Design ——
  {
    category: 'design',
    slug: 'brand-identity',
    title: 'Brand Identity',
    summary: 'Visual identity systems that make your brand easier to recognize and trust.',
    intro: 'We shape how your brand looks, sounds, and shows up, so people understand who you are at a glance.',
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
      story: {
        headline: 'People see your business every day. Do they remember it?',
        lede: "A logo isn't a brand. A brand is what people recall when you're not in the room. If yours changes with every post, deck, and page, nothing sticks. Here's how we fix that.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Every touchpoint looks slightly different.',
            text: "The website says one thing, the deck says another, and the socials do their own thing. Customers can't hold onto a moving target.",
          },
          {
            title: 'You explain your business more than you should.',
            text: "When the identity doesn't carry the message, you end up doing its job in every single conversation.",
          },
          {
            title: 'Your team improvises the brand daily.',
            text: 'No rules means every designer, freelancer, and intern makes it up as they go. Quality depends on who touched it last.',
          },
          {
            title: "It doesn't look like the price you charge.",
            text: 'You do premium work, but the first impression suggests otherwise. People decide fast, and they rarely tell you.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: "Recognition isn't luck. It's repetition with a system behind it.",
        shiftParagraphs: [
          "Brands people remember aren't necessarily prettier. They're more consistent. The same colours, the same voice, the same feel, over and over, until the market can't help but recognise them.",
          "That takes more than a logo file. It takes a system: rules and assets your whole team can use without a designer looking over their shoulder.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We dig before we draw',
            text: "Positioning first: who you're for, what you stand against, and why you're different. The visuals have to say something before they can look like something.",
          },
          {
            title: 'We build the identity',
            text: 'Logo suite, typography, colour, and voice, designed to work together everywhere your brand appears, from a favicon to a billboard.',
          },
          {
            title: 'We write the rules down',
            text: "Guidelines in PDF and Figma that say what goes where, so consistency doesn't depend on memory.",
          },
          {
            title: 'We set your team up',
            text: 'Starter templates for your key touchpoints, so the new identity shows up in the real world fast, not just in a brand book.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life after the rebrand',
        afterTitle: 'What actually changes',
        afterItems: [
          'Everything you publish looks like it came from one company.',
          'New design work starts from rules, not from scratch.',
          'The brand holds up whether a designer touched it or an intern did.',
          'People start recognising you before they read the name.',
        ],
        closingTitle: "Let's find out what your brand should look like.",
        closingText: "Book a free intro call. Bring what you have, even if it's just a logo and a hunch. We'll tell you what's working, what isn't, and what we'd do first.",
        ctaLabel: 'Book an intro call',
      },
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
      'Wireframes through high-fidelity UI, with responsive layouts, interaction notes, and specs your developers can trust.',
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
      story: {
        headline: "Pretty screens don't pay the bills. Clear ones do.",
        lede: "Good design isn't decoration. It's the difference between a visitor who finds what they need and one who gives up. Here's what usually goes wrong, and how we design around it.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'People get lost on the way to buying.',
            text: "They land, they look around, they can't tell what to do next. Every extra moment of confusion costs you a customer.",
          },
          {
            title: 'The design was based on guesses.',
            text: "Nobody checked how real users think or where they drop off. So the layout serves the company's org chart, not the customer.",
          },
          {
            title: 'Developers keep asking what the designer meant.',
            text: 'Vague mockups turn into rebuilt screens, missed states, and a product that never quite matches the vision.',
          },
          {
            title: "It works on the designer's laptop. Only there.",
            text: 'Real users are on old phones, small screens, and bad connections. Designs that ignore that fall apart in the wild.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Good interfaces are invisible. Users just get where they were going.',
        shiftParagraphs: [
          "When design works, nobody notices it. People find the button, fill the form, finish the task, and move on with their day. When it doesn't, they blame themselves for a moment, and then they leave.",
          "The way there isn't taste. It's mapping every flow, state, and decision before a pixel gets placed, and checking the design against how your users actually behave.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We map the flows first',
            text: "Where users come from, what they're trying to do, and every step in between. Wireframes before polish, structure before style.",
          },
          {
            title: 'We design around your users',
            text: 'Research into what they expect and where they hesitate, so screens feel obvious instead of clever.',
          },
          {
            title: 'We design every state',
            text: 'Loading, empty, error, success, mobile. The unglamorous screens are where real products live or die.',
          },
          {
            title: 'We hand off without the guesswork',
            text: 'Organised Figma files, component specs, and notes your developers can build from without a single "what did they mean here?"',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life after the redesign',
        afterTitle: 'What actually changes',
        afterItems: [
          'Visitors find what they came for without help.',
          'Your developers build from specs, not interpretations.',
          'The product looks right on a cheap Android, not just a studio monitor.',
          'Fewer support questions that start with "how do I…"',
        ],
        closingTitle: "Let's look at your screens together.",
        closingText: "Book a free intro call. Show us your site or product, and we'll point out the three things we'd fix first. No charge for the honesty.",
        ctaLabel: 'Book an intro call',
      },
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
      'Tight structure, strong visuals, and messaging that supports how you actually pitch: investors, partners, or sales.',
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
      story: {
        headline: "You get ten minutes in the room. Your slides shouldn't waste them.",
        lede: "Investors and buyers decide fast, and they skim. A deck that rambles, buries the numbers, or looks homemade makes the decision for them. Here's how we build ones that don't.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'The story is in your head, not the deck.',
            text: "You tell it well live. But the deck gets forwarded to people who've never heard you speak, and on its own it says very little.",
          },
          {
            title: 'Forty slides, no spine.',
            text: 'Everything felt important, so everything went in. Now the one thing that matters is on slide 23.',
          },
          {
            title: "The numbers don't land.",
            text: 'Your traction is real, but it sits trapped in cramped tables and default charts nobody stops to read.',
          },
          {
            title: 'Updating it breaks it.',
            text: 'Change one number and the layout collapses. So the team pitches with stale slides rather than touch the design.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'A great deck is a story with a spine, not a pile of slides.',
        shiftParagraphs: [
          'The decks that raise money and close deals follow an arc: the problem, the insight, the solution, the proof, the ask. Everything on every slide either moves that arc forward or gets cut.',
          'Design comes second, and it has one job: make the argument land harder. Charts that make the point at a glance, layouts that guide the eye, and a look that says this company has its act together.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We fix the story first',
            text: "We outline the narrative with you before designing anything. If the argument doesn't work as ten sentences, it won't work as ten slides.",
          },
          {
            title: 'We design the argument',
            text: 'Custom slides, data visuals, and product shots that make each point faster than words could.',
          },
          {
            title: 'We build for two rooms',
            text: "The live version for when you present, and the leave-behind that reads well when you're not there to narrate.",
          },
          {
            title: 'We leave it editable',
            text: 'Masters in PowerPoint, Keynote, or Google Slides, so your team can update numbers without breaking the design.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with the new deck',
        afterTitle: 'What actually changes',
        afterItems: [
          "The deck makes your case even when you're not in the room.",
          'The questions change from "what do you do?" to "how big can this get?"',
          "Numbers you're proud of finally look the part.",
          'Your team updates slides without fear.',
        ],
        closingTitle: 'Rehearsing the pitch already? Good timing.',
        closingText: "Book a free intro call. Walk us through your current deck and we'll tell you where the story sags and what we'd cut. Useful even if you never hire us.",
        ctaLabel: 'Book an intro call',
      },
      headline: 'Pitch decks that tell your story before the room loses interest.',
      sublines: ['Clear structure. Compelling visuals.', 'A narrative investors follow.'],
      pillars: [
        {
          label: 'STRUCTURE BEFORE SLIDES',
          description:
            'A great pitch deck is a story with a spine. We work with you to define the narrative arc (the problem, the insight, the solution, the traction, and the ask) before designing a single slide.',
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
      'Carousels, stories, ads, and post systems built for your platforms and formats, not one-off graphics that drift from the brand.',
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
      story: {
        headline: "Your feed shouldn't look like five different companies posted it.",
        lede: "One week it's a Canva template, the next it's whatever the intern liked. Each post might be fine alone, but together they add up to nothing. Here's how a design system changes that.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Every post starts from a blank page.',
            text: 'No templates, no rules. Making one graphic takes an hour, and it still might not match the last one.',
          },
          {
            title: 'The feed has no face.',
            text: "Scroll your grid and squint: could anyone tell it's all one brand? If not, followers can't either.",
          },
          {
            title: 'Formats keep tripping you up.',
            text: "The story crops the carousel, the reel cover doesn't match, the ad gets rejected for too much text. Every platform wants something different.",
          },
          {
            title: "Quality depends on who's available.",
            text: 'When the designer is busy, posting stops or standards drop. Neither is a real option.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Consistency compounds. A system is how you keep it.',
        shiftParagraphs: [
          "Accounts that grow aren't posting better one-offs. They're recognisable in half a second of scroll, because every post shares the same bones: type, colour, layout, tone.",
          "You don't get that by trying harder each morning. You get it from templates and rules that make the consistent thing the easy thing.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We audit your channels',
            text: "What's working, what's off-brand, and which formats your audience actually engages with.",
          },
          {
            title: 'We design the system',
            text: 'Post, carousel, story, and ad templates that carry your identity across every format without breaking.',
          },
          {
            title: 'We build it in your tools',
            text: 'Canva, Figma, or Adobe, set up so your team drops in content and the brand stays locked.',
          },
          {
            title: 'We write the playbook',
            text: 'Simple usage guidelines so anyone on the team can publish confidently.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with the system',
        afterTitle: 'What actually changes',
        afterItems: [
          'A post takes minutes, not an afternoon.',
          'Your grid looks like one brand with one point of view.',
          'Every format fits: feed, story, reel cover, ad.',
          "The intern's post looks as sharp as the designer's.",
        ],
        closingTitle: "Let's make your feed recognisable.",
        closingText: "Book a free intro call. We'll scroll your accounts together and show you exactly where the brand leaks.",
        ctaLabel: 'Book an intro call',
      },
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
      story: {
        headline: 'Your team keeps designing the same button.',
        lede: 'Every new screen starts a small archaeology dig: which blue is right, which spacing, which button style? A design system answers those questions once, so your team can spend time on real problems.',
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Nothing matches anything.',
            text: 'Five shades of the brand colour, three button styles, spacing by feel. Each one a reasonable decision at the time.',
          },
          {
            title: 'Design and code drift apart.',
            text: "The Figma says one thing, production says another, and nobody's sure which is the truth.",
          },
          {
            title: 'New screens take too long.',
            text: 'Without shared components, every feature reinvents pieces that already exist somewhere.',
          },
          {
            title: 'Onboarding designers is slow.',
            text: 'New people spend weeks learning unwritten rules by making mistakes against them.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Decide once. Reuse forever.',
        shiftParagraphs: [
          'A design system is a single source of truth: tokens, components, and rules that both designers and developers work from. When it exists, consistency stops being an effort and becomes the default.',
          "It's not bureaucracy. Done right, it's the thing that makes shipping faster, because the boring decisions are already made.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We audit what exists',
            text: 'Every colour, type style, and component in the wild today, catalogued so we know what to keep and what to kill.',
          },
          {
            title: 'We define the tokens',
            text: 'Colour, type, and spacing decisions written down and mapped to code, so a change propagates instead of scattering.',
          },
          {
            title: 'We build the library',
            text: 'Figma components with variants, states, and accessibility notes that map one-to-one to your front end.',
          },
          {
            title: 'We plan for growth',
            text: 'Clear rules for extending the system, so it stays useful as the product grows instead of rotting in a folder.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with the system',
        afterTitle: 'What actually changes',
        afterItems: [
          'New screens assemble from parts instead of starting from zero.',
          'Design and code finally agree with each other.',
          'Brand consistency survives team changes.',
          'New designers are productive in days, not weeks.',
        ],
        closingTitle: "Let's stop the redesign-the-button cycle.",
        closingText: "Book a free intro call. We'll look at your product and tell you whether you need a full system or just a tidy component library. They're very different price tags.",
        ctaLabel: 'Book an intro call',
      },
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
      story: {
        headline: 'Your website looks fine. So why is it so quiet?',
        lede: "Most business websites don't fail loudly. They just sit there while would-be customers quietly pick someone else. Here's how that happens, and what we do about it.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'People visit, then vanish.',
            text: "Analytics says you're getting traffic. The inbox says otherwise. Visitors leave before you ever find out what they came for.",
          },
          {
            title: "It's slow, and you've stopped noticing.",
            text: "You've seen your own site load a thousand times. New visitors haven't. On a phone with weak signal, plenty of them give up before the page even appears.",
          },
          {
            title: 'Small changes need a developer.',
            text: 'Updating a headline or swapping a photo means emailing someone and waiting. So updates stop happening, and the site slowly goes stale.',
          },
          {
            title: "You can't tell if it's earning its keep.",
            text: "No tracking, no numbers. Whether the website actually brings in business is anyone's guess.",
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Most websites are built to be launched. Yours should be built to be used.',
        shiftParagraphs: [
          "Here's the usual story: an agency designs something attractive, ships it, sends the final invoice, and moves on. Nobody ever agreed on what the site was supposed to do for the business. So it does nothing in particular.",
          "The fix isn't more pages or a flashier design. It's building the site around a job: bring in enquiries, sell, get calls booked. Then checking, with real numbers, that it's doing that job.",
        ],
        approachLabel: 'How we build',
        steps: [
          {
            title: 'We agree on the job first',
            text: 'Before anything gets designed or coded, we settle what the site must do for you. Every decision after that gets tested against it.',
          },
          {
            title: 'We build it fast and clean',
            text: 'Quick to load on real phones and real connections, structured so Google understands it, and tested properly before you ever see a link.',
          },
          {
            title: 'We hand you the keys',
            text: 'Your team gets a site they can update without touching code, plus documentation in plain English. You own the site, the content, and the data.',
          },
          {
            title: 'We wire in the measuring tape',
            text: 'Analytics set up from day one, so "is the website working?" has an answer with a number in it.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life after launch',
        afterTitle: 'What actually changes',
        afterItems: [
          'The site loads in a blink, even on hotel wifi.',
          'Enquiries come in with context, so you know which page convinced them.',
          'Your team updates content themselves. No tickets, no waiting.',
          'You see real numbers on visits, enquiries, and what each one costs you.',
        ],
        closingTitle: 'The first step is a conversation, not a contract.',
        closingText: "Book a free intro call. We'll look at what you have, tell you honestly what's worth fixing and what isn't, and you'll walk away with something useful either way.",
        ctaLabel: 'Book an intro call',
      },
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
      'Theme customization or headless setups, with product templates, collections, and apps chosen for maintainability.',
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
      story: {
        headline: 'People add to cart. Then your store gets in the way.',
        lede: "Traffic isn't your problem. The store is: slow pages, a clunky checkout, a theme fighting your brand. Here's how we build Shopify stores that get out of the buyer's way.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Carts get abandoned at the last step.',
            text: 'Shoppers do the hard part, then a slow or confusing checkout gives them one more chance to think twice. Many take it.',
          },
          {
            title: 'The theme almost fits.',
            text: 'Every change is a workaround on top of a workaround. The store looks like the template, not like your brand.',
          },
          {
            title: "Pages load like it's 2012.",
            text: 'Apps stacked on apps have made everything heavy. Every second of loading costs sales, especially on mobile.',
          },
          {
            title: 'Running it is a part-time job.',
            text: 'Inventory here, email there, orders somewhere else. Your team spends evenings reconciling tools that should talk to each other.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'A store has one job: make buying easy.',
        shiftParagraphs: [
          "Conversion isn't a trick you bolt on later. It's the sum of a hundred small decisions: how fast the page opens, how clearly the product reads, how few taps stand between wanting and paying.",
          "Shopify gives you a solid engine. The difference between stores that convert and stores that don't is what gets built on top.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We design around buying',
            text: 'Product pages that answer real questions, trust signals where doubt creeps in, and a path to checkout with nothing in the way.',
          },
          {
            title: 'We build custom without the fragility',
            text: 'A theme that matches your brand but stays fast, updatable, and manageable from the normal Shopify admin.',
          },
          {
            title: 'We connect your operations',
            text: 'Inventory, fulfilment, email, and analytics wired together, so data flows and your team stops double-entering.',
          },
          {
            title: 'We train your team',
            text: 'Documentation and a proper handover, so day-to-day changes never need a developer.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life after launch',
        afterTitle: 'What actually changes',
        afterItems: [
          'Pages open fast, even on a phone in a car park.',
          'Checkout stops leaking the sales you already earned.',
          'The store looks like your brand, not a template.',
          'Your team runs it from one admin without calling anyone.',
        ],
        closingTitle: "Let's find where your store leaks.",
        closingText: "Book a free intro call. We'll walk through your store like a customer would and show you where buyers fall out.",
        ctaLabel: 'Book an intro call',
      },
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
      'Component-based front ends, sensible API integration, and auth flows built for real users, not demo paths only.',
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
      story: {
        headline: 'Your business runs on spreadsheets that were never meant to run a business.',
        lede: "Somewhere between the shared sheet, the email chains, and the tool that almost fits, hours vanish every week. A well-built web app replaces that mess. Here's how we get there.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'The spreadsheet has become load-bearing.',
            text: 'One file with fifteen tabs holds the company together. One wrong sort could take it apart.',
          },
          {
            title: 'Off-the-shelf tools almost fit.',
            text: "You've bent your process around software that was designed for someone else's business.",
          },
          {
            title: 'The last developer left no map.',
            text: "There's code, somewhere, that someone built years ago. Nobody dares touch it.",
          },
          {
            title: "You know what you need. Nobody's built it.",
            text: 'The idea is clear. What has been missing is a team that can scope it honestly and ship it properly.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Custom software should fit your business, not the other way round.',
        shiftParagraphs: [
          "The best web apps aren't the ones with the most features. They're the ones shaped exactly like the problem: your workflow, your rules, your edge cases. That's what off-the-shelf can never quite do.",
          "The catch is that custom has a reputation for bloated budgets and black boxes. That's a builder problem, not a custom problem. Clear scope, clean architecture, and honest communication fix it.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We scope the real problem',
            text: 'Discovery first: what the app must do, who uses it, and what done looks like. No building until that is agreed.',
          },
          {
            title: 'We architect for change',
            text: 'Clean, documented code with a structure that survives requirement changes, because requirements always change.',
          },
          {
            title: 'We build for real users',
            text: 'Auth, roles, and flows designed for how your people actually work, tested on more than the happy path.',
          },
          {
            title: 'We ship and stay reachable',
            text: "Deployment, documentation, and support after launch. You're never left holding software you can't run.",
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life after launch',
        afterTitle: 'What actually changes',
        afterItems: [
          'The fifteen-tab spreadsheet gets a dignified retirement.',
          'Your process runs in software shaped for it.',
          'The next developer can read the code and understand it.',
          'Adding a feature is a conversation, not a rewrite.',
        ],
        closingTitle: 'Tell us what the spreadsheet does.',
        closingText: "Book a free intro call. Describe the process that hurts, and we'll tell you what a fix looks like and what it would honestly cost.",
        ctaLabel: 'Book an intro call',
      },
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
            'We build on clean, documented code with a structure that holds up as requirements change. No spaghetti, no black boxes, just well-reasoned decisions your next developer can understand.',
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
    intro: 'We build mobile apps (native or cross-platform) with performance and usability as defaults.',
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
      story: {
        headline: 'Getting downloaded is easy. Getting opened twice is the hard part.',
        lede: "Most apps get abandoned within days: slow, confusing, or just a website in a costume. We build mobile apps people keep on their home screen. Here's the difference.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'The app is a website in a costume.',
            text: 'Web pages wrapped in an app shell feel wrong immediately: slow taps, odd scrolling, none of the polish people expect.',
          },
          {
            title: 'iOS and Android means paying twice.',
            text: 'Two codebases, two teams, two sets of bugs. The budget doubles before the first release.',
          },
          {
            title: 'It falls apart offline.',
            text: 'Real users ride lifts and lose signal. Apps that assume perfect connections punish them for it.',
          },
          {
            title: 'The store release keeps slipping.',
            text: 'Review rejections, certificates, crash reports. The operational side of mobile eats weeks nobody planned for.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: "Mobile isn't a smaller website. It's a different habit.",
        shiftParagraphs: [
          'People use phones in queues, in beds, with one thumb and three percent battery. Apps that respect that context, fast, forgiving, at home on the platform, are the ones that survive the first week.',
          "You don't need two native teams to get there. Built well, one shared codebase delivers native quality on both platforms for a fraction of the cost.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We design for thumbs',
            text: 'Platform conventions, gestures, offline states, and speed, considered from the first sketch.',
          },
          {
            title: 'We build once, ship twice',
            text: 'React Native gives iOS and Android one codebase without the compromises users can feel.',
          },
          {
            title: 'We test on real devices',
            text: 'Old phones, small screens, flaky connections. Where your users actually live.',
          },
          {
            title: 'We handle the launch',
            text: 'App Store and Play Store submission, analytics, crash monitoring, and an update plan. The unglamorous parts, done.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life after launch',
        afterTitle: 'What actually changes',
        afterItems: [
          'The app feels native because it behaves natively.',
          'One codebase, both platforms, one bill.',
          'It works in the lift and syncs when signal returns.',
          'Crashes get caught by monitoring, not by one-star reviews.',
        ],
        closingTitle: 'Got an app idea, or an app problem?',
        closingText: "Book a free intro call. Either way, we'll give you a straight read on scope, timeline, and whether mobile is even the right move for you.",
        ctaLabel: 'Book an intro call',
      },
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
            'Submitting to the App Store and Play Store, setting up analytics, monitoring crashes, and planning updates: we handle the operational side of mobile so you can focus on the product.',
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
      story: {
        headline: "Your tools don't talk to each other. So your team does the talking.",
        lede: "Every copy-paste between systems is a small tax: minutes lost, errors introduced, follow-ups forgotten. Integrations remove the tax. Here's how we build ones that don't break.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Data lives in five places, correctly in none.',
            text: 'The CRM says one thing, the invoice system another. Someone reconciles them by hand, monthly, grudgingly.',
          },
          {
            title: 'Copy-paste is a job description now.',
            text: 'Real hours go into moving information between tools that were supposed to save time.',
          },
          {
            title: 'The old integration breaks silently.',
            text: "It worked until it didn't, and nobody noticed for three weeks. The missing data turned up as an awkward customer call.",
          },
          {
            title: 'Vendors say "we have an API" and stop there.',
            text: 'The connection is possible in theory. In practice, nobody on your side has time to make it real.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Information should move on its own. Reliably. Quietly.',
        shiftParagraphs: [
          "A good integration is invisible: an order arrives, the inventory updates, the invoice raises, the CRM logs it, and no human touched anything. That's not futuristic. It's plumbing, built carefully.",
          "The careful part matters. An integration that fails silently is worse than none at all, so error handling and alerting aren't extras. They're the job.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We map the flow first',
            text: "What data needs to move, from where to where, and what happens when something's missing or duplicated.",
          },
          {
            title: 'We build the connection',
            text: 'Webhooks, APIs, and sync patterns chosen for reliability, not novelty.',
          },
          {
            title: 'We plan for failure',
            text: 'Logging, retries, and alerts, so when something breaks you hear it from the system, not from a customer.',
          },
          {
            title: 'We document the plumbing',
            text: 'Data maps and runbooks your team can extend when vendors change or new tools arrive.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life after go-live',
        afterTitle: 'What actually changes',
        afterItems: [
          'Data enters once and appears everywhere it should.',
          'The copy-paste hours go back to real work.',
          'When something fails, an alert fires the same minute.',
          'Adding the next tool is a connection, not a project.',
        ],
        closingTitle: 'Which two tools annoy you most?',
        closingText: "Book a free intro call and tell us. We'll sketch the fix on the call, including whether it needs custom work or just an afternoon in Zapier.",
        ctaLabel: 'Book an intro call',
      },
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
    intro: 'We handle updates, fixes, and small improvements after launch, so you’re not stuck maintaining alone.',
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
      story: {
        headline: "Websites don't break during business hours.",
        lede: "They break on Friday night, before the campaign launch, in the middle of checkout. Maintenance is the difference between a bad five minutes and a bad month. Here's what ongoing care looks like with us.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: "Nobody's watching the site.",
            text: 'It works, probably. Last time anyone checked was when someone complained.',
          },
          {
            title: 'Updates keep piling up.',
            text: 'Plugins, dependencies, security patches. Each ignored update is a small bet that nothing goes wrong.',
          },
          {
            title: 'When it breaks, panic shopping begins.',
            text: 'No developer on call means scrambling for a stranger at emergency rates while the site sits down.',
          },
          {
            title: 'Every fix starts from zero.',
            text: 'A new freelancer each time means paying them to relearn how the site was built before they touch anything.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Problems are cheapest before they happen.',
        shiftParagraphs: [
          "Almost every site disaster announces itself early: an outdated dependency, a slowing page, a failing backup. Monitoring catches the announcement. Maintenance acts on it. The disaster doesn't happen.",
          'The other half is knowing who to call. A team that already knows your setup fixes in an hour what a stranger fixes in a week.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We learn your system',
            text: 'Documentation, access, and a proper map of how everything fits together, before anything needs fixing.',
          },
          {
            title: 'We watch it constantly',
            text: 'Uptime, performance, and security monitoring, so issues surface as alerts instead of complaints.',
          },
          {
            title: 'We keep it current',
            text: 'Patches and updates on a schedule, tested before they touch your live site.',
          },
          {
            title: 'We answer when it matters',
            text: 'Clear response times and a direct line. No ticket queues while your site is down.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with cover',
        afterTitle: 'What actually changes',
        afterItems: [
          "Someone is watching the site, and it isn't you.",
          'Updates happen on schedule, not after incidents.',
          'When something breaks, the person fixing it already knows your setup.',
          'A monthly summary tells you what happened and what is next.',
        ],
        closingTitle: "How's your site doing right now? Genuinely, do you know?",
        closingText: "Book a free intro call. We'll run a quick health check on your site and show you what we find, no strings attached.",
        ctaLabel: 'Book an intro call',
      },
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
      'Channel strategy, content calendars, and creative direction aligned with your brand, not random posts.',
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
      story: {
        headline: 'Posting every day. Hearing nothing back.',
        lede: "You're showing up, the content is going out, and the needle isn't moving. The problem usually isn't effort. It's posting without a strategy. Here's what we do differently.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Content without a compass.',
            text: "Posts happen because it's Tuesday, not because they serve a plan. Effort goes out, nothing comes back.",
          },
          {
            title: 'Followers that never buy.',
            text: 'The audience grows, politely, and stays a number on a screen. None of it shows up in sales.',
          },
          {
            title: 'Every platform gets the same post.',
            text: 'What works on LinkedIn dies on TikTok. Copy-pasting across channels means being mediocre on all of them.',
          },
          {
            title: 'Reporting is a screenshot of likes.',
            text: 'Nobody can say what social actually did for the business last quarter.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Social works when it has a job, an audience, and a point of view.',
        shiftParagraphs: [
          "The accounts that turn followers into customers decide upfront what social is for: leads, hiring, proof, or reach. Then every post either serves that or doesn't go out.",
          'And they say something. A point of view is what makes people follow a business instead of just scrolling past it.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We define the job',
            text: 'What social should do for your business, which platforms deserve effort, and which to ignore guilt-free.',
          },
          {
            title: 'We build the content engine',
            text: "Pillars, formats, and a calendar your team can sustain, because a plan that burns out in three weeks isn't a plan.",
          },
          {
            title: 'We make it platform-native',
            text: 'Each channel gets content shaped for how people actually use it, not one post stretched across five.',
          },
          {
            title: 'We report what matters',
            text: 'Reach, clicks, saves, and enquiries tied to business outcomes, reviewed monthly and used to improve.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with a strategy',
        afterTitle: 'What actually changes',
        afterItems: [
          'Every post has a reason to exist.',
          'The calendar runs without heroics.',
          'Social starts sending actual enquiries, not just likes.',
          'Monthly reports say what worked, in plain numbers.',
        ],
        closingTitle: "Let's give your social a job.",
        closingText: "Book a free intro call. We'll review your accounts and tell you which platform is worth doubling down on, and which to quietly drop.",
        ctaLabel: 'Book an intro call',
      },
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
      'Iterative testing, not set-and-forget spends.',
    ],
    deliverables: [
      'Campaign structure & naming',
      'Ad creative sets',
      'Landing page alignment review',
      'Tracking & conversion setup',
      'Optimization & reporting rhythm',
    ],
    page: {
      story: {
        headline: 'Ad money goes out every month. What comes back?',
        lede: "Paid media either earns its spend or eats it, and without proper tracking you can't tell which. Here's how we run campaigns where every pound has a job.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: "Budget burns while nobody's steering.",
            text: 'Set-and-forget campaigns drift. Platforms happily spend whatever you give them, working or not.',
          },
          {
            title: "The tracking can't be trusted.",
            text: "Numbers in the ad platform don't match reality, so decisions get made on faith.",
          },
          {
            title: 'One ad, run into the ground.',
            text: 'The same creative for months. Costs creep up as everyone who would respond already has.',
          },
          {
            title: 'Agencies report activity, not results.',
            text: 'Impressions and clicks look busy in a slide deck. Revenue is oddly absent.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Paid media is a system you tune, not a tap you open.',
        shiftParagraphs: [
          "Profitable accounts share a rhythm: test creative, read honest data, cut the losers, feed the winners, repeat. It's less glamorous than a big campaign idea, and far more effective.",
          'The foundation is measurement you can trust. Fix the tracking first and half the strategy debates settle themselves.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We fix the tracking first',
            text: 'Conversion data you can actually trust, wired to what matters: leads, sales, revenue.',
          },
          {
            title: 'We structure for testing',
            text: 'Campaigns across Meta, Google, TikTok, or LinkedIn built to learn fast and scale what wins.',
          },
          {
            title: 'We keep creative fresh',
            text: 'Ad copy and visuals shaped for each platform, refreshed before fatigue sets in.',
          },
          {
            title: 'We optimise on a rhythm',
            text: 'Weekly reviews, honest cuts, deliberate scaling. Never set-and-forget.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with managed spend',
        afterTitle: 'What actually changes',
        afterItems: [
          'You know the true cost of a lead, to the pound.',
          'Losing ads die fast, winning ads get fed.',
          'Reports lead with revenue, not impressions.',
          'Budget scales when the numbers say it is earning.',
        ],
        closingTitle: 'Wondering where your ad budget goes?',
        closingText: "Book a free intro call. Give us view access and we'll find the waste in your account before we ever send a proposal.",
        ctaLabel: 'Book an intro call',
      },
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
    intro: 'We create SEO-informed content that still reads like a human wrote it, because it did.',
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
      story: {
        headline: 'Your customers are searching right now. Someone else shows up.',
        lede: "Every day, people type your exact service into Google. Whoever appears earns the enquiry. Here's how we make that you, with content that ranks and converts.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Invisible for the searches that matter.',
            text: 'You rank for your own name and little else. The buying keywords belong to competitors.',
          },
          {
            title: 'Traffic that never enquires.',
            text: 'Visitors arrive from vague keywords, read, and leave. Volume without intent is a vanity number.',
          },
          {
            title: 'The site has technical handbrakes on.',
            text: "Slow pages, messy structure, crawl issues. Google can't rank what it can't read properly.",
          },
          {
            title: "Content exists. Strategy doesn't.",
            text: 'Blog posts on random topics, written when someone had time. None of it builds toward anything.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Rank for what buyers type, not what sounds impressive.',
        shiftParagraphs: [
          'The best SEO wins are rarely giant keywords. They are the specific phrases people type when they are ready to spend: "shopify developer for fashion brands" beats "web design" every time.',
          'Winning them takes three things in order: a site Google can read, pages targeted at real intent, and content that answers the question better than anyone else on the page.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We find the money keywords',
            text: 'Research into what your buyers actually type, mapped against what you can realistically win.',
          },
          {
            title: 'We fix the technical floor',
            text: 'Crawlability, speed, and structure, so the site stops fighting its own content.',
          },
          {
            title: 'We write for humans who buy',
            text: 'Pages that answer real questions and guide readers toward an enquiry, optimised without reading like it.',
          },
          {
            title: 'We build the compounding loop',
            text: 'Internal links, content clusters, and monthly iteration, because SEO rewards consistency over stunts.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life on page one',
        afterTitle: 'What actually changes',
        afterItems: [
          'You appear when buyers search for what you sell.',
          'Organic traffic arrives with intent, and enquires.',
          "Each month's rankings build on the last.",
          'You own the traffic instead of renting it from ad platforms.',
        ],
        closingTitle: 'Want to know where you actually rank?',
        closingText: "Book a free intro call. We'll run a quick visibility check on your site versus your competitors and walk you through it in plain English.",
        ctaLabel: 'Book an intro call',
      },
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
      'Search, Shopping, Display, and Performance Max, chosen for your offer and funnel, not platform defaults.',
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
      story: {
        headline: 'Clicks are easy to buy. Customers take more care.',
        lede: "Google will happily sell you traffic all day. Turning that traffic into enquiries at a cost that makes sense is the actual job. Here's how we do it.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Paying for the wrong searches.',
            text: 'Broad keywords and missing negatives mean your budget buys clicks from people who wanted something else entirely.',
          },
          {
            title: "The click works, the page doesn't.",
            text: 'Ads promise one thing, the landing page says another, and the visitor bounces with your money.',
          },
          {
            title: 'Defaults are quietly deciding things.',
            text: "Platform-recommended settings serve the platform. Left alone, they'll spend your budget their way.",
          },
          {
            title: 'Conversion tracking is a guess.',
            text: 'Without clean tracking, "what is working?" gets answered with opinions.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: "Every click should have a job and a cost you'd accept.",
        shiftParagraphs: [
          'PPC discipline is knowing what a customer is worth, what you will pay for one, and structuring everything, keywords, bids, ads, pages, around that maths.',
          'The format matters too. Search, Shopping, Performance Max, and Demand Gen do different jobs. Choosing by your funnel instead of by platform suggestion is half the battle.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We do the maths first',
            text: 'Customer value, target cost per lead, and realistic volumes, before a penny gets spent.',
          },
          {
            title: 'We build tight campaigns',
            text: 'Focused ad groups, honest match types, and negative lists that keep the budget on buyers.',
          },
          {
            title: 'We align the landing page',
            text: "Pages that continue the ad's promise, so the click you paid for actually converts.",
          },
          {
            title: 'We manage bids like money',
            text: 'Because they are. Continuous review, testing, and reallocation toward what returns.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with tuned campaigns',
        afterTitle: 'What actually changes',
        afterItems: [
          'Budget goes to searches with buying intent.',
          'Cost per lead becomes a number you know and steer.',
          'Landing pages finish what the ads start.',
          'Scaling up is a decision backed by data, not hope.',
        ],
        closingTitle: 'Get a second pair of eyes on your ads.',
        closingText: "Book a free intro call. We'll audit your account, show you the waste, and tell you honestly whether it needs us or just a settings fix you can do yourself.",
        ctaLabel: 'Book an intro call',
      },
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
            'Not every campaign belongs in the same place. Search, Shopping, Display, Performance Max, and Demand Gen each work differently. We choose the format based on your offer, audience, and sales journey, not because the platform suggests it by default.',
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
      'Blog posts, case studies, whitepapers, and newsletters planned as one system, not one-off pieces.',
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
      story: {
        headline: 'You wrote the blog posts. Nobody came.',
        lede: "Publishing isn't the hard part. Getting content in front of the right people, and turning them into customers, is. Here's how we make content earn its keep.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Content goes out. Silence comes back.',
            text: 'Articles published into the void, with no plan for who finds them or how.',
          },
          {
            title: 'Random topics, random results.',
            text: 'Posts about whatever felt relevant that week. No cluster, no funnel, no compounding.',
          },
          {
            title: "It reads like everyone else's.",
            text: 'Generic advice with your logo on it gives nobody a reason to remember you, or to come back.',
          },
          {
            title: 'Zero connection to revenue.',
            text: 'Nobody can trace a single customer to the content budget. So the budget is always one review away from being cut.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Content without distribution is a diary. Nobody reads your diary.',
        shiftParagraphs: [
          'The brands that win with content become the answer to questions their customers were already asking, and then make sure that answer travels: search, social, email, partnerships.',
          'Each piece has a role in a system. Some attract, some convince, some close. Written together, they compound. Written randomly, they evaporate.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We start with the questions',
            text: 'What your buyers ask at every stage, mapped into topics worth owning.',
          },
          {
            title: 'We plan the system',
            text: 'An editorial calendar where each piece has a job: attract, educate, or convert.',
          },
          {
            title: 'We write things worth reading',
            text: 'A real point of view, in your voice, backed by what you actually know. Not filler with keywords.',
          },
          {
            title: 'We distribute deliberately',
            text: 'SEO, social, email, and repurposing built into every piece, so it works for months instead of a day.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with a content engine',
        afterTitle: 'What actually changes',
        afterItems: [
          'Content brings a steady trickle of the right visitors.',
          'Prospects arrive half-convinced, having read you already.',
          'One article becomes five assets across channels.',
          'You can point at customers the content brought in.',
        ],
        closingTitle: "Let's find the questions you should own.",
        closingText: "Book a free intro call. We'll bring three content opportunities your competitors are missing. Take them home even if you don't take us.",
        ctaLabel: 'Book an intro call',
      },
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
    intro: 'We define how a launch or season should run: who you reach, what you say, and when it ships.',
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
    page: {
      story: {
        headline: 'A launch without a plan is just a busy week.',
        lede: "New product, new season, big push: everyone works hard, things ship, and afterwards nobody is sure what it added up to. Strategy is what turns effort into a result. Here's how we build one.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: "Everyone's rowing in slightly different directions.",
            text: "Design, paid, and content each doing sensible things that don't fit together.",
          },
          {
            title: 'Deciding as you go.',
            text: 'Message, audience, and channels being figured out mid-flight, in chat threads, at the last minute.',
          },
          {
            title: 'Last-minute pivots on repeat.',
            text: 'Without a plan to point at, every stakeholder opinion becomes a change request.',
          },
          {
            title: 'No definition of success.',
            text: 'The campaign ends. Was it good? Depends who you ask.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'One story, told everywhere, on purpose.',
        shiftParagraphs: [
          'Strong campaigns are boring behind the scenes: one clear message, one defined audience, a channel plan, a timeline, and numbers that define success before anything ships.',
          'That clarity is what frees the creative work to be bold. When everyone knows the plan, nobody has to hedge.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We define the objective',
            text: 'What this campaign must achieve, in numbers, and who exactly it needs to reach.',
          },
          {
            title: 'We craft the message',
            text: 'Positioning and a messaging framework everything else hangs off, from ads to emails.',
          },
          {
            title: 'We map channels and assets',
            text: 'Where the message runs, what needs producing, and who owns each piece.',
          },
          {
            title: 'We set the timeline and the scoreboard',
            text: 'Milestones for shipping and metrics for judging, agreed before launch, not after.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with a plan',
        afterTitle: 'What actually changes',
        afterItems: [
          'Every team works from the same one-page plan.',
          'Assets fit together because they were planned together.',
          'Stakeholder opinions get answered by the brief.',
          'When it ends, you know exactly what it achieved.',
        ],
        closingTitle: 'Planning a push? Plan it properly.',
        closingText: "Book a free intro call. Tell us what you're launching and we'll tell you what a coherent campaign around it looks like.",
        ctaLabel: 'Book an intro call',
      },
      headline: 'Go-to-market plans that tie message, channels, and timing together.',
      sublines: ['One story, told everywhere, on purpose.', ''],
      pillars: [
        {
          label: 'ONE PLAN, EVERY TEAM',
          description:
            'Positioning, channel mix, asset list, and milestones in one brief, so creative and paid teams pull in the same direction instead of guessing.',
        },
        {
          label: 'DECISIONS BEFORE DEADLINES',
          description:
            'Message, audience, and timing agreed before production starts, which means fewer last-minute pivots and less duplicated work.',
        },
        {
          label: 'SUCCESS DEFINED UP FRONT',
          description:
            'Clear metrics set before launch, so when the campaign ends you know exactly what it achieved.',
        },
      ],
      related: [
        { category: 'market', slug: 'launch-campaigns', title: 'Launch Campaigns' },
        { category: 'market', slug: 'performance-marketing' },
        { category: 'market', slug: 'content-marketing', title: 'Content Marketing' },
      ],
    },
  },
  {
    category: 'market',
    slug: 'launch-campaigns',
    title: 'Launch Campaigns',
    summary: 'Coordinated launch beats across web, social, email, and paid.',
    intro: 'We plan and produce the assets needed for a product or brand launch, teaser through sustain.',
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
    page: {
      story: {
        headline: "You spent months building it. Don't launch it in an afternoon.",
        lede: "A great product with a quiet launch is a tree falling in an empty forest. Here's how we turn launch day into a coordinated push across web, social, email, and ads.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'The launch is a single post.',
            text: 'Months of work announced once, to whoever happened to be online at 11am.',
          },
          {
            title: 'Channels fire at different times.',
            text: 'The email goes Monday, the site updates Thursday, the ads start whenever. The moment never builds.',
          },
          {
            title: 'Assets get made the night before.',
            text: 'Landing page, creatives, and copy scrambled together while the deadline burns.',
          },
          {
            title: 'After day one, silence.',
            text: 'A launch spike, then nothing. No sustain plan means the momentum dies by Friday.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'A launch is a story with a beginning, a middle, and a follow-through.',
        shiftParagraphs: [
          'Good launches build: a teaser that earns attention, a launch beat where every channel fires the same story at once, and a sustain phase that keeps the momentum working for weeks.',
          'That takes assets ready early and a beat sheet everyone follows. Less adrenaline, more results.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We write the launch story',
            text: 'One narrative, from teaser to launch to follow-up, with messaging locked before production starts.',
          },
          {
            title: 'We produce the full kit',
            text: 'Landing page copy, emails, social beats, and ad creative, built as one matched set.',
          },
          {
            title: 'We choreograph the day',
            text: 'A beat sheet for what ships where and when, plus a checklist so nothing critical goes out late.',
          },
          {
            title: 'We plan the after',
            text: 'Sustain content and retargeting, so the launch keeps selling after the confetti settles.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life on launch day',
        afterTitle: 'What actually changes',
        afterItems: [
          'Every channel tells the same story at the same time.',
          'Launch day runs off a checklist, not adrenaline.',
          'The spike becomes a curve that keeps producing.',
          'The next launch reuses the playbook.',
        ],
        closingTitle: "When's the big day?",
        closingText: "Book a free intro call. Tell us what you're launching and when, and we'll map the beats with you on the call.",
        ctaLabel: 'Book an intro call',
      },
      headline: 'Coordinated launch beats across web, social, email, and paid.',
      sublines: ['One story from teaser to sustain.', ''],
      pillars: [
        {
          label: 'A STORY IN THREE ACTS',
          description:
            'Teaser, launch, and sustain phases planned as one narrative, so attention builds instead of spiking and dying.',
        },
        {
          label: 'EVERY CHANNEL, SAME BEAT',
          description:
            'Landing pages, emails, social, and ads produced as one matched set and shipped on one schedule.',
        },
        {
          label: 'NOTHING SHIPS LATE',
          description:
            'A beat sheet and launch-day checklist so nothing critical goes out the day after go-live.',
        },
      ],
      related: [
        { category: 'market', slug: 'campaign-strategy', title: 'Campaign Strategy' },
        { category: 'market', slug: 'social-media-marketing' },
        { category: 'market', slug: 'email-marketing' },
      ],
    },
  },
  {
    category: 'market',
    slug: 'email-marketing',
    title: 'Email Marketing',
    summary: 'Email flows and campaigns that nurture leads and keep customers informed.',
    intro: 'We design and write email systems that support sales, onboarding, and retention.',
    body: [
      'Templates, sequences, and campaigns aligned with your brand, with deliverability and tracking in mind.',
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
      story: {
        headline: "The channel you own is the one you're ignoring.",
        lede: "Algorithms decide who sees your posts. Ad costs rise every year. Meanwhile your email list sits there: people who asked to hear from you, mostly unwritten-to. Here's what it could be doing.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'The list just sits there.',
            text: 'Sign-ups came in for years. Beyond an occasional newsletter, nothing goes out.',
          },
          {
            title: 'One-off blasts to everyone.',
            text: 'The same email to the newest lead and the oldest customer. Relevance suffers, unsubscribes climb.',
          },
          {
            title: 'No automation working behind the scenes.',
            text: 'No welcome series, no abandoned-cart flow, no win-back. Every sale needs a manual push.',
          },
          {
            title: 'Emails land in spam, or nowhere.',
            text: 'Deliverability problems nobody has diagnosed mean even good emails go unseen.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Email is the quiet compounder of every channel you have.',
        shiftParagraphs: [
          'Unlike social or ads, your list belongs to you. No algorithm decides reach, no auction raises prices. Done right, email is routinely the highest-return channel a business runs.',
          '"Done right" mostly means automation: the right message, triggered by the right moment, without anyone pressing send.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We fix the foundations',
            text: 'Deliverability, list hygiene, and segmentation, so emails actually arrive and land with the right people.',
          },
          {
            title: 'We build the automations',
            text: 'Welcome, nurture, abandoned-cart, post-purchase, and win-back flows that work around the clock.',
          },
          {
            title: 'We write emails people open',
            text: 'Subject lines that earn the click and copy that sounds like a person, rendering cleanly in every client.',
          },
          {
            title: 'We test and tune',
            text: 'Every send tracked, every flow improved by what the data says.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with flows running',
        afterTitle: 'What actually changes',
        afterItems: [
          'The welcome series sells while you sleep.',
          'Abandoned carts come back on their own.',
          'Segments get emails that feel written for them.',
          'Email becomes a revenue line you can forecast.',
        ],
        closingTitle: 'Your list is worth more than you think.',
        closingText: "Book a free intro call. Tell us your list size and your tools, and we'll estimate what proper email flows would add.",
        ctaLabel: 'Book an intro call',
      },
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
      'Zapier, Make, native automations, or custom scripts, chosen for reliability and who will maintain them.',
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
      story: {
        headline: 'Your team does the same twenty clicks every day.',
        lede: "Copy this, paste there, update the sheet, send the reminder. Multiply by every person, every day, and you're paying salaries for work a machine should do. Here's how automation gives you those hours back.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Manual data entry, everywhere.',
            text: 'The same information typed into three systems by someone who has better things to do.',
          },
          {
            title: 'Steps get forgotten.',
            text: 'Follow-ups missed, statuses not updated, handoffs dropped. Not because people are careless. Because people are people.',
          },
          {
            title: "Processes live in people's heads.",
            text: "Work happens the way it happens because that's how Sarah does it. When Sarah's off, it doesn't happen.",
          },
          {
            title: 'Growth means hiring for admin.',
            text: 'Every new client adds hours of repetitive work, so scaling the business means scaling the busywork.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'If it happens the same way twice, it can happen by itself.',
        shiftParagraphs: [
          'Most operational work follows rules: when this happens, do that. Rules are exactly what machines are good at. The craft is finding the right processes and automating them reliably, with alerts for when something odd happens.',
          "The payoff isn't just hours. It's consistency: automated steps never forget, never skip, and never have a bad Friday.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We map where time leaks',
            text: 'Your processes, documented honestly, with the repetitive moments identified and ranked by hours saved.',
          },
          {
            title: 'We automate the biggest wins first',
            text: 'Make, Zapier, n8n, or custom scripts, chosen for reliability and for who will maintain them.',
          },
          {
            title: 'We build in safety nets',
            text: 'Error alerts and fallbacks, so automations fail loudly instead of silently.',
          },
          {
            title: 'We document and hand over',
            text: 'Runbooks your team understands, so nothing depends on us or breaks when a process changes.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life automated',
        afterTitle: 'What actually changes',
        afterItems: [
          'Hours of weekly admin just stop existing.',
          'Follow-ups and handoffs happen every time, automatically.',
          "New clients don't mean new busywork.",
          'When an automation hiccups, you know before it matters.',
        ],
        closingTitle: "What's the most annoying task your team repeats?",
        closingText: "Book a free intro call and tell us. We'll tell you on the spot whether it's automatable and roughly what that saves you.",
        ctaLabel: 'Book an intro call',
      },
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
    intro: 'We design AI-assisted workflows for content, ops, and support, with clear human review points.',
    body: [
      'Tool selection, prompts, guardrails, and integration into how your team already works, not novelty for its own sake.',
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
      story: {
        headline: 'Everyone says "use AI". Nobody says where.',
        lede: "The pressure to do something with AI is real. So is the pile of tools that promise everything. We cut through both: find the tasks where AI genuinely saves time in your business, and build it in properly.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Tools got bought. Nothing changed.',
            text: 'Subscriptions to three AI products nobody opens after week two.',
          },
          {
            title: 'Nobody knows where AI actually fits.',
            text: 'The demos are impressive, but mapping them to your Tuesday afternoon is another matter.',
          },
          {
            title: 'Quality worries block everything.',
            text: "You can't have a chatbot inventing answers to customers. So instead, nothing happens at all.",
          },
          {
            title: "It's another tool to learn.",
            text: 'Your team is busy. Anything that adds steps to their day is dead on arrival.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'AI works when it slots into what your team already does.',
        shiftParagraphs: [
          "The wins aren't flashy. They're summaries appearing in the CRM, drafts waiting in the inbox, documents classified before anyone opens them. AI doing the tedious layer of jobs that already exist.",
          'And always with a human checkpoint where it counts. Trust is built by review, measurement, and starting narrow. Not by hype.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We find the real use cases',
            text: 'The tasks in your workflows where AI measurably saves time: summarising, drafting, classifying, extracting.',
          },
          {
            title: 'We build into your tools',
            text: 'AI working inside your CRM, inbox, and documents. No new tab to remember.',
          },
          {
            title: 'We add the guardrails',
            text: 'Review points, quality rules, and clear boundaries for what AI may and may not do alone.',
          },
          {
            title: 'We pilot, measure, then scale',
            text: 'Start with one workflow, prove the time saved, expand to the next.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with AI in the loop',
        afterTitle: 'What actually changes',
        afterItems: [
          'First drafts are waiting instead of starting from blank.',
          'The tedious layer of admin work thins out noticeably.',
          'Quality holds, because humans check what matters.',
          'You can say exactly what AI saves you per month.',
        ],
        closingTitle: 'Skip the hype. Keep the time savings.',
        closingText: "Book a free intro call. Walk us through a typical week and we'll point at the two places AI would genuinely help, and the places it wouldn't.",
        ctaLabel: 'Book an intro call',
      },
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
      'CRM configuration, stages, fields, and automations that match how you actually sell, not a generic template.',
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
      story: {
        headline: "Leads come in. Then they sit in someone's inbox.",
        lede: "Enquiries arrive by form, email, referral, and DM, and each one depends on somebody noticing. The ones nobody notices become someone else's customer. Here's the fix.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Leads fall through the cracks.',
            text: 'An enquiry arrives on a busy day, gets a mental note, and quietly dies unanswered.',
          },
          {
            title: 'Follow-up depends on memory.',
            text: 'No reminders, no sequence. Whether a lead hears back twice is down to willpower.',
          },
          {
            title: 'The CRM is a graveyard.',
            text: "Bought with good intentions, filled for two weeks, abandoned. Now it's where data goes to rot.",
          },
          {
            title: 'Pipeline reviews run on vibes.',
            text: 'How much is in play this month? Somewhere between a shrug and a spreadsheet export.',
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Nothing should depend on someone remembering.',
        shiftParagraphs: [
          "Sales systems fail when they're built around the tool's logic instead of how your team actually sells. That's why CRMs get abandoned, and why the fix isn't a fancier CRM. It's a setup that mirrors your real process.",
          'Get that right, add automation, and every lead gets captured, assigned, and followed up on schedule, without anyone keeping it all in their head.',
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We map how you actually sell',
            text: "Your real stages, from first touch to closed, not a template's idea of them.",
          },
          {
            title: 'We configure the CRM around it',
            text: 'Pipelines, fields, and views that make sense to the people using them daily.',
          },
          {
            title: 'We automate capture and follow-up',
            text: 'Every enquiry from every channel lands in the system, gets assigned, and triggers the right next step.',
          },
          {
            title: 'We give leadership the dashboard',
            text: 'Pipeline health, conversion rates, and activity, live, without asking anyone to export anything.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with a real pipeline',
        afterTitle: 'What actually changes',
        afterItems: [
          'Every enquiry gets an answer, every time.',
          'Follow-ups fire on schedule without heroics.',
          'The team actually uses the CRM, because it fits.',
          'You know your pipeline number without asking.',
        ],
        closingTitle: 'How many leads did you lose last quarter? Exactly.',
        closingText: "If that question stings, book a free intro call. We'll look at your current lead flow and show you where enquiries leak.",
        ctaLabel: 'Book an intro call',
      },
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
      'Dashboards, admin panels, and small web tools that replace spreadsheets and email chains, scoped to solve real bottlenecks.',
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
      story: {
        headline: "The software you bought doesn't fit the business you run.",
        lede: "So your team fills the gap with spreadsheets, group chats, and workarounds taped together. Internal tools are the fix: small, custom, and shaped exactly like your operation. Here's how we build them.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Workarounds on top of workarounds.',
            text: 'The "temporary" spreadsheet is three years old and mission-critical.',
          },
          {
            title: 'Information hides in five tabs.',
            text: 'Answering one customer question means checking the CRM, a sheet, an inbox, and asking two people.',
          },
          {
            title: 'Off-the-shelf means off-target.',
            text: "The SaaS you pay for handles eighty percent of the job. The missing twenty percent is where your team's evenings go.",
          },
          {
            title: 'IT dreads the hacky tools.',
            text: "Someone built something clever once. Now it's fragile, undocumented, and load-bearing.",
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Small tools, exactly shaped, beat big software that almost fits.',
        shiftParagraphs: [
          'There are parts of your operation no product was ever built for, because they are specific to how you work. That specificity is your edge. Your tools should support it, not sand it off.',
          "Internal tools don't need to be pretty. They need to be fast, reliable, and obvious to the people using them at 4:50 on a Friday.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We scope the bottleneck',
            text: 'The specific process that hurts, who touches it, and what a fix must do. Small scope, sharp aim.',
          },
          {
            title: 'We design for daily use',
            text: 'Function over flash: clear screens, fast loading, and workflows matching how your team already thinks.',
          },
          {
            title: 'We connect what you have',
            text: 'The tool pulls from and pushes to your CRM, sheets, and databases. Nothing operates on an island.',
          },
          {
            title: 'We build it to be maintained',
            text: "Proper access controls, documentation, and structure, so it's an asset, not a liability.",
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with the right tool',
        afterTitle: 'What actually changes',
        afterItems: [
          'The "temporary" spreadsheet finally gets retired.',
          'One screen answers what used to take five tabs.',
          'New team members learn the tool in an afternoon.',
          'IT stops flinching when the tool comes up.',
        ],
        closingTitle: "Describe the workaround. We'll describe the tool.",
        closingText: "Book a free intro call and walk us through the process that hurts. We'll sketch what a purpose-built fix looks like and what it costs.",
        ctaLabel: 'Book an intro call',
      },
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
    intro: 'We document how critical work gets done, step by step, with owners and checkpoints.',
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
      story: {
        headline: 'If your best person left tomorrow, what leaves with them?',
        lede: "In most businesses, the answer is: how half the place actually runs. SOPs turn that knowledge into documents your whole team can use. Here's how we write ones people actually follow.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'The process lives in one head.',
            text: 'Only Sarah knows how billing really works. Sarah is currently on a beach.',
          },
          {
            title: 'Onboarding takes months.',
            text: 'New hires learn by shadowing and asking, slowly absorbing rules nobody wrote down.',
          },
          {
            title: 'The same mistakes keep recurring.',
            text: 'Without a documented right way, everyone improvises, and improvisation has a failure rate.',
          },
          {
            title: 'Existing docs are unfindable or wrong.',
            text: "Somewhere in the drive is a doc from 2021. It's out of date now, and nobody can find it anyway.",
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: 'Knowledge in heads is a risk. Knowledge in documents is an asset.',
        shiftParagraphs: [
          'Every process only one person knows is a single point of failure, on holiday, off sick, or interviewing elsewhere. Documentation converts that risk into something the business owns.',
          "But only if people can actually use it. SOPs that work are step-by-step, screenshotted, searchable, and kept current. Manuals nobody reads don't count.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We interview the people who do the work',
            text: 'The real process, including the exceptions and unwritten rules, captured from the source.',
          },
          {
            title: 'We write for real use',
            text: 'Clear steps, screenshots, checklists, and examples. Documents someone can follow under pressure.',
          },
          {
            title: 'We organise for findability',
            text: 'A clean structure in Notion, Confluence, or your wiki, with naming that makes the right doc easy to find.',
          },
          {
            title: 'We set up ownership',
            text: 'Each SOP gets an owner and a review rhythm, so documentation stays true instead of rotting.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life documented',
        afterTitle: 'What actually changes',
        afterItems: [
          'Holidays stop being operational emergencies.',
          'New hires follow the doc and are useful in week one.',
          'Repeat mistakes drop, because the right way is written down.',
          'The business owns its know-how, not just its people.',
        ],
        closingTitle: 'Which process would hurt most to lose?',
        closingText: "Book a free intro call and tell us. We'll document that one first, and you'll feel the difference within weeks.",
        ctaLabel: 'Book an intro call',
      },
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
    intro: 'We set up how your team runs projects: tools, naming, permissions, and meeting rhythms.',
    body: [
      'From file structure to task boards and status rituals, we reduce chaos when headcount or clients increase.',
      'Practical setup, not bureaucracy for its own sake.',
    ],
    deliverables: [
      'Tool stack recommendation',
      'Folder & naming conventions',
      'Project & task templates',
      'Meeting & status rhythm',
      '90-day adoption checklist',
    ],
    page: {
      story: {
        headline: "Growth shouldn't feel like chaos with more revenue.",
        lede: "More clients, more people, more tools, and somehow less clarity. The systems that worked at five people crack at fifteen. Here's how we set up operations that scale cleanly.",
        painLabel: 'Sound familiar?',
        pains: [
          {
            title: 'Every project runs differently.',
            text: 'No shared way of working means each client gets a bespoke mess, and quality depends on who is on it.',
          },
          {
            title: 'Files and info are everywhere.',
            text: 'Finding the final version means searching three drives and asking the group chat. Twice.',
          },
          {
            title: 'Tool sprawl is eating the budget.',
            text: "A dozen subscriptions, overlapping features, nobody sure what's used. Paying for complexity you don't need.",
          },
          {
            title: 'Everything routes through the founder.',
            text: "Every decision, every approval, every question. You've become the bottleneck in your own business.",
          },
        ],
        shiftLabel: 'Why this happens',
        shiftTitle: "Structure isn't bureaucracy. It's what makes speed sustainable.",
        shiftParagraphs: [
          'The businesses that scale smoothly decided early how work happens: where files live, how projects run, what gets discussed when, and who owns what. Boring decisions, made once, that prevent a thousand small fires.',
          "The right amount of process is the minimum that creates clarity. We set up what your stage actually needs, and skip what it doesn't.",
        ],
        approachLabel: 'How we work',
        steps: [
          {
            title: 'We assess where you are',
            text: 'Your current tools, workflows, and pain points, plus where the business is heading.',
          },
          {
            title: 'We design the operating system',
            text: 'Tool stack, folder structure, naming conventions, and project templates that fit your size, not an enterprise fantasy.',
          },
          {
            title: 'We implement, not just recommend',
            text: 'We set up the tools, migrate the mess, build the templates, and train your team.',
          },
          {
            title: 'We embed the rhythm',
            text: 'Meeting cadence, status rituals, and a 90-day adoption checklist, so the new system sticks.',
          },
        ],
        deliverablesLabel: "What's included",
        afterLabel: 'Life with a backbone',
        afterTitle: 'What actually changes',
        afterItems: [
          'Every project runs the same reliable way.',
          'Anything anyone needs is findable in under a minute.',
          'The tool stack shrinks, and the bill with it.',
          'Decisions happen without waiting for the founder.',
        ],
        closingTitle: 'Feeling the growing pains?',
        closingText: "Book a free intro call. Tell us where the chaos is loudest and we'll tell you what we'd fix in the first 30 days.",
        ctaLabel: 'Book an intro call',
      },
      headline: 'Build the operational backbone your business needs to scale cleanly.',
      sublines: ['Systems, structure, and tools, set up right from the start.', ''],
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
        `You get ${offering.deliverables.slice(0, 2).join(', ').toLowerCase()}, and more, scoped to how you actually work.`,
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
      .map((link): ResolvedServiceRelated | null => {
        const resolved = getServiceOffering(link.category, link.slug);
        if (!resolved) return null;
        return {
          offering: resolved,
          title: link.title,
          summary: link.summary,
        };
      })
      .filter((row): row is ResolvedServiceRelated => row !== null)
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
