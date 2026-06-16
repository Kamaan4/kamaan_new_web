# Kamaan Solutions — System Sitemap & Direction

> **Where this is heading:** a single agency operating system with three layers —
> a **public marketing site**, an **internal ops platform** (CRM + billing + EMS + tasks + chat),
> and a new **Claude control layer** (a unified MCP server) that lets you run the whole
> business — and your whole team — from a Claude chat.
>
> _Last mapped: 2026-06-10._

---

## 1. The three layers at a glance

```mermaid
graph TD
    subgraph YOU["🧠 You, in Claude chat"]
        CHAT["Natural-language commands<br/>'assign this task to Sara', 'invoice client X',<br/>'who's on shift today', 'how did Meta ads do this week'"]
    end

    subgraph CONTROL["⚙️ Claude Control Layer (NEW — unified MCP)"]
        MCP["kamaan-mcp server<br/>scoped 'Claude' service account<br/>auto low-risk · confirm high-risk"]
    end

    subgraph OPS["🏢 Ops Platform (billing_system)"]
        OPSAPI["Billing API (Express + Prisma + Postgres)"]
        OPSUI["Ops Web UI (React + MUI, served at /billing)"]
        AGENT["Employee Agent (C# / WPF desktop)"]
    end

    subgraph PUBLIC["🌐 Public Marketing Site"]
        SITE["React SPA (kamaan_web/frontend/)"]
        KAPI["Kamaan Content API (kamaan_web/server/)"]
    end

    subgraph EXT["🔌 External Integrations (planned)"]
        META["Meta Marketing API"]
        GA4["Google Analytics 4"]
        GSC["Google Search Console"]
        GADS["Google Ads"]
    end

    CHAT --> MCP
    MCP -->|REST as service account| OPSAPI
    MCP -.->|direct Prisma reads<br/>analytics only| OPSAPI
    MCP --> KAPI
    MCP --> META & GA4 & GSC & GADS
    OPSAPI --- OPSUI
    AGENT -->|shifts, screenshots, activity| OPSAPI
    KAPI --- SITE
    OPSAPI --- DB[("PostgreSQL<br/>shared DB")]
    KAPI --- DB
```

Production today is stitched together by **`gateway.cjs`**: it serves the built SPA, proxies
`/api` → Kamaan Content API, and `/billing` + `/billing/api` → Billing API. Both APIs share one Postgres DB.

---

## 2. Public marketing site (`kamaan_web/frontend/` + `kamaan_web/server/`)

The customer-facing storefront. React SPA backed by the Kamaan Content API
(endpoints keep a legacy `.php` suffix from the original site migration).

```mermaid
graph LR
    HOME["/ Home"]
    HOME --> WORKS["/works"]
    HOME --> SERVICES["/services"]
    SERVICES --> SOFFER["/services/:category/:slug<br/>(design · develop · market · manage)"]
    HOME --> BLOG["/blog"]
    BLOG --> POST["/blog/post/:slug"]
    HOME --> CASE["/case-study/:slug"]
    HOME --> CONTACT["/contact"]
    HOME --> BOOKING["/booking"]
    HOME --> TEAM["/team"]
    TEAM --> FOUNDER["/team/founder"]
    HOME --> ADMIN["/admin/* (content CMS)"]
```

**Service taxonomy (4 categories):**

| Design | Develop | Market | Manage |
|---|---|---|---|
| Brand identity | Website development | SEO content | Workflow automation |
| UI/UX design | Shopify development | Performance marketing | CRM & lead systems |
| Pitch deck design | Web app development | Email marketing | _(more)_ |
| Social media design | Mobile app development | Social media marketing | |
| Design systems | API integrations | | |

**Content API (`kamaan_web/server/`, Postgres via raw `pg`):**
`/api/blog-posts.php` · `/api/works-projects.php` · `/api/case-study.php` · `/api/case-study-admin.php`
· `/api/footer-theme.php` · `/api/agency-hero.php` · `/api/team-intro.php` · `/api/trusted-founders.php`
· `/api/confessions.php` (reviews) · `/api/admin-auth.php` (bcrypt + sessions)

