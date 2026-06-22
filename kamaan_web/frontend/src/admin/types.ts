export type AdminAuthState =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'authenticated'; username: string };

export type WorksProject = {
  id: number | string;
  slug: string;
  title: string;
  industry?: string;
  categories?: string;
  summary?: string;
  main_media_type?: string;
  main_media_url?: string;
  sort_order?: number;
  is_published?: number | boolean;
  blocks?: WorksBlock[];
};

export type WorksBlock = {
  id: number | string;
  media_type?: string;
  layout_type?: string;
  caption?: string;
  sort_order?: number;
  media_url?: string;
};

export type CaseStudyAdmin = {
  slug: string;
  title?: string;
  year?: number;
  industry?: string;
  hero_color?: string;
  hero_initials?: string;
  tagline?: string;
  hero_intro?: string;
  promo_badge?: string;
  promo_kicker?: string;
  promo_headline?: string;
  promo_video_poster_url?: string;
  launch_project_url?: string;
  launch_project_label?: string;
  book_call_url?: string;
  client_name?: string;
  client_country_code?: string;
  location_label?: string;
  timezone?: string;
  case_study_video_title?: string;
  case_study_video_title_color?: string;
  promo_overlay_label?: string;
  promo_video_url?: string;
  post_video_heading?: string;
  post_video_description?: string;
  is_published?: number | boolean;
};

export type BlogArticle = {
  id: number | string;
  slug: string;
  title?: string;
  meta_title?: string;
  meta_keywords?: string;
  meta_excerpt?: string;
  author?: string;
  published_at?: string;
  content_html?: string;
  image_url?: string;
  categories?: string;
  is_featured?: number;
  is_published?: number;
  sort_order?: number;
};

export type ConfessionReview = {
  id: string;
  text: string;
  cite: string;
  variant: 'cream' | 'red';
};

export type FooterTheme = {
  gradient_start?: string;
  gradient_end?: string;
  glow_color?: string;
  surface_color?: string;
  text_color?: string;
};

export type { SiteSettingsPayload } from '@/lib/siteSettings';

export type TrustedFoundersData = {
  settings?: { main_title?: string; stat_line?: string };
  videos?: { slot: number; video_url?: string; label?: string; poster_url?: string }[];
  main_title?: string;
  stat_line?: string;
};

export type TeamIntroSettings = {
  eyebrow?: string;
  headline_line_1?: string;
  headline_line_2?: string;
  cta_label?: string;
  cta_href?: string;
};

export type TeamMember = {
  id: number | string;
  member_name?: string;
  member_role?: string;
  profile_url?: string;
  alt_text?: string;
  sort_order?: number;
  is_active?: number;
  image_url?: string;
};

export type TeamIntroPayload = {
  settings?: TeamIntroSettings;
  members?: TeamMember[];
};

export type TeamPagePayload = {
  members?: TeamMember[];
};

export const BLOG_CATEGORIES = [
  { key: 'design', label: 'Design' },
  { key: 'development', label: 'Development' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'management', label: 'Management' },
  { key: 'events', label: 'Events' },
  { key: 'news', label: 'News' },
] as const;

export type ServiceOfferingAdmin = {
  id?: number | string;
  category: string;
  slug: string;
  title: string;
  summary: string;
  intro: string;
  body: string[];
  deliverables: string[];
  page?: Record<string, unknown>;
  sort_order?: number;
  is_published?: number;
};

export const ADMIN_TABS = [
  { id: 'works', label: 'Case studies', path: '/admin/works' },
  { id: 'blog', label: 'Blog posts', path: '/admin/blog' },
  { id: 'settings', label: 'Site settings', path: '/admin/settings' },
  { id: 'services', label: 'Services', path: '/admin/services' },
  { id: 'services-gallery', label: 'Services gallery', path: '/admin/services-gallery' },
  { id: 'confessions', label: 'Client confessions', path: '/admin/confessions' },
  { id: 'founders', label: 'Trust by founders', path: '/admin/founders' },
  { id: 'our-works-gallery', label: 'Our works gallery', path: '/admin/our-works-gallery' },
  { id: 'team-intro', label: 'Team intro', path: '/admin/team-intro' },
  { id: 'team-page', label: 'Team page', path: '/admin/team-page' },
] as const;
