/**
 * German copy for the /de site. Hand-written (no machine translation at
 * runtime) — edit wording here. Formal "Sie" throughout.
 */
import type { SiteSettingsPayload } from '@/lib/siteSettings';
import type { ExpertiseCard } from '@/data/expertiseCards';

/**
 * Provider details for the Impressum (required by German law, § 5 DDG).
 * Lines left empty are hidden.
 *
 * NOTE on the address: this is NOT Kamaan's own or registered address. It is
 * the shop in Bochum where a friend of the owner works, used as a German
 * contact/mail address (added Nov 2026). The law expects an address where the
 * business can actually be reached and receive official post, so the friend
 * must be willing to accept mail for Kamaan there. Replace it with a real or
 * registered business address as soon as one exists.
 */
export const IMPRESSUM = {
  company: 'Kamaan Solutions',
  representative: 'Aubi Khan',
  addressLines: ['Kurt-Schumacher-Platz 13–15', '44787 Bochum', 'Deutschland'] as string[],
  /** e.g. 'Handelsregister: …' — leave empty if not registered. */
  register: '',
  /** e.g. 'USt-IdNr.: DE…' — leave empty if you have none. */
  vatId: '',
};

/** German phone + WhatsApp number (shown on the German site only). */
export const DE_PHONE_DISPLAY = '+49 163 4865489';
export const DE_PHONE_TEL = '+491634865489';
export const DE_WHATSAPP_NUMBER = '491634865489';

/**
 * German text for the CMS-managed settings. Links, email and booking calendar
 * still come from Admin → Site Settings; only the wording is replaced.
 */
export const DE_SITE_SETTINGS_TEXT: Partial<SiteSettingsPayload> = {
  contact_reply_sla: 'Wir antworten in der Regel innerhalb von 24 Stunden',
  contact_hero_title: 'Lassen Sie uns etwas aufbauen.',
  contact_hero_subcopy:
    'Erzählen Sie uns von Ihrem Projekt, Ihrem Zeitplan und Ihren Zielen. Wir melden uns innerhalb von 24 Stunden und klären, ob wir zueinander passen.',
  contact_success_message: 'Vielen Dank für Ihre Nachricht. Wir melden uns innerhalb von 24 Stunden bei Ihnen.',
  booking_page_title: 'Gespräch buchen',
  booking_page_subcopy:
    'Wählen Sie einen passenden Termin. Die Uhrzeiten werden automatisch in Ihrer Zeitzone angezeigt.',
  booking_fallback_text: 'Kalender lädt nicht?',
  footer_contact_heading: 'Interesse, aber unsicher, wo Sie anfangen sollen?',
  seo_default_description:
    'Ihr Kreativpartner für strategisches Design, Entwicklung und Marketing – ein Team, vom Briefing bis zum fertigen Ergebnis.',
  // ­ = soft hyphen: on narrow phones the long word breaks as "©reativ-/partner".
  home_hero_title: 'Der ©reativ­partner, dem Marken beim Wachsen vertrauen',
  home_hero_subcopy:
    'Strategisches Design, Entwicklung und Marketing für Marken, die schnell vorankommen wollen – ohne Abstriche bei der Qualität.',
  home_hero_cta_label: 'Kennenlerngespräch buchen',
};

