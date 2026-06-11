# Deploy guide — Project keystone (Phases 1a–1d)

The whole feature is built and both apps typecheck cleanly. Because you chose
"write code, you deploy," nothing has run against your database yet. Here is exactly
how to go live.

## What was built

- **Database:** new `Project`, `ClientPortalUser`, `ProjectMessage` tables + new columns
  on `Task`. Migration: `server/prisma/migrations/20260611120000_projects_keystone/`.
  All additive — existing tasks keep working (`projectId` is nullable).
- **Backend:** `projects.ts`, `requests.ts`, `client-portal.ts`, extended `tasks.ts`,
  new permission keys (`projects.view`, `projects.manage`, `tasks.assign`,
  `requests.triage`). Wired in `index.ts`.
- **Staff frontend:** Projects list + detail, Allocation inbox — under the Task
  workspace (`/app/projects`, `/app/requests`). Nav links added.
- **Client portal:** separate shell at `/portal` (login, overview, project detail with
  approve / request-changes, quotes, invoices, messages). Email + password login.

## Step 1 — run the migration

From `billing_system/server`, with your real `DATABASE_URL` set in `.env`:

```
npm install
npx prisma generate
npx prisma migrate deploy
```

`migrate deploy` applies the new migration only; it never resets data.

## Step 2 — start the server

```
npm run build && npm start      # or: npm run dev   for local
```

## Step 3 — build & serve the web app

```
cd ../web
npm install
npm run build
```

The server already serves the web build (see `index.ts` static serving).

## Step 4 — turn it on for your team

1. Sign in as OWNER/ADMIN — you automatically have every new permission.
2. Create a **Manager** role preset under Team → Roles & access, ticking
   `projects.view`, `projects.manage`, `tasks.assign`, `requests.triage`
   (plus the normal employee keys). Assign it to your PMs.
3. Open **Tasks → Projects**, create a project, attach it to a client, allocate tasks.

## Step 5 — give a client access

1. Open the client in the admin app (ClientDetail page).
2. In the **"Client portal access"** card, click **Add login**, enter the client's email
   and a temporary password, and share it with them. (Disable/enable and reset-password
   controls are there too.)
3. The client signs in at **`/portal/login`** and sees only their own projects,
   deliverables (tasks marked "client-visible"), quotes and invoices.

## How the workflow runs

`REQUESTS → TO DO → IN PROGRESS → MANAGER REVIEW → SENT TO CLIENT → CLOSED`
(these are the exact columns already on your task board). A client "request changes"
sends a deliverable back to IN PROGRESS with their note attached.

## Not yet included (Phase 2, separate spec)

Billable time tracking → invoices, task dependencies, project templates, and recurring
tasks.
