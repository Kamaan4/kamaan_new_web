CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- @end

INSERT INTO site_settings (id, payload)
VALUES (
  1,
  '{
    "contact_email": "Hello@kamaansolutions.com",
    "contact_reply_sla": "We typically reply within 24 hours",
    "contact_hero_title": "Let''s build something.",
    "contact_hero_subcopy": "Tell us about your project, timeline, and goals. We''ll reply within 24 hours to see if we''re a fit.",
    "contact_success_message": "Thanks for reaching out. We''ll get back to you within 24 hours.",
    "booking_url": "https://calendar.app.google/iiEgTzZgiza6uzX38",
    "booking_embed_url": "https://calendar.google.com/calendar/appointments/schedules/AcZssZ21LE-1-kdBUvmPY1SblyoeIcvGGmsPnMEdgmriNgIMks6_3oQHEwpHy_qrjmZAf_tHDQpbCoo_?gv=true",
    "booking_page_title": "Book a call",
    "booking_page_subcopy": "Pick a time that works for you. Times are shown in your own timezone automatically.",
    "booking_fallback_text": "Calendar not loading? Open the booking page in a new tab",
    "social_upwork_url": "https://upwork.com/freelancers/aubi",
    "social_instagram_url": "https://www.instagram.com/kamaansolutions/",
    "social_linkedin_url": "https://www.linkedin.com/company/110789207",
    "footer_contact_heading": "Interested but don''t know where to start?",
    "seo_site_title_suffix": "· Kamaan",
    "seo_default_description": "The design partner for top-tier companies, with strategy-led design, development, and marketing.",
    "seo_og_image_url": "",
    "home_hero_title": "The ©reative partner brands trust to scale",
    "home_hero_subcopy": "Strategy-led design, development, and marketing for brands that want to move fast without sacrificing craft.",
    "home_hero_cta_label": "Book an intro call",
    "home_hero_cta_url": "https://calendar.app.google/iiEgTzZgiza6uzX38"
  }'::jsonb
)
ON CONFLICT (id) DO NOTHING;
