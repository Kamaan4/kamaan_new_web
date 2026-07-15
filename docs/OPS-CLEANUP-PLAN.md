# Ops Platform — Cleanup & Readiness Master Plan

> Goal: the Ops platform (`kamaan_ops`) clean, honest, and ready for **you + your first
> employee + your first client**. Written in plain language.
>
> _Audited & agreed: 2026-07-15. Companion to [MASTER-PLAN.md](MASTER-PLAN.md) — this is
> the detailed cleanup track; the master plan stays the overall business plan._

---

## What the audit found (summary)

The platform is in good structural shape — the June 2026 problems (browser-only tasks,
duplicate lead lists, sidebar clutter) were already fixed. What's left is a
**finish-and-polish job**, plus one big decision you made during this audit:

> **Decision (2026-07-15): remove employee tracking & monitoring from the software
> entirely.** Both desktop agent apps, the Monitoring/Supervise screens, and the
> tracking code behind them go. Shifts, calendar, and hiring (normal HR) stay.

Other decisions made:
- **Meta Ads / Google Ads tabs stay visible** as "not connected yet" reminders (Phase 3
  of the master plan connects them).
- **Dead "coming soon" buttons get removed**, not built.
- **Client portal monthly report page gets built now**, so the portal is genuinely
  client-ready.

---

## The plan — five steps, safest first

### Step 1 — Take out the trash 🟢 (safe, no behaviour change)
- Delete stray files from the ops folder: `CRM.docx` and `backup.sql` (a database dump
  should never live in the code — it will be saved elsewhere first, then removed).
- Mark the outdated June planning docs (`SYSTEM_CLEANUP_PLAN.md`,
  `TASKS-AUDIT-AND-PLAN.md`, `EMS_SYSTEM_FLOW_REPORT.*`) as superseded by this plan so
  nobody acts on stale info.

### Step 2 — Remove the dead buttons 🟢 (small, visible polish)
On the task board and its sidebar:
- Remove the greyed-out **"Ask AI"** button.
- Remove the **settings gear** that does nothing.
- Remove the five right-click menu items that only say "coming soon"
  (Import, Save as template, Custom Task IDs, Automations, Billable settings).

Result: an employee's first day contains zero buttons that do nothing.

### Step 3 — Remove employee tracking & monitoring 🔴 (the big one — done in two halves)