export const DE = {
  nav: {
    works: 'Projekte',
    services: 'Leistungen',
    contact: 'Kontakt',
    cta: 'Projekt starten →',
    openMenu: 'Menü öffnen',
    closeMenu: 'Menü schließen',
    home: 'Kamaan Startseite',
    impressum: 'Impressum',
    privacy: 'Datenschutz',
  },
  footer: {
    call: 'Anrufen',
    whatsapp: 'WhatsApp',
    book: 'Termin buchen',
    name: 'Name*',
    email: 'E-Mail*',
    phone: 'Telefon',
    subject: 'Betreff',
    message: 'Ihre Nachricht*',
    send: 'Nachricht senden',
    sending: 'Wird gesendet…',
    error: 'Ihre Nachricht konnte nicht gesendet werden.',
  },
  cta: {
    line1: 'Interfaces, die begeistern.',
    line2: 'Systeme, denen Unternehmen vertrauen.',
    body: 'Schließen Sie sich den Gründerinnen und Gründern an, die mit Kamaan ihre Vision unübersehbar machen.',
    button: 'Projekt starten',
  },
  home: {
    seoTitle: 'Kamaan | Ihr Kreativpartner',
    weSolve: 'Wir lösen',
    seeMore: ['Mehr', 'Projekte'],
    seeMoreLabel: 'Weitere Projekte ansehen',
    ourWorks: 'Unsere Projekte',
    trustedTitle: 'Gründer vertrauen uns',
    trustedStat: '40+ Gründer',
    expertiseTitle: ['Was wir', 'liefern'],
    expertiseHero:
      'Wir halten das ganze Blatt in der Hand. Design, Entwicklung, Marketing und Management – ein Team, das jede Karte spielt, vom Briefing bis zum fertigen Ergebnis.',
    sections: ['Startbereich', 'Leistungsbereich', 'Projektbereich', 'Servicebereich', 'Kundenstimmen'],
  },
  weSolveCards: [
    {
      number: '01',
      headline: 'Kein Designteam? → Wir stellen Ihres – bei Bedarf.',
      body: 'Erfahrene Designer direkt in Ihren Abläufen, ohne Recruiting und ohne Fixkosten.',
      strikes: ['Lange Einstellungsprozesse', 'Einarbeitungsphasen', 'Uneinheitliche Ergebnisse'],
    },
    {
      number: '02',
      headline: 'Design und Entwicklung nicht abgestimmt? → Ein Team, eine Übergabe.',
      body: 'Design und Entwicklung unter einem Dach, damit zwischen beiden nichts verloren geht.',
      strikes: ['Lückenhafte Briefings', 'Falsch umgesetzte Entwürfe', 'Endlose Korrekturschleifen'],
    },
    {
      number: '03',
      headline: 'Werbebudget ohne Ergebnis? → Erst Strategie, dann Budget.',
      body: 'Wir bauen Funnel, Creatives und Targeting, bevor auch nur ein Euro ausgegeben wird.',
      strikes: ['Verschwendetes Werbebudget', 'Niedriger ROAS', 'Keine klare Zuordnung'],
    },
    {
      number: '04',
      headline: 'Marke, die untergeht? → Eine Identität, die auffällt.',
      body: 'Eigenständige Gestaltung und Tonalität, bei der Ihr Markt hinsieht und sich erinnert.',
      strikes: ['Austauschbares Logo', 'Beliebiger Stil', 'Kein Wiedererkennungswert'],
    },
  ],
  contact: {
    seoTitle: 'Kontakt · Kamaan | Projekt starten',
    name: 'Name',
    namePlaceholder: 'Ihr Name',
    email: 'E-Mail',
    emailPlaceholder: 'sie@unternehmen.de',
    company: 'Unternehmen / Projekt',
    optional: 'Optional',
    need: 'Was brauchen Sie?',
    select: 'Bitte auswählen',
    design: 'Design',
    development: 'Entwicklung',
    marketing: 'Marketing',
    management: 'Management',
    message: 'Erzählen Sie uns von Ihrem Projekt',
    messagePlaceholder: 'Ziele, Zeitplan, Budget – alles, was uns hilft zu verstehen, wie wir unterstützen können.',
    send: 'Nachricht senden →',
    sending: 'Wird gesendet…',
    preferTalk: 'Lieber persönlich?',
    phone: 'Telefon & WhatsApp',
    privacy: 'Datenschutz',
  },
  booking: {
    seoTitle: 'Gespräch buchen · Kamaan',
    calendarTitle: 'Buchungskalender',
    openInTab: 'Buchungsseite in neuem Tab öffnen',
  },
  englishOnly: {
    text: 'Diese Seite ist derzeit nur auf Englisch verfügbar.',
    back: 'Zurück zu den Leistungen',
  },
  whatsapp: {
    dialog: 'Chat mit Aubi Khan auf WhatsApp',
    status: 'Online',
    close: 'Schließen',
    bubble: 'Sie hängen fest oder wissen nicht, wo Sie anfangen sollen? Schreiben Sie es einfach hier.',
    placeholder: 'Ihre Nachricht…',
    send: 'Auf WhatsApp schreiben',
    open: 'WhatsApp-Chat öffnen',
    closeChat: 'WhatsApp-Chat schließen',
    defaultMessage: 'Hallo Aubi, ich habe eine Frage.',
  },
  switcher: {
    label: 'Sprache wählen',
  },
} as const;