---

## 3. Ops platform (`billing_system/`) — the part you'll run your team through

Express + **Prisma** + Postgres API, a React/MUI web UI (served at `/billing`), and a
companion **C# desktop Employee Agent**. Auth is **JWT Bearer**, with the user's
`companyId`/`role` re-loaded from the DB on every request and a **granular permission catalog**.

```mermaid
graph TD
    OPS["Ops Platform"]
    OPS --> BILL["💰 Billing"]
    OPS --> CRMD["🤝 CRM"]
    OPS --> EMS["👥 EMS — Employee Mgmt"]
    OPS --> TASKS["✅ Tasks & Collaboration"]
    OPS --> ADMINMOD["🔐 Admin & Settings"]

    BILL --> B1["Clients · Invoices · Quotes<br/>Products · Billable items<br/>Bank accounts · Billing plans · Dashboard"]
    CRMD --> C1["Pipeline · Contacts · Overview"]
    EMS --> E1["Shifts · Calendar · Attendance<br/>Hiring · Supervise · Overview<br/>Employee Agent (screenshots/activity)"]
    TASKS --> T1["Kanban boards · Task assignments<br/>Direct chat · Group chat<br/>Notifications · Home spaces"]
    ADMINMOD --> A1["Teams · Users · Roles & Permissions<br/>Company settings"]
```

**API surface (route count per domain — the raw material the MCP will wrap):**

| Domain | Router | ~Endpoints | Permission keys |
|---|---|---|---|
| Clients | `clients.ts` | 10 | `clients.view/create/edit/delete/billable_items` |
| Invoices | `invoices.ts` | 9 | `invoices.view/manage` |
| Quotes | `quotes.ts` | 4 | `quotes.view/manage` |
| Products | `products.ts` | 4 | `products.view/manage` |
| Bank accounts | `bank-accounts.ts` | — | `bank_accounts.view/manage` |
| CRM contacts | `crm-contacts.ts` | 4 | `crm.view/manage` |
| EMS | `ems.ts` | 20 | `ems.view/supervise/manage` |
| Employee Agent | `employee-agent.ts` | 9 | `ems.supervise` |
| Tasks / Kanban | (boards) | — | `tasks.view/kanban` |
| Group chat | `group-chat.ts` | 4 | `tasks.chat` |
| Direct messages | `direct-messages.ts` | 4 | `tasks.chat` |
| Notifications | `workspace-notifications.ts` | 5 | — |
| Teams | `teams.ts` | 5 | `admin.users` |
| Users | `users.ts` | 4 | `admin.users` |
| Home spaces | `home-spaces.ts` | 3 | — |
| Dashboard | `dashboard.ts` | 1 | — |

