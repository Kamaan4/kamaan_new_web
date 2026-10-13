# Client Hub — Mega Plan

> An all-in-one agency dashboard built around clients. Add a client once, and everything
> about them — money, work, live marketing data, files, logins — lives in one workspace.
> Written in plain language.
>
> _Drafted 2026-10-12, revised same day after decisions. Status: **agreed** — one point to confirm in section 9._
> _Companion to [MASTER-PLAN.md](MASTER-PLAN.md). Replaces its "Phase 3 — Live marketing
> intelligence", which only covered Kamaan's own accounts._

---

## 0. Build status and what to connect _(2026-10-13)_

**All six phases are written.** Phase 1 is live. Phases 2–6 compile and build, but apart
from the website health check **none of it has been run against real accounts** — that
needs the connections below. Expect fixes once real data flows.

| Area | Status |
|---|---|
| Toggle, All clients board, client workspace, Connections, Key info | Live |
| Website health (uptime, certificate, domain expiry) | Written; checked against kamaansolutions.com |
| Files, Brand kit logos, report PDF to Drive | Written; needs Google sign-in |
| SEO, Analytics | Written; needs Google sign-in |
| Google Ads per client | Written; uses the existing manager-account connection |
| Meta Ads, Facebook page, Instagram | Written; needs the Meta token |
| Vault, Brand kit colours/fonts, Activity, Reports page | Written; no connection needed |
| All clients health, alerts, nightly refresh | Written |
| Claude tools (read + ad changes) | Written; ad changes are **off** until switched on in Settings |

### Connect it — in this order

1. **Google Cloud project** (the one used for Google Ads): enable *Google Drive API*,
   *Google Search Console API* and *Google Analytics Data API*. Check the OAuth consent
   screen is **Internal**; "External / Testing" drops the sign-in every 7 days.
2. **Client services → Settings → Sign in with Google.** Approve every permission.
3. **Meta Business Manager:** create a system user, give it the client ad accounts and
   pages, generate a token with `ads_read` and `pages_read_engagement` (add
   `ads_management` to let Claude change ads). Paste it in **Settings → Meta**.
4. **Per client → Connections:** record their Search Console property, Analytics property
   ID, Google Ads customer ID, Meta ad account ID, page and Instagram IDs. Then press
   **Refresh now** on the Overview.
5. **Per client → Files → Set up Drive folder.**
6. **Optional, free:** a Google PageSpeed API key in the server setting `PAGESPEED_API_KEY`
   turns on the mobile speed score (without it the score shows "Not available").
7. **Last, after the read side is verified:** switch on **Settings → Changes through Claude**.

### Things to know

- **Do not change `JWT_SECRET` on Render.** Vault passwords and the saved Google/Meta
  credentials are encrypted with a key derived from it (or from `SECRETS_ENCRYPTION_KEY` if
  set). Changing it makes them unreadable.
- **Google Drive permission is broad.** To show files dropped straight into Drive, the
  sign-in asks for full Drive access. The dashboard only reads and writes inside each
  client's own folder, but the permission itself covers the whole Drive.
- **Currencies.** Each client is shown in its own currency (that of its first synced ad
  account), and a client's own cap is entered in that currency. The company default cap
  stays in US dollars and is converted for clients in other currencies. The All clients
  board adds everything up in US dollars at the day's rate (free feed from
  exchangerate-api.com), so that total is approximate.
- **How the cap is applied:** a daily budget is refused if 30.4 days of it exceeds the
  client's cap; starting or resuming a campaign is refused once the month's recorded spend
  has reached the cap. It does not add up budgets across campaigns.
- **Campaign creation is a shell.** Claude can create a paused Search campaign (Google) or
  a paused campaign with an objective (Meta) and set budgets, pause and resume. Ad groups,
  keywords, ad sets and ads are not created yet.
- **Monthly report figures** are the last nightly snapshot of the month, each covering the
  28–30 days before it; ad spend is the calendar month.
