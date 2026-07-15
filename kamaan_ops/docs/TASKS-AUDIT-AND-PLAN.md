> **SUPERSEDED (2026-07-15).** Do not follow this document for new work.
> Active cleanup track: [docs/OPS-CLEANUP-PLAN.md](../../docs/OPS-CLEANUP-PLAN.md)
> (repo root). Overall business plan: [docs/MASTER-PLAN.md](../../docs/MASTER-PLAN.md).

# Tasks Section — Audit & Fix Plan

_Last updated: 2026-06-10_

This document captures, in plain language, what we found while reviewing the
**Tasks** area of the app, the decisions made so far, and the plan to fix the
biggest problem (tasks not being shared across the team).

It is split into three parts:

- **Part A — What we found** (the audit)
- **Part B — Decisions & open questions**
- **Part C — The fix plan for Tasks**

---

## Part A — What we found (audit)

### A1. The core problem: tasks aren't actually shared

The Tasks area looks like a **team** tool — it says "Shared with Me", shows
"All Tasks · [Company]", lets you assign work to colleagues, and sends them a
notification. But underneath, **every task is saved only inside your own web
browser** (a feature called `localStorage`). There is **no task storage on the
server**.

Consequences:

- **Nobody else can see your tasks.** Assign a task to a colleague and it stays
  in *your* browser. Their "My Tasks" stays empty. They never see it.
- **It's per-device and per-browser.** A different browser, a different computer,
  your phone, or clearing browsing data = different/empty tasks. No backup.
- The **count badge** next to "All Tasks · Company" is just *your* local count,
  not a company total.

**Confirmed by the database:** there is no `Task` table at all. The notification
table even admits the task ID it points to is a _"client-side task id
(localStorage board)."_

Files: [`AllTasksBoard.tsx`](../web/src/pages/AllTasksBoard.tsx),
[`homeTaskStorage.ts`](../web/src/utils/homeTaskStorage.ts).

### A2. Notifications lead to a task that doesn't exist for the recipient

When you change a task's assignee, the app **does** send a real notification to
that colleague through the server. But the task itself was never sent to the
server, so the colleague gets a ping about a task they **cannot find anywhere**.
The flow is half-built.

### A3. "Fake" fields the user fills in by hand

- **Comments** and **Attachments** on a task are not real — there's no comment
  thread and no file upload. They are number boxes labelled _"Comments (display)"_
  and _"Attachments (display)"_ that you type a number into.
- This matters because **two whole sidebar views depend on those typed numbers**:
  "Replies" and "Assigned Comments". The empty-state message literally tells the
  user _"Edit a task and increase that number"_ — which no real user would
  understand.
- **Subtasks** is also just a number you type. "+ Add subtask" is not clickable.
- **Track time** Start/Stop only flips a label — there's no real timer. **Time
  estimate** is free text like "2h".
- **Cover image** is a toggle that shows a fake gradient bar, not a real picture.

### A4. Things visibly "coming soon" or doing nothing

- "Ask AI" button — greyed out, "Coming soon".
- The Settings gear on the board — does nothing.
- Several right-click Space menu options (Automations, Import, Save as template,
  Custom Task IDs, billable settings) just show a "coming soon" message.

### A5. The sidebar repeats itself

The same destinations appear many times under different names:

- **"All Tasks"** appears **3 times** (Shared with Me, MY TASK, SPACES).
- **"My Tasks" / "Assigned to me"** appears **twice**.
- The **one** group chat appears **3 times** (Channels → General, Direct
  Messages → "# General (team)", GROUP SECTION → "# Group Section").
- "Channels → General" has a padlock and you **can't create new channels** —
  "General" is the only one, hardcoded.

The Tasks area is really just: **one task board + one group chat + your DMs**,
but the sidebar makes it look like far more.

### A6. The chat parts ARE real ✅

Unlike the task board, these are genuinely server-backed and work across the team:

- **Direct Messages** (1-to-1) — real, live updates, file attachments.
- **Group chat** ("# General") — real, live, attachments.
- **Inbox / notifications** — real.

Files: [`direct-messages.ts`](../server/src/direct-messages.ts),
[`GroupChat.tsx`](../web/src/pages/GroupChat.tsx),
[`workspace-notifications.ts`](../server/src/workspace-notifications.ts).

