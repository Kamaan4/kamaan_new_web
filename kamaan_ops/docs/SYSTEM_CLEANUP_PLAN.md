> **SUPERSEDED (2026-07-15).** Do not follow this document for new work.
> Active cleanup track: [docs/OPS-CLEANUP-PLAN.md](../../docs/OPS-CLEANUP-PLAN.md)
> (repo root). Overall business plan: [docs/MASTER-PLAN.md](../../docs/MASTER-PLAN.md).

# System cleanup plan — untangling the overlaps

*Plain-language plan. Written 2026-06-10. Nothing has been changed yet — this is the
agreed direction so we can refer back to it and approve each step before any code moves.*

---

## The big picture

It's all **one app** (`kamaan_ops/server`) with **one database** — not four separate
systems. But it has grown several features that overlap, which is why the "logic feels like
it's overlapping with itself." There are four overlaps. Below is what each is, what we
decided, and the order we'll fix them in (safest first).

---

## What the app contains today

- **💰 Billing** — clients, invoices, quotes, billable items, retainer/hourly/project
  plans, products, bank accounts, payments. The most complete, solid part. *Not changing.*
- **👥 CRM** — a company-wide contact/lead list (`CrmContact`), separate from the people
  inside signed clients (`Contact`).
- **🖥️ "EMS"** — confusingly, two unrelated features under one name:
  - **Monitoring** — the desktop agent: devices, activity, screenshots.
  - **HR** — staff profiles, shifts, calendar, job openings, candidates.
- **✅ Tasks** — a "Task Home" board that currently lives in the **browser**, with a
  partial synced copy, plus an optional external **ClickUp**.
- **💬 Also bundled in** — team chat (group + direct messages), notifications, SEO keywords.
  *Not part of this cleanup.*

---

## The four overlaps and what we decided

| # | Overlap | Decision |
|---|---------|----------|
| 1 | "EMS" means both Monitoring **and** HR | **Split into two areas: "Monitoring" and "HR"** |
| 2 | A lead can live in 3 places (CRM contact, Prospect-client, client contact) | **Leads live only in CRM. Drop "Prospect" status from Clients.** |
| 3 | CRM contacts and client contacts store the same people twice | **One shared person — the record carries from CRM into the client when they sign.** |
| 4 | Tasks split across browser, synced copy, and ClickUp | **In-app board is the source of truth → move it into the database. ClickUp optional.** |

---

## The plan — in order, safest first

### Step 1 — Split "EMS" into Monitoring + HR  🟢 Safe, fast  ✅ DONE
Renamed and reorganized so the desktop tracking ("Monitoring") and the people management
("HR") are two clearly separate areas with two separate menu items. "Monitoring" only
shows for Owners/Admins. No customer data, URLs, or screens were changed — menu only.
(Files: `web/src/workspace.ts`, `web/src/components/Layout.tsx`.)

### Step 2 — Fix the leads / CRM overlap  🟡 In progress
**Decisions made:** Leads live in **CRM only** until they sign (no client record before
that). The "Prospect" status is being retired. Once a client exists, **any client can be
invoiced** (no Prospect block). A CRM contact and a client's contact become **one shared
person**, carried over when a lead signs.

**Key finding:** "Prospect" wasn't just a label — your Pipeline turns deals into
"Prospect clients," and invoicing auto-flips Prospect → Active on the first invoice. Also,
the Pipeline cards aren't saved in a database yet (sample cards in the screen). So this is
done in four safe slices:

- **2a — Stop auto-creating Prospects.**  ✅ DONE. New clients default to **Active**, and
  converting a signed deal (the ✓ on a Pipeline card) now creates an **Active** client.
  No existing data changed; the "Prospect" option still works for any current records.
  (Files: `web/src/pages/Clients.tsx`, `web/src/pages/KanbanBoard.tsx`.)
- **2b — Retire "Prospect" fully.**  ✅ DONE. Removed the "Prospect" option from every
  screen and from the backend, and added a migration that flips any existing
  prospect-clients to **Active** on deploy. (The PROSPECT value stays in the database so
  old history rows remain valid; it's just never used again.)
  Migration: `server/prisma/migrations/20260610130000_retire_prospect_status/`.
  *Runs on deploy → take a database backup before deploying, as normal.*
- **2c — Relax invoicing.**  ✅ DONE. Removed the "can't invoice a prospect" blocks and the
  auto-activate-on-first-invoice logic. Any client can now be billed. The "inactive client"
  guard is kept. (File: `server/src/invoices.ts`.)
- **2d — Merge the two contact lists** into one shared person.  ✅ DONE. CRM contacts and
  client contacts are now one `Contact` ("person") table: a person belongs to the company
  and may be attached to a client (or stand alone as a lead). The CRM Contacts page is now
  one address book showing everyone with their linked client. A migration copies existing
  CRM contacts in — nothing is deleted or auto-merged.
  Migration: `server/prisma/migrations/20260610140000_merge_contacts_into_people/`.
  *Runs on deploy → take a database backup first.* Verified: Prisma schema valid + backend
  and frontend both type-check clean.

**Step 2 is complete** (pending deploy + in-app test).

### Pipeline persistence (the "leads truly live in CRM" build)  ✅ DONE
The CRM Pipeline now saves deals in the database instead of the browser:
- New `Deal` table (a lead/opportunity card), with a `deals` API (list/create/update/delete).
  Migration: `server/prisma/migrations/20260610150000_add_deals/` (additive — new table only).
- The board loads/saves deals from the server. On first load it migrates any cards still in
  this browser's localStorage up to the server, then stops using localStorage.
- "Add Card" now creates a **deal only** (a lead) — no client is created until you press the
  ✓ on the card (they signed). This is what makes "leads live in CRM until they sign" real.
- The redundant **Tasks → Kanban** menu item was removed; the deal pipeline lives only in
  **CRM → Pipeline** now. (Per-space Task Home boards are unaffected.)
- Verified: Prisma schema valid; backend + frontend both type-check clean.

### Pre-existing deploy blocker (not caused by this work)  ✅ FIXED
The production Docker build runs with `CI=true`, which turns lint **warnings into errors**.
There were ~8 such warnings in files unrelated to this cleanup. All fixed safely (removed
unused imports/vars; wrapped one value in `useMemo`; added "intentional" markers on a few
React hook dependency arrays — no behavior changed). The full production build
(`CI=true react-scripts build`) now **compiles successfully**.

### Step 3 — Move tasks into the database  🔴 Most care needed
- Move the Task Home board out of the browser and into the database so tasks are shared,
  safe, visible on any device, and survive a cache clear.
- Do a **one-time import** of whatever's currently in the browser so nothing is lost.
- ClickUp becomes optional after this.
- **Risk:** highest — tasks currently trapped in the browser could be lost if rushed.
- **Why last:** by now we've practiced safe data migrations on the smaller steps, and we
  can take our time here with a proper backup-and-import.

---

## Ground rules for every step
- **Plain-language first.** Each step gets explained before any code changes.
- **Back up before touching data** (steps 2 and 3).
- **Approve each step** before moving to the next — no surprises.
- **Nothing in day-to-day use changes** except things getting clearer and safer.