- **Not built:** "pick an account from a list" (IDs are typed by hand), alert emails
  (alerts show on the board and Overview only), Google Business Profile, Shopify.

---

## 1. Decisions made

| Decision | Answer |
|---|---|
| Who uses it | **Kamaan only** for now. Clients do not see this data. |
| What the dashboard does | **View only.** It shows; it never changes anything in a client's ad accounts. |
| How things get created and changed | **Through Claude chat** (the existing `kamaan-mcp` tool) — campaigns, budgets, pausing, etc. |
| Pilot client | **Crest** |
| Master accounts | Kamaan already has a **Google Ads manager account (MCC)** and a **Meta Business Manager** |
| Shape | **Two modes, switched by a toggle at the top right.** *Agency mode* = today's dashboard, left as it is. *Client services mode* = new: pick a client and a universal sidebar shows that client only; every client gets the same sections |
| Client list | **Separate.** Client services has its own client list, added by hand there. It is not linked to the agency Clients list, the CRM, invoices or projects — so the client workspace has no Work or Money sections |
| Files & Vault | **Fully editable by hand** in the dashboard — upload files, add and edit logins. ("View only" applies to ad accounts, not to these.) |
| Vault access | **Founder only.** No one else for now. |
| Claude spending cap | **USD 1,000 default** per client, changeable in Settings |
| Crest's services | Google Search Console (SEO), Google Analytics, Google Ads, Meta |
| Build order | Files, Brand kit and Vault first; marketing data after |

---

## 2. How it works

```
Step 1 (outside the dashboard, as you do today)
   Client is added to Kamaan's MCC, Meta Business Manager,
   Search Console and Analytics

Step 2 (in the dashboard)
   "Add client" → name, website, then tick which accounts belong to them
   (the dashboard lists what it finds in your MCC / Business Manager,
    so you pick from a list instead of typing ID numbers)

Step 3
   Crest appears in the client switcher. Pick Crest → the whole sidebar
   now shows Crest's world.
```

**The key rule:** each platform is connected to the dashboard **once**, at the Kamaan level.
A client is then just a set of account numbers stored against their name. Client number 20
takes minutes, not a new build.

---

## 3. The client workspace