### A7. The separate "Kanban Board" page is a different thing — and risky

There's a second board (`/app/sales/kanban` and via Spaces) that is **not** a
task board — it's a **sales deal pipeline** (Lead → Qualified → Proposal →
Negotiation → Won → Lost). Problems:

1. **Ships with fake demo deals** — "Acme Corp", "Nova Media", "Vertex Labs",
   "Dentia", assigned to "Badar F." / "AZ". Every new user sees these.
2. The deals are **browser-only** (not shared).
3. **But it writes into your real client database** — the green tick creates a
   **real client**, and clicking a card edits **real clients**.
4. That tick **invents a fake email** like `acmecorp@example.com` and saves it
   onto the real client record — bad data in your real CRM.
5. It's reached through the same "Spaces → board" system as tasks, so "open a
   board" can mean two completely different things.

File: [`KanbanBoard.tsx`](../web/src/pages/KanbanBoard.tsx).

---

## Part B — Decisions & open questions

### Decisions made

- **B1 (CONFIRMED): Tasks should be a real shared team system.** Tasks must live
  on the server so the whole company sees the same board, assignments reach
  colleagues, and notifications lead to a real task.
- **B2 (DONE): Remove the fake demo data.** Clean, fresh start. The Sales Kanban
  no longer ships with demo deals, and the "add as client" tick no longer invents
  a fake `@example.com` email. ✅
- **B6 (RESOLVED): No migration needed.** No one is using the current board for
  real work, so we did not build an "import my old tasks" step.

### Open questions (still need your call)

- **B3. The Sales Kanban itself:** keep it, move it into the CRM/Sales area where
  it belongs, or remove it? It's mislabelled as a "task" board today. _(Phase 4.)_
- **B4. The fake fields** (typed-in Comments/Attachments/Subtasks counts, fake
  cover image, fake time tracking): for now they are **stored on the server** so
  they're shared, but they're still manual numbers. Phases 2–3 replace them with
  the real thing. Confirm that order is fine.
- **B5. Sidebar cleanup:** OK to remove the duplicate entries so each thing
  appears once? _(Phase 4.)_

---

## Part C — The fix plan for Tasks (server-side task system)

The good news: the hardest plumbing already exists (login, the company people
directory, notifications, chat, space-sharing). We model the new task system on
those same patterns.

### Phase 1 — Make tasks real and shared ✅ BUILT

Goal: a task you create is stored on the server, visible to your whole company,
and assigning it to a colleague genuinely shows up on their board.

1. ✅ **Added a `Task` table** to the database holding: company, who created it,
   who it's assigned to (linked to a real user when the name matches), title,
   description, status, priority, start/due dates, time estimate, tags, and the
   display fields. _(See [`schema.prisma`](../server/prisma/schema.prisma) and the
   migration under `prisma/migrations/20260610120000_tasks/`.)_
2. ✅ **Added a task API** on the server — list (company-wide), create, edit, move
   between columns, delete. _(See [`tasks.ts`](../server/src/tasks.ts), mounted in
   `index.ts`.)_
3. ✅ **Switched the board** ([`AllTasksBoard.tsx`](../web/src/pages/AllTasksBoard.tsx))
   to read/write the server instead of the browser. The screen looks the same; the
   data is now shared across the company.
4. ✅ **Fixed the assignment flow** so the notification points at the real task,
   and the assignee's "My Tasks" now shows the same shared task.
5. ✅ **No import step** (decision B6 — nobody had real tasks to migrate).

**Remaining to go live:** the database migration must run on the server (it runs
automatically on the next deploy via `prisma migrate deploy`). Until then the new
board will show a "couldn't load tasks" notice because the `Task` table doesn't
exist yet in the live database.

Outcome after Phase 1: the board genuinely works as a shared team tool. The "fake"
extras (comments/attachments/subtasks counts) are now stored on the server too, so
they're shared — Phases 2–3 turn them into the real thing (decision B4).

### Phase 2 — Real comments ✅ BUILT

1. ✅ Added a real **task comments** thread — a `TaskComment` table plus list/add
   endpoints. _(See [`schema.prisma`](../server/prisma/schema.prisma),
   migration `prisma/migrations/20260610130000_task_comments/`, and
   [`tasks.ts`](../server/src/tasks.ts).)_
