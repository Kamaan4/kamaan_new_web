# Kamaan Agency OS — Master Plan

> The single plan for running the whole agency from one place.
> Written in plain language. Supersedes the "what's next" sections of older docs
> (`SITEMAP.md`, `LEADGEN-ROADMAP.md`) — those describe the vision; this describes
> the current reality and the order of work.
>
> _Audited & written: 2026-07-14. Visual version: the "Kamaan Agency OS — Master Plan" artifact in Claude._

---

## 1. What's standing today (audit snapshot)

Five layers, all deployed as **one Render service** on **one Supabase database**:

| Layer | Status | Notes |
|---|---|---|
| **Public website** (kamaansolutions.com) | ✅ Live | Home, 25 story-scroll service pages, works/case studies, blog, team, white-label, booking, contact. GA4 + GTM + Clarity + Meta Pixel installed. Content CMS + Leads list at `/admin`. |
| **Ops platform** (`/kamaan_ops`) | ✅ Live | Billing (quotes→invoices, partial payments — redesigned July 2026), CRM (pipeline/contacts/deals), **Projects & Tasks keystone — built** (projects, task workflow, time tracking, allocation inbox), EMS (shifts/hiring/supervision + desktop Employee Agent), chat, roles & permissions. |
| **Client portal** | ✅ Built, unused | Login → overview, my project, quotes (approve), invoices. No real client on it yet. |
| **Marketing hub** (in ops) | 🟡 Partial | SEO tab reads Search Console through the Client services Google sign-in (Kamaan Solutions GSC link). Meta / Google Ads tabs exist as screens; Ads needs the manager-account sign-in. |
| **Claude control layer** (`kamaan-mcp`) | ✅ Built | Tools for billing, clients, CRM, marketing, messaging, people. Risky actions confirm first. |

### The headline gap

**The funnel is split in two.** Website enquiries and checklist downloads save into the
website's own `site_leads` table (and email you) — but they **never reach the CRM pipeline**
in ops. Top pain (leads) and best tool (CRM) aren't connected. Phase 1 fixes this.

---

## 2. Structural integrity — cracks to seal

| Crack | Why it matters | Fix |
|---|---|---|
| Two lead stores (`site_leads` vs CRM) | Two lists = missed follow-ups | Phase 1: CRM becomes the single home for every lead |
| Only the founder uses the system | Untested = unproven | Phase 2: onboard a real employee + a real client |
| Stale planning docs | Decisions made on wrong info | This doc supersedes; refresh others as things ship |
| Admin door hardening incomplete | "Three doors" security plan partly enforced | Ongoing track: audit admin routes as portal usage grows |
| Backups never test-restored | One DB holds the whole business | Ongoing track: verify Supabase backup schedule + one test restore |

---

## 3. Sitemaps — the four surfaces

### Public website (kamaansolutions.com)
- Home
  - Services → 4 areas (Design · Develop · Market · Manage) → 25 service pages
  - Works → case studies
  - Blog → posts
  - Team → Founder
  - White-label (footer link)
  - Booking (Google Appointments) → **[Phase 1] creates a CRM lead**
  - Contact → **[Phase 1] creates a CRM lead**
  - Checklist download (lead magnet) → **[Phase 1] creates a CRM lead**
  - `/admin` — content CMS, site settings, leads list

### Ops platform (`/kamaan_ops`) — the founder's cockpit
- Dashboard — company KPIs
- Money — Clients · Quotes · Invoices · Billable items · Products · Billing plans · Bank accounts
- Sales (CRM) — Pipeline · Contacts · Deals · Overview → **[Phase 1] website leads land here**
- Work — Projects (Client → Project → Task) · Kanban · List · Your Work · Allocation inbox · Time tracking
- Team (EMS) — Shifts · Calendar · Attendance · Hiring · Supervise (Employee Agent telemetry)
- Marketing — Overview · SEO (Search Console via Client services sign-in) · Meta **[Phase 3: live data]** · Google Ads **[Phase 3: live data]**
- Chat — group + direct messages
- Admin — users, teams, roles & permissions, company settings

### Client portal
- Login → Overview · My project (status + client-visible tasks) · Quotes (view & approve) · Invoices (view)
- **[Phase 4] Monthly report — "here's what we did & what it achieved"**

### Claude control layer (`kamaan-mcp`)
- billing_* — clients, quotes, invoices, dashboard
- crm_* — pipeline, contacts, deals → **[Phase 1] "show me this week's leads"**
- people_* / messaging_* — team, chat
- marketing_* — SEO today → **[Phase 3] ads & analytics**
- Safety: outward/irreversible actions (send, finalize, delete) confirm with you first.