**3a. Remove the surfaces and code** (visible + code cleanup, data untouched):
- Delete both desktop agent apps from the codebase
  (`kamaan_ops/application` — Python, and `kamaan_ops/EmployeeAgent` — Windows C#).
- Remove the **Monitoring** section from the menu and the **Supervise** screens.
- Remove the server code that receives tracking data (`employee-agent.ts` routes:
  devices, activity, screenshots).
- Keep everything HR-related: **Shifts, Calendar, Attendance, Hiring** are not tracking
  and stay exactly as they are.

**3b. Remove the stored tracking data** (separate, careful step):
- Take a database backup first.
- Then drop the tracking tables (device registrations, activity logs, screenshots) with
  a proper migration.
- Done second and separately so 3a can be verified live before any data is deleted.

Result: the software contains no surveillance capability — cleaner, smaller, and a
better story for employees and clients.

### Step 4 — Build the client portal report page 🟡 (the one new build)
- New **"Monthly report"** page in the client portal, showing what the report engine
  already calculates: projects & progress, tasks completed, deliverables, hours,
  and invoicing for the month.
- Downloadable **PDF** of the same report (the existing PDF helper renders it).
- Marketing numbers appear automatically later, once Phase 3 (ads credentials) is live.

Result: a client who logs in sees their money's worth — the retention feature.

### Step 5 — Readiness pass for three real people 🟡 (verify, fix what falls out)
A hands-on walkthrough of the three journeys, fixing friction as it's found:
- **You:** dashboard → lead in pipeline → quote → project → invoice, end to end.
- **Employee:** log in with a limited account → sees only Your Work, tasks, chat,
  shifts — and nothing else (permission check on every screen).
- **Client:** log in to the portal → overview, project status, approve a quote, view an
  invoice, open the new monthly report.

Known small gap accepted for now: **no self-serve "forgot password"** — you reset
passwords from the admin screen. Fine at this size; revisit when there are more users.

---

## Deep dive: Billing & Invoices (audited 2026-07-15)

Every screen, button, and dashboard figure in the Money area was traced end to end.
The core engine is **genuinely solid**: line-item maths (subtotal − discount + shipping
+ tax), partial payments with correct status handling, quote→invoice conversion with
double-convert protection, draft vs issued numbering (D-26-xxxx → KS-26-xxxx), cancel
logic that frees billable items, and per-client financial summaries computed from real
invoice rows. None of the money maths is wrong.

The problems are around the edges — things that **look** automated but aren't, and
doors left unlocked. In order of importance:

### B1. Retainers do NOT auto-bill 🔴 (the direct answer to "does it bill when the month ends?")
A "Monthly Retainer" billing plan is **just a record card**. Nothing watches the
calendar; no invoice is ever created from it. The dashboard's "Upcoming renewals" panel
is only an *estimate* projected from the plan's start date — it can't even tell whether
you already billed this month, so a renewal keeps showing after you've invoiced it.
Every retainer invoice must be created by hand, every month, from memory.

**Fix:** when a retainer's billing day arrives, the system auto-creates a **draft**
invoice from the plan (client, amount, description pre-filled) and notifies you — you
still review and finalize, so nothing goes out by itself. Add a "last billed" marker to
each plan so the renewals panel shows *billed / not yet billed* truthfully.

### B2. "Sent" doesn't send anything 🔴
Finalizing an invoice marks it "SENT" and writes "Invoice sent" in the activity feed —
but **no email goes to the client**. Same with quotes: marking one "Sent" records
"sent to client@x.com" without sending anything. The activity log also writes
"Invoice viewed by client" when **you** download the PDF yourself. Three small lies
that will bite when a real client says "I never got that invoice."

**Fix:** add a real "Send to client" action that emails the PDF (the public website
already has working email plumbing to reuse), and only log "viewed" when the client
actually opens it in the portal. Until then, relabel statuses to "Issued".

### B3. The billing API ignores roles 🔴 (three-doors gap)
The Clients screens properly check permissions, but **every other Money endpoint —
invoices, quotes, products, bank accounts, billing plans, and the dashboard — only
checks that you're logged in**. The menus hide these screens from a slim employee, but
the API door is open: any employee account could technically read all revenue figures,
bank account details, or bulk-delete up to 200 invoices in one call.

**Fix:** apply the same permission middleware the Clients routes already use
(invoices.view / invoices.manage etc. — the permission catalog already exists).

### B4. You can permanently delete issued and paid invoices 🟠
The Invoices list lets you tick any rows — including PAID ones — and bulk-delete them.
That erases the invoice **and its payment history** forever. Real accounting records
should never be deletable; that's what Cancel is for.

**Fix:** deletion allowed for drafts (and cancelled) only; issued invoices can only be
cancelled.

### B5. "Overdue" only exists on screen 🟠
No process ever marks an invoice overdue in the database — the screens *calculate* it
from the due date (correctly), so the UI looks right. But anything that reads the
database status directly — including the Claude chat tools ("show me overdue
invoices") — sees no overdue invoices, ever.

**Fix:** a small daily check that flips past-due issued invoices to OVERDUE status.

### B6. Dashboard tiles that mislead or do nothing 🟡
- **"Active projects count" actually shows your number of clients** — mislabeled.
- Three tiles are permanently empty ("At-risk flags", "Team utilization",
  "Unsubmitted timesheets") — ironic, since time tracking exists in the Work area.
- The currency label is hard-coded to USD regardless of your company setting, and one
  tile prints amounts with no currency symbol.
- For hourly plans, "Upcoming renewals" shows the *hourly rate* as if it were the
  renewal amount.

**Fix:** relabel the clients tile; wire the utilization/timesheet tiles to the real
time-tracking data (or remove them); use the company's currency setting everywhere.

### B7. Quotes can't be shown to a client 🟡
There is **no quote PDF** — nothing to attach to an email. And in the client portal,
quotes are **view-only**: the "client approves a quote from the portal" step that
Phase 2 depends on doesn't exist yet (deliverable approvals exist; quote approval
doesn't). Quotes also never auto-expire — "Expired" is a label you set by hand.

**Fix:** quote PDF (reusing the invoice template), an Approve/Decline button in the
portal that updates the quote and notifies you, and auto-expiry when a quote's
valid-until date passes.

### B8. Hourly work never reaches an invoice 🟡
Tracked time in the Work area and "billable items" in Money are **two unconnected
worlds**. For an hourly client you'd have to read the timesheet and retype every entry
as a billable item by hand.

**Fix:** a "pull unbilled tracked hours onto this client's billable items" action, so
hourly invoicing is select-and-add instead of retype.

### B10. The PDF button is broken 🔴 (confirmed bug, reported 2026-07-15)
Every "PDF" button opens a new tab with a browser security flag (`noopener`) that — by
web-standard rules — prevents the app from ever loading the PDF into that tab. You get
a blank tab and no download, every time. Affects the Invoices list and the invoice
editor (both draft "Generate PDF" and issued "PDF").

Behind that sits a second problem: the production server was never given a Chrome
engine to render PDFs with — the deployment recipe assumes one exists. Both layers need
fixing.

**Fix:** (1) open the tab without the flag so the app can steer it to the PDF —
one-line change in two files; (2) install Chromium into the production image and point
the PDF renderer at it; (3) if PDF generation still fails, show a readable error
message instead of a blank tab.

### B11. Drafts never become invoices 🔴 (confirmed in the live database, 2026-07-15)
The live system contains exactly **one invoice ever — D-26-0001, still a draft** —
created 2026-07-03 by converting quote Q-26-0001. **No invoice has ever been
finalized.** The reason is the flow, not lost data:

- Converting a quote (or "New Invoice") creates a **draft**, and drafts are
  intentionally hidden from the Invoices list — they live on the Drafts page.
- Becoming a real invoice requires a second, non-obvious step: open the draft →
  **"Generate Invoice"** → confirm. That assigns the real number (KS-26-…) and moves
  it to the Invoices list. This step has never successfully run.

**Fix:** make the second step impossible to miss — after converting a quote, land on
the draft with a clear banner ("This is a draft — it is NOT issued yet. Generate the
invoice to issue it"); add an optional one-click "Convert & issue" on quotes; rename
buttons to plain language ("Issue invoice"); and make any finalize error loud and
unmissable. Then verify end-to-end in production: quote → convert → issue →
appears in Invoices → PDF downloads.

### B9. Small print & polish 🟢 (quick wins, batched)
- The invoice PDF hard-codes terms that contradict the system: "valid 7 days only"
  while the due date defaults to 30 days, plus "All payments non-refundable" and
  "Local transfer" always shown. Make terms editable in Settings.
- Billing plan forms accept nonsense (letters as amounts → server error instead of a
  friendly message).
- Editing/deleting a billable item already attached to a draft invoice silently
  desyncs from the invoice line.
- Two overlapping "record money" endpoints (mark-paid vs payments) — the screens only
  use one; align the Claude chat tool with the partial-payment-aware one.

---

## Not in this cleanup (already tracked elsewhere)
- Booking link → CRM webhook (master plan, Phase 1 follow-up).
- Meta/Google Ads live data (master plan, Phase 3 — blocked on your credentials).
- Backup test-restore (master plan, ongoing track — still worth doing soon).

---

## Order of work & ground rules
1 → 2 → 3a → 3b → 4 → 5, then the billing fixes as **Step 6** in their own order:
**confirmed breakage first (B10, B11)** — these block basic daily use — then security
(B3, B4), then truth (B1, B2, B5, B6), then client-facing (B7), then workflow (B8) and
polish (B9). Each step is explained before code moves, backed up
before data is touched, and verified in the browser after. Nothing you use day-to-day
changes except things disappearing that never worked.
