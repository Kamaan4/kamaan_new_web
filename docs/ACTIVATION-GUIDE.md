# Activation Guide — Phases 2 & 3

> Phases 1 and 4 are **code** (built). Phases 2 and 3 are **not blocked on code** —
> they're blocked on *you*: Phase 2 needs real work put through the system, Phase 3
> needs API credentials from your ad/analytics accounts. This guide is the runbook
> for both. Companion to [MASTER-PLAN.md](MASTER-PLAN.md).
>
> _Written 2026-07-14._

---

## Phase 2 — Run real work through it (adoption, not code)

The system is built; the only thing missing is real usage. Nothing here needs a
developer — it's you (and eventually your team) living in the ops platform at
`/kamaan_ops`. Do this once, end to end, with **one real client**:

### 2a. Put one real client through the full loop
1. **Add the client** — Ops → Clients → New. (Website leads now land in CRM
   automatically as of Phase 1; when a lead becomes real, convert their deal/contact
   into a Client.)
2. **Create a Project** for them — Ops → Projects → New, linked to that client.
3. **Add tasks** to the project, assign them, set due dates. Mark the ones the
   client should see as **client-visible deliverables**.
4. **Log time** against tasks (timer or manual). This is what fills the "hours"
   line in their monthly report.
5. **Raise a quote → convert to invoice** — Ops → Quotes, then convert. Mark
   payments as they come in.
6. **Invite the client to the portal** — create a Client Portal user for them so
   they can log in, watch project progress, approve deliverables, and see invoices.

### 2b. Onboard your first employee
1. Ops → Admin → Users → invite the employee; give them the **Employee** role.
2. Have them live in **Your Work** (their assigned tasks) and **Shifts** daily.
3. (Optional) Install the desktop **Employee Agent** on their machine for
   shift/activity telemetry.

### 2c. What "done" looks like
- One client can log into the portal and see their project.
- One employee works their tasks in the app instead of by message.
- You can ask Claude *"give me the monthly report for {client}"* and get real
  numbers back (this uses the Phase 4 engine — it only has data once 2a is done).

> **Why this is the gate:** the Phase 4 report engine is built and verified, but it
> returned all-zeros in testing because there's no client work in the system yet.
> Adoption is what turns every built feature into a used one.

---

## Phase 3 — Live marketing intelligence (blocked on credentials)

The Marketing hub's **Meta Ads** and **Google Ads** tabs are already built as
"connection" screens that say *"Not connected yet"* and collect the credentials
each platform needs. They go live the moment real API access is added. The **SEO tab**
already reads Search Console through the Client services Google sign-in and the
Kamaan Solutions GSC link — there is no separate SEO login.

**Claude cannot create these credentials for you** — they live in your Meta and
Google accounts and involve app setup, tokens, and consent screens. Here's exactly
what to obtain; once you have each, it gets dropped into a server env var and the
tab's live `/summary` endpoint is wired up (same shape as the SEO summary).

| Platform | What to create | Where | Env var (planned) |
|---|---|---|---|
| **Meta Ads** | A Meta app + **System User access token** with `ads_read`, and your **Ad Account ID** (`act_…`) | business.facebook.com → Business Settings → System Users | `META_ADS_ACCESS_TOKEN`, `META_ADS_ACCOUNT_ID` |
| **Google Ads** | A **developer token** + OAuth client (or service account with access), and your **Customer ID** | Google Ads → API Center; Google Cloud console for OAuth | `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_CUSTOMER_ID`, OAuth creds |
| **GA4** | A **service-account JSON key** granted Viewer on the GA4 property, and the **Property ID** | Google Cloud console → service account; GA4 Admin → property access | `GA4_SERVICE_ACCOUNT_KEY`, `GA4_PROPERTY_ID` |

### Build order once credentials arrive (each is small and independent)
1. **GA4** first — link the Analytics property on the client in Client services
   (same Google sign-in as Search Console). It powers the "traffic & conversions" overview.
2. **Meta Ads** — spend, results, ROAS into the Meta tab + the MCP.
3. **Google Ads** — paid-search spend & results into the Google Ads tab + the MCP.
4. **Lead-source join** — attribute each CRM lead to its channel. The foundation
   is already in place: Phase 1 stamps every lead with its **source** (deal tag)
   and **UTM**s. This step aggregates "leads by source" and, with the ad data
   above, answers *"Meta spend this week vs what those leads are worth."*

### What you can already do without waiting
- The **SEO tab is live** (Search Console). Ask Claude about SEO performance today.
- Every lead already carries its **source + UTM** (Phase 1), so when the ad
  connections land, historical attribution is not lost — it's been captured all along.

---

## Summary

- **Phase 2** is a habit to build, not a feature to ship. One real client + one
  employee through the system unlocks the value of everything already built.
- **Phase 3** is ready and waiting on three sets of credentials from your own
  Meta / Google accounts. Hand any one of them over and that integration gets
  wired live — GA4 is the easiest first step.