---

## 4. The plan — four phases + one ongoing track

Sequenced by the two pains: **not enough leads** and **running the team & work**.

### Phase 1 — Close the lead loop _(🟢 core shipped 2026-07-14)_
Every hand-raise (contact form, checklist download, partner enquiry) creates a lead **in the CRM
pipeline**, tagged with its source. The sender gets an instant auto-reply with the booking link.

**Built:**
- ✅ Pipe website leads → CRM: new ops endpoint `POST /api/crm/intake` (`kamaan_ops/server/src/crm-intake.ts`)
  creates a standalone **Contact** + a **Deal** card on `Sales::Kanban Board` at stage **Lead**,
  tagged with the source (e.g. "Website contact form"). Deduped by email; repeat enquiries refresh
  the same card and append to the contact's notes.
- ✅ Website forwards every form + the checklist magnet to it, best-effort
  (`kamaan_web/server/src/crmIntake.ts`; wired into `routesForms.ts` + `routesLeads.ts`). The lead
  is always emailed/saved first, so a slow ops API can never break the public form.
- ✅ Auto-reply email to the lead with the book-a-call link (`sendLeadAutoReply` in `sendSiteFormEmail.ts`).
- ✅ Claude visibility: new MCP pipeline tools (`kamaan_list_deals`, `create/update/delete_deal`) so
  "show me this week's leads" works once the Claude service account is created.

**Config:** works with zero setup in production (in-service loopback). Optional `LEAD_INTAKE_SECRET`
to lock the intake endpoint; optional `BOOKING_URL` to override the auto-reply link. See
`kamaan_web/render.env.example`.

- ✅ Stale-lead nudge: `GET /api/deals/stale?days=3` returns open deals not touched in N days
  (oldest first, with `daysSinceTouched`); MCP tool `kamaan_list_stale_deals` powers "which leads
  have gone cold?" in chat.

**Still to do (Phase 1 follow-up):**
- ⬜ Booking → CRM: the "Book a call" flow is a Google Appointments link with no server webhook, so
  self-booked calls don't yet create a lead. Needs a Google Calendar webhook or poll.

**Payoff:** stop losing enquiries; every lead is one chat message away.

### Phase 2 — Run real work through it _(adoption, not code · runbook ready)_
Not a code phase — see the step-by-step runbook in [ACTIVATION-GUIDE.md](ACTIVATION-GUIDE.md).
- 1 real client → Project → tasks → invoice, end to end
- 1 employee living in Your Work + shifts daily
- 1 client logging into the portal to approve a quote
- Friction found = the true backlog

**Payoff:** proof the machine runs the agency, not just describes it.

### Phase 3 — Live marketing intelligence _(⏸ blocked on your credentials)_
The Meta Ads & Google Ads tabs are built as "not connected yet" shells; they go live when API
access is added. SEO already uses the Client services Google sign-in. **Claude can't create these
credentials** — they live in your Meta/Google accounts. Exact checklist + build order in
[ACTIVATION-GUIDE.md](ACTIVATION-GUIDE.md).
- GA4 reporting (Client services Analytics link)
- Meta Ads + Google Ads live spend & results into their tabs
- Lead-source join (foundation shipped in Phase 1: every lead carries source + UTM)
- Claude: "how did Meta do this week vs what those leads are worth?"

**Payoff:** marketing spend and lead value on one screen.

### Phase 4 — Client-facing reports _(🟢 report engine shipped 2026-07-14)_
**Built:** `GET /api/clients/:id/report?month=YYYY-MM` (`kamaan_ops/server/src/client-report.ts`)
aggregates a client's month from existing data — projects & progress, tasks completed,
deliverables shipped, hours (total + billable), client messages, and invoicing. MCP tool
`kamaan_get_client_report` lets you generate a "here's what we did" report from chat today.
`marketing` is null until Phase 3 connections are live, then merges in automatically.

**Still to do:** surface it as a portal page + downloadable PDF (the ops `pdfChromium` helper can
render it). Deferred because it can't be browser-verified until there's real client data (Phase 2).

**Payoff:** retention — clients who see their value monthly stay and refer.

### Ongoing — keep the foundations honest
- Security: harden the admin door as real users arrive
- Backups: verify + one test restore
- Docs: keep this plan and the sitemap current as things ship

---

**One-sentence version:** connect the website to the CRM first, prove the system with real
people, then make it smart, then client-visible. Everything else waits its turn.