2. ✅ Replaced the typed-in "Comments (display)" number in the task dialog with a
   real discussion thread (write a comment, everyone in the company sees it). The
   comment count on each card is now **derived automatically** from real comments —
   it can no longer be faked by typing a number.
3. ✅ "Replies" and "Assigned Comments" views are now meaningful — they show tasks
   that actually have comments, and their empty-state hints were updated to match.

**Remaining to go live:** same as Phase 1 — the new `TaskComment` table is created
by the migration that runs automatically on the next deploy.

_Possible follow-up (not built yet): notify the assignee when someone else comments
on their task._

### Phase 3 — Real attachments & subtasks ✅ BUILT

1. ✅ **Attachments:** real file upload (reuses the same mechanism as chat
   attachments). Open a task → "Attach file" → uploads to the server (10 MB max:
   images, PDF, Office docs, text, ZIP). Files can be opened/downloaded or removed,
   and the count on the card is derived from the real files. _(See
   `TaskAttachment` in [`schema.prisma`](../server/prisma/schema.prisma),
   [`task-attachment-uploads.ts`](../server/src/task-attachment-uploads.ts), and
   [`tasks.ts`](../server/src/tasks.ts).)_
2. ✅ **Subtasks:** a real checklist (add items, tick them off, delete them)
   instead of a typed count. The card shows done/total from real subtasks. _(See
   `TaskSubtask` in the schema + migration `20260610140000_task_subtasks_attachments/`.)_

Not built (optional, were marked "soon" in the old UI):

- **Dependencies / related items** — still a "soon" placeholder; build only if wanted.
- **Time tracking** — the Start/Stop button still just flips a flag; turn it into a
  real timer or remove it, your call.

**Remaining to go live:** same as the other phases — the new `TaskSubtask` and
`TaskAttachment` tables are created by the migration that runs automatically on the
next deploy.

### Phase 4 — Tidy the experience ✅ (cleanup done; two items still need decisions)

1. ✅ **De-duplicated the sidebar.** Each thing now appears once instead of two or
   three times:
   - The single group chat is now reachable only via **Channels → General**
     (removed the duplicate "# Group Section" block and the "# General (team)"
     button in Direct Messages).
   - "My Tasks" now lives once in the top rail; **"Today & Overdue"** was moved up
     into the top rail, and the redundant "MY TASK" section was removed.
   _(See [`HomeSidebarPanel.tsx`](../web/src/components/HomeSidebarPanel.tsx).)_
2. ✅ **Dead "coming soon" buttons** no longer look broken — the board's Settings
   gear is now disabled with a "coming soon" tooltip, matching the "Ask AI" button.
3. ✅ **Demo data removed** (decision B2 — done back in the cleanup).

- ✅ **B3 — Sales Kanban duplicate removed.** It turned out the "Sales Kanban"
  under Tasks (`/app/sales/kanban`) and the CRM "deal pipeline"
  (`/app/crm/pipeline`) were **the same component** shown in two places. We removed
  the **Tasks-side duplicate** (its route, the `/app/space/:…/file/:…` route, and
  the "Kanban" nav item under Tasks) and kept the **CRM pipeline** as the single
  home for deals. Its demo data and fake-email behaviour are already cleaned up.
  - ⚠️ _Note for a later CRM audit: that pipeline is still browser-only
    (localStorage), despite its "shared Kanban view" label — making it a real
    shared pipeline would be its own piece of work, separate from Tasks._

Still open / larger than cleanup:

- **"All Tasks" still appears twice** — once under "Shared with Me" (with the live
  count) and once under "Spaces" (the spaces tree, with right-click options). Left
  as-is because the two serve different purposes; easy to trim to one on request.
- **Per-space task filtering** — making a Space show only *its own* tasks is a new
  feature (tasks would need to belong to a space), not just cleanup. Suggested as a
  separate phase if wanted.

### Suggested order

**Phase 1 first** — it's the foundation and removes the most damaging problem
(work that silently isn't shared). Phases 2–4 are improvements layered on top and
can be scheduled afterwards. The Sales Kanban demo-data cleanup (B2) can be done
immediately and independently of all of this.