/**
 * German captions for the home page project cards ("Unsere Projekte").
 * The cards come from Admin in English; on /de the text below is used instead,
 * matched by client name (case-insensitive). A card with no entry here keeps
 * its English text from Admin, so new cards never show up empty.
 */
export const DE_WORKS_CARDS: Record<string, { body: string; tags: string[] }> = {
  shaal: {
    body: 'Premium-Modemarke aus Großbritannien mit Wurzeln im Swat-Tal.',
    tags: ['Großbritannien'],
  },
  'maraya rituals': {
    body: 'Marokkanische Beauty-Marke mit Hammam-Ritualen aus dem Atlasgebirge.',
    tags: ['Marokko'],
  },
  'interior moderna': {
    body: 'Luxus-Designstudio aus New York für skulpturale Sammlerstücke.',
    tags: ['USA'],
  },
  'helvetic padel series': {
    body: 'Die größte Padel-Liga der Schweiz.',
    tags: ['Schweiz'],
  },
  ebbnflow: {
    body: 'Performance-Angelausrüstung mit eigener Produktlinie.',
    tags: ['USA'],
  },
};

/** Country names for Admin tags on cards that have no German entry above. */
export const DE_TAG_NAMES: Record<string, string> = {
  'united kingdom': 'Großbritannien',
  uk: 'Großbritannien',
  morocco: 'Marokko',
  switzerland: 'Schweiz',
  germany: 'Deutschland',
  'united arab emirates': 'VAE',
  uae: 'VAE',
};

/** Tags never shown on the German site. */
export const DE_HIDDEN_TAGS = ['pakistan'];

export const DE_EXPERTISE_CARDS: readonly ExpertiseCard[] = [
  {
    id: 'design',
    title: 'Design',
    suit: 'diamonds',
    kicker:
      'Design ist sichtbar gemachte Entscheidung, keine Dekoration. Jede Farbe, jede Schrift und jedes Pixel bestimmt, wie eine Marke wahrgenommen wird. Wir gestalten Branding, UI/UX, 3D-/KI-Bildwelten und Produktfotografie, die sofort Vertrauen schaffen.',
    items: ['Markenidentität', 'UI/UX-Design', 'Werbemittel', 'Pitch Decks', 'Designsysteme'],
  },
  {
    id: 'development',
    title: 'Entwicklung',
    suit: 'spades',
    kicker:
      'Code ist der Teil, den niemand sieht – und der alles zusammenhält. Wir bauen auf Dauer, nicht nur auf Optik. Full-Stack-Projekte mit React und Node.js, anspruchsvolle Shopify-Systeme, SaaS-Produkte und Dashboards, die mitwachsen.',
    items: ['Landingpages', 'Frontend-Entwicklung', 'Shopify & WordPress', 'Integrationen', 'Responsive-Tests'],
  },
  {
    id: 'marketing',
    title: 'Marketing',
    suit: 'hearts',
    kicker:
      'Sichtbarkeit ohne Strategie ist nur Lärm. Aufmerksamkeit wird verdient, nicht gejagt. Meta Ads, Social-Media-Betreuung und Content, ausgerichtet auf CTR, CPC, CPA und ROAS – damit aus Reichweite Ergebnisse werden.',
    items: ['Kampagnenstrategie', 'Paid Media', 'Funnels & Landing-Flows', 'Content-Produktion', 'Analyse & Reporting'],
  },
  {
    id: 'management',
    title: 'Management',
    suit: 'clubs',
    kicker:
      'Was niemand sieht, macht meist alles andere erst möglich. Wir übernehmen die Arbeit im Hintergrund, die eine Marke täglich in Bewegung hält: laufende Social-Media-Betreuung, Website-Betreuung und direkte Assistenz – mit derselben Verlässlichkeit wie alles Sichtbare.',
    items: ['Projektplanung', 'Kundenkommunikation', 'Korrekturschleifen', 'Interne Qualitätssicherung', 'Finale Übergabe'],
  },
];