**Employee Agent (`EmployeeAgent/`, C# WPF):** desktop app on staff machines — screenshot
capture, foreground/process polling, input hooks, shift scheduling, outbox sync. Feeds EMS
supervision data back to the API. This is your "what is the team actually doing" telemetry source.

---

## 4. Claude control layer — the new unified MCP (`kamaan-mcp`, to build)

This is the heart of your goal. **One new MCP server** that exposes the whole platform to
Claude chat as a coherent toolset.

### Identity: scoped service account ✅ _(your choice)_
- Create a dedicated **`Claude` user** in the ops platform with a **custom role** (the
  `company-custom-roles` system already supports this).
- Grant exactly the permission keys you want it to wield (e.g. `tasks.*`, `crm.view`,
  `invoices.view` but maybe not `invoices.manage` initially).
- It authenticates with a **long-lived JWT** issued to that account. Every action is
  attributable to "Claude" in your audit trail, and you can tighten/revoke it independently.

### Data path: **hybrid, REST-first** ✅ _(my recommendation)_
- **Default: call the existing Express/Prisma REST endpoints.** They already enforce JWT auth,
  the permission catalog, validation, and business logic (invoice math, status transitions,
  notifications). Bypassing them with direct DB writes would re-implement — and eventually
  drift from — all of that.
- **Exception: direct Prisma _reads_** only for heavy analytics/aggregation that no endpoint
  exposes yet (e.g. "revenue by client by month"). Read-only, never writes.
- Net: the MCP is a thin, well-described wrapper over your own API as the Claude service account.

### Action safety: auto low-risk, confirm high-risk ✅ _(your choice)_

```mermaid
graph LR
    A["Claude tool call"] --> B{Risk tier?}
    B -->|"Read / low-risk write<br/>(view, draft, assign task, comment)"| C["✅ Execute immediately"]
    B -->|"Outward / irreversible<br/>(send to staff, finalize invoice, hire/fire, delete)"| D["⚠️ Confirm with you first"]
```

Encode the tier per tool in the MCP so the boundary is structural, not a matter of Claude
remembering. Outward/irreversible candidates to gate: `send message`, `finalize/send invoice`,
`delete client`, `hiring decisions`, `mass notifications`.

### Tool domains (v1 maps 1:1 to the ops modules above)

```mermaid
graph TD
    MCP["kamaan-mcp"]
    MCP --> M_TASK["tasks_*<br/>list/create/assign/move/comment"]
    MCP --> M_EMS["ems_*<br/>shifts, attendance, hiring, who's-on-now"]
    MCP --> M_CHAT["chat_*<br/>read threads · post (gated)"]
    MCP --> M_CRM["crm_*<br/>pipeline, contacts"]
    MCP --> M_BILL["billing_*<br/>clients, invoices, quotes, products"]
    MCP --> M_INSIGHT["insight_*<br/>dashboard + analytics reads"]
    MCP -.future.-> M_META["meta_ads_*"]
    MCP -.future.-> M_GA4["ga4_*"]
    MCP -.future.-> M_GSC["search_console_*"]
    MCP -.future.-> M_GADS["google_ads_*"]
```

> Note: a `billing-system` MCP is **already connected** to this chat, but it only covers
> clients/invoices/products/billable-items/bank-accounts/dashboard. The plan is to **supersede
> it** with `kamaan-mcp`, which adds tasks, EMS, chat, CRM, and the marketing integrations under
> one roof and one identity.

---

## 5. Future integrations (reserved in the map)

All four are **read/analytics-first** marketing intelligence — they answer "how are we doing"
before they ever change anything. Suggested build order:

| Priority | Integration | First value | Auth |
|---|---|---|---|
| 1 | **Meta Marketing API** | Ad spend, ROAS, campaign performance for clients | App + system user token |
| 2 | **Google Analytics 4** | Site traffic, conversions, audience | OAuth / service account |
| 3 | **Google Search Console** | SEO: rankings, impressions, clicks, indexing | OAuth / service account |
| 4 | **Google Ads** | Paid search performance (and later management) | OAuth + developer token |

These plug into the MCP as additional tool domains (`meta_ads_*`, `ga4_*`, etc.), so from your
chat "how did we do this month" can span internal revenue **and** external marketing in one ask.

---

## 6. What exists vs. what's next

| | Status |
|---|---|
| Public marketing site + content API | ✅ Built |
| Ops platform API (billing, CRM, EMS, tasks, chat) | ✅ Built |
| Ops web UI + Employee Agent desktop | ✅ Built |
| JWT auth + granular permission catalog | ✅ Built |
| `billing-system` MCP (billing-only) | ✅ Connected, partial |
| **`kamaan-mcp` unified server (52 tools)** | ✅ Built — `kamaan-mcp/` |
| **Risk-tiered action gating (confirm-gate)** | ✅ Built into the MCP |
| **`Claude` scoped service account** | ⬜ You create it in the ops platform (see `kamaan-mcp/README.md`) |
| **Tasks/Kanban backend** (prereq for chat task mgmt) | ⬜ To build — currently localStorage-only |
| Meta / GA4 / GSC / Google Ads tool domains | ⬜ Planned |

---

### Suggested next step
Stand up `kamaan-mcp` v1 against the **already-built** ops API: create the `Claude` service
account + custom role, wire **read + low-risk write** tools for `tasks`, `ems`, and `crm`
first (the core of "manage my team"), with chat/billing writes gated. That gives you working
team control from chat fast, then marketing integrations layer on without rework.