A **mode toggle** at the top right switches between **Agency** (today's dashboard, unchanged)
and **Client services** (everything below). Client services opens on the All Clients board.

A **client switcher** sits at the top of the sidebar. Choosing a client changes what every
section below shows. The sections are the same for every client; a section with nothing
connected simply says "not connected".

**Crest ▾**
- **Overview** — health at a glance: ad spend, leads, visitors, open tasks, unpaid invoices, anything needing attention
- **Marketing**
  - SEO (Search Console)
  - Analytics (website visitors)
  - Google Ads
  - Meta Ads
  - Social (Facebook / Instagram pages)
  - Website health (speed, uptime, domain & security-certificate expiry)
- **Files** — the client's Google Drive folder: logos, brand files, contracts, reports
- **Brand kit** — logo, colours and fonts shown right on the page, ready to copy
- **Vault** — the client's logins, stored encrypted
- **Key info** — contacts, domain registrar, hosting, renewal dates, notes
- **Reports** — monthly "what we did and what it achieved", as a PDF
- **Connections** — which accounts are linked, when last updated, anything broken
- **Activity** — the timeline _(existing)_

Above the switcher, an **All Clients board**: every client in one table with traffic-light
status, so a problem (site down, spend spike, broken connection) is visible without opening
each client.

**Agency mode is not restructured.** Tasks, Clients, Billing, Marketing (Kamaan's own), Team
and Settings stay exactly where they are; Settings gains the master connections and the
spending cap. Kamaan can be added as a client in Client services mode when we want to test
ad features on our own accounts before a real client's.

---

## 4. Claude as the control room

The dashboard shows. Claude does. The existing chat tool already has about 60 actions for
billing, clients, CRM and people; this adds marketing actions per client.

**Reading (safe, no confirmation):**
"How is Crest doing this month?" · "Which clients need attention?" · "Compare Crest's Meta
and Google results" · "Find Crest's logo file"

**Doing (always confirms first):**
- Create a campaign, ad set or ad on Google Ads or Meta
- Change a budget, pause or resume a campaign
- Add or remove keywords
- Create a client's Drive folder, file a document into it

**Safety rules for the "doing" side:**
1. **New campaigns are always created paused.** Nothing spends money until you switch it on.
2. **Claude shows exactly what it will do and waits for your yes** — every time.
3. **A spending cap per client**: USD 1,000 by default, changeable per client in Settings.
   Claude refuses any budget that would take the client above it.
4. **Everything is logged** on the client's Activity timeline: what changed, when, old value, new value.
5. **Claude never reads passwords from the Vault.** The vault is for human eyes in the dashboard only.

---

## 5. The free services behind it

All free to use. The cost is setup time and, for some, an approval wait.

| Service | Used for | Catch |
|---|---|---|
| Google Search Console | SEO section | None — already working for Kamaan |
| Google Analytics (GA4) | Analytics section | None |
| PageSpeed Insights | Website health | None |
| Our own checks | Uptime, domain & certificate expiry | None; we build them |
| **Google Ads** (via MCC) | Google Ads section + Claude control | Needs a "developer token" approved by Google — days, sometimes longer. Creating campaigns needs the same token. |
| **Meta** (via Business Manager) | Meta Ads, Social + Claude control | Viewing is straightforward. **Creating/changing ads may need Meta's app review** — to be confirmed during setup. |
| **Google Drive** | Files, Brand kit | Works best with a Google Workspace "Shared Drive"; depends on your Workspace plan — to be checked |
| Google Business Profile | Reviews, calls, map views (local clients) | Approval form; can take weeks |
| Shopify | Orders & revenue (store clients) | Set up per store |

**Parked for later:** LinkedIn Ads, TikTok Ads, Microsoft Ads (slow or restricted approvals).

---

> **Correction, 2026-10-13 — how the dashboard reaches Google.** There is no Google "robot"
> (service) account: Search Console was never connected, and the Google organisation blocks
> service-account keys. The one live Google connection is **Google Ads, through "Sign in with
> Google"**. Search Console, Analytics and Drive will extend that same sign-in, so a Shared
> Drive is not required. To check: if the Google Cloud app is "External / Testing", Google
> expires the sign-in every 7 days — it should be set to "Internal".

## 6. The two new features in detail

### Client Vault
Storing client passwords is the most sensitive thing in this whole plan, so it gets strict rules:
- Every password is **scrambled (encrypted)** before it is saved. The key that unscrambles
  it is kept **separately from the database**, so a leaked database alone reveals nothing.
- Passwords are hidden by default; **click to reveal**, and every reveal is logged (who, when).
- **Founder only.** No employee can open it; sharing with others is a later decision.
- Entries are **added and edited by hand** in the dashboard.
- **Never available to Claude chat** and never included in reports or exports.
- Each entry: what it is for, username, password, login link, notes, last changed.

Worth knowing: for Google and Meta, the right approach is still access grants (as you do
with the MCC), not shared passwords. The vault is for everything that has no such option —
hosting, domain registrar, website admin, email tools.

### Client Files (Google Drive)
- One master folder in Kamaan's Drive: **Kamaan Clients**
- "Add client" automatically creates the client's folder with the same subfolders every time:
  **Brand · Contracts · Reports · Assets · Working files**
- The Files section lists what's in there, with search, preview and upload
- Files can be added **either way**: uploaded in the dashboard, or dropped straight into the
  folder in Google Drive — both show up in the Files section
- The **Brand kit** section pulls the logo files from the Brand folder and shows the client's
  colours and fonts, so nobody goes digging
- Monthly report PDFs are filed into the Reports folder automatically

---

## 7. The phases

### Phase 0 — Start the clocks _(you, ~1 hour, no code)_
- In the MCC: request the Google Ads **developer token** (API Center)
- In Meta Business Manager: create the dashboard's app and system user
- Check the Google Workspace plan for Shared Drives
- Confirm Crest is linked in each place: Google Ads (in the MCC), Meta ad account and pages
  (in Business Manager), Search Console, Analytics

### Phase 1 — The client workspace _(🟡 code written 2026-10-13, not yet run or deployed)_
Written: mode toggle, Client services sidebar with client switcher, All clients board with
"Add client", and the client workspace with **Overview**, **Connections** (record account
IDs by hand) and **Key info**. Other sections show as "Soon". New tables: `ServiceClient`,
`ServiceClientConnection`, `ServiceClientInfoItem` (migration `20261013120000_service_clients`).
Code lives in `kamaan_ops/server/src/service-clients.ts` and `kamaan_ops/web/src/pages/clientServices/`.
Not in this slice: "pick from a list" account linking (needs the Phase 4 API access) and the
daily history store (added with the first live data in Phase 3).

Original scope:
- Mode toggle (Agency / Client services); Agency mode left untouched
- Client switcher + universal sidebar in Client services mode
- "Add client" flow
- Connections store (client + service + account number + status)
- Daily history store, so every number gets a trend line
- Key info section
- SEO connection made available per client (Kamaan's own SEO screen in Agency mode keeps working)

**Done when:** you can add Crest in Client services, switch to it, and record its account
IDs and key info.

### Phase 2 — Files, Brand kit and Vault _(build; no approvals needed)_
- Google Drive folders created per client, Files section
- Brand kit
- Vault with encryption and reveal log

**Done when:** Crest's logo and logins can be found in under ten seconds.

### Phase 3 — Free marketing data _(build; no approvals needed)_
- Search Console and Analytics per client
- Website health: speed, uptime, domain and certificate expiry
- Nightly automatic refresh

**Done when:** Crest's workspace shows live search, traffic and site-health data.

### Phase 4 — Ads and social, view side _(build; needs Phase 0 approvals)_
- Google Ads through the MCC, with "pick from a list" account linking
- Meta Ads and page stats through Business Manager

**Done when:** Crest's spend and results match what Google and Meta show.

### Phase 5 — All Clients board, alerts and reports _(build)_
- All Clients board with traffic lights
- Alerts: connection broken, site down, spend unusual, rankings fell, domain expiring
- Marketing numbers flow into the monthly report PDF, filed into the client's Drive folder
- Claude reading tools: "how is Crest doing?", "who needs attention?"

**Done when:** Crest's monthly report is produced in one step.

### Phase 6 — Claude control _(build; last, on purpose)_
- Claude actions for Google Ads and Meta: create (paused), change budget, pause/resume, keywords
- Spending caps per client, confirm-first, full change log
- Tested on Kamaan's own ad accounts before any client account

**Done when:** a campaign for Crest can be drafted in chat, reviewed, and switched on by you.

### Later
Google Business Profile, Shopify, the parked ad platforms, and opening selected sections to
clients in the portal.

---

## 8. Risks to be honest about

| Risk | How the plan handles it |
|---|---|
| Approvals are outside our control | Started in Phase 0; Phases 1–3 need none |
| The vault makes the dashboard a bigger target | Encryption with a separate key, admin-only, reveal log, kept away from Claude; admin login hardening moves up the priority list |
| Claude makes a costly mistake in an ad account | Created paused, confirm-first, spending caps, change log, tested on Kamaan first |
| Platforms limit how often we can fetch data | Nightly refresh into stored history, not live fetching |
| A client leaves | Offboarding: disconnect accounts, archive the Drive folder, delete vault entries |

---

## 9. Still open

1. **What the USD 1,000 cap measures.** Assumed here: the total monthly ad budget Claude may
   set for one client across Google and Meta combined. To be confirmed before Phase 6.
