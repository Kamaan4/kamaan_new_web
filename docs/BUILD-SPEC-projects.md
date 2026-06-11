# Build spec — the Project keystone (Phase 1)

Turns the planning docs (`ROLE-LADDER`, `VIEWS-MATRIX`, `TEAM-STRUCTURE`, task workflow)
into a concrete build. This is the keystone: `Client → Project → Task`.

## Plain-English summary

Today a task floats free — it belongs to the company and a person, nothing else. We add a
**Project** that sits between a Client and its Tasks. Once that exists:
- a client can see "my project" and its progress,
- the admin can see "all work for client X",
- managers allocate tasks within a project,
- and tasks gain a request→approve workflow.

It's built in safe phases so nothing breaks at any step. Existing tasks keep working the
whole way through.

---

## 1. Data model changes (Prisma / Postgres)

### 1.1 New model — `Project`

```prisma
model Project {
  id          String   @id @default(cuid())
  company     Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  companyId   String

  /// The client this project delivers for. Null = internal project.
  client      Client?  @relation(fields: [clientId], references: [id], onDelete: SetNull)
  clientId    String?

  name        String
  description String   @default("")
  status      String   @default("ACTIVE") // PLANNING | ACTIVE | ON_HOLD | COMPLETED | CANCELLED

  /// Owning manager (routes/allocates work for this project).
  manager     User?    @relation("ProjectManager", fields: [managerUserId], references: [id], onDelete: SetNull)
  managerUserId String?

  /// Optional discipline/team this project mainly belongs to.
  team        Team?    @relation(fields: [teamId], references: [id], onDelete: SetNull)
  teamId      String?

  startAt     DateTime?
  dueAt       DateTime?
  archivedAt  DateTime?
  sortOrder   Int      @default(0)

  tasks       Task[]

  createdBy       User   @relation("ProjectCreatedBy", fields: [createdByUserId], references: [id])
  createdByUserId String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@index([companyId, status])
  @@index([clientId])
  @@index([managerUserId])
}
```

Progress (e.g. "60%") is **computed** from the project's tasks (done ÷ total, or by
weighted estimate) — not stored, so it can never drift.

### 1.2 Changes to `Task`

Add these fields (all backward-compatible — existing rows keep working):

```prisma
  // --- new ---
  project        Project? @relation(fields: [projectId], references: [id], onDelete: SetNull)
  projectId      String?            // nullable during rollout; later required

  type           String   @default("TASK")   // TASK | REQUEST | DELIVERABLE
  clientVisible  Boolean  @default(false)     // shows in the client portal when true

  startAt        DateTime?          // real datetime (replaces string startDate)
  dueAt          DateTime?          // real datetime (replaces string dueDate)

  // client approval outcome (when status reaches CLIENT_REVIEW)
  clientDecision        String?     // APPROVED | CHANGES_REQUESTED
  clientDecisionAt      DateTime?
  clientDecisionNote    String?
```

Keep the existing `startDate` / `dueDate` string columns during transition; backfill
`startAt`/`dueAt` from them, switch the UI to the new fields, then drop the strings later.

### 1.3 Structured statuses (the workflow)

`Task.status` stays a string column (no breaking migration) but is now validated against a
known set:

`TODO → IN_PROGRESS → INTERNAL_REVIEW (optional) → CLIENT_REVIEW → DONE`
with side-states `CHANGES_REQUESTED` and `REQUEST_NEW` (for intake).

### 1.4 Reuse what already exists (no new tables)

- **Discipline** → `EmsEmployeeProfile.department` already exists; or `Team` / `TeamMember`.
- **Reporting line** → `EmsEmployeeProfile.managerUserId` already exists.
- **Assignee** → `Task.assigneeUserId` already exists.

### 1.5 Permissions (extend `permission-catalog.ts`)

Add keys:
```
{ group: "Projects", key: "projects.view",   label: "View projects" }
{ group: "Projects", key: "projects.manage", label: "Create / edit projects" }
{ group: "Tasks",    key: "tasks.assign",    label: "Assign tasks to other people" }
{ group: "Tasks",    key: "requests.triage", label: "Receive & triage incoming requests" }
```
Then define a **Manager** role preset = all Employee keys + `projects.manage`,
`tasks.assign`, `requests.triage`.

---

## 2. Workflow state machine

| From | Action | By | To |
|---|---|---|---|
| REQUEST_NEW | triage → create task | Manager | TODO |
| REQUEST_NEW | decline | Manager | (closed) |
| TODO | start | Employee (assignee) | IN_PROGRESS |
| IN_PROGRESS | submit internal | Employee | INTERNAL_REVIEW |
| INTERNAL_REVIEW | send to client | Manager | CLIENT_REVIEW |
| INTERNAL_REVIEW | bounce back | Manager | IN_PROGRESS |
| CLIENT_REVIEW | approve | Client | DONE |
| CLIENT_REVIEW | request changes | Client | CHANGES_REQUESTED |
| CHANGES_REQUESTED | pick back up | Employee | IN_PROGRESS |

`INTERNAL_REVIEW` is optional — a project can skip straight from IN_PROGRESS to
CLIENT_REVIEW if no QA step is wanted.

---

## 3. API endpoints (match existing REST style in `server/src/*.ts`)

```
Projects
  GET    /api/projects                 list (filter by clientId, status, managerUserId)
  POST   /api/projects                 create                       [projects.manage]
  GET    /api/projects/:id             detail + computed progress
  PATCH  /api/projects/:id             edit                         [projects.manage]
  POST   /api/projects/:id/archive     soft-archive                 [projects.manage]
  GET    /api/clients/:id/projects     all projects for a client

Tasks (extends existing tasks.ts)
  GET    /api/projects/:id/tasks       tasks in a project
  POST   /api/projects/:id/tasks       add task to project          [tasks.* / tasks.assign]
  PATCH  /api/tasks/:id                edit / status / assignee     (assignee change → tasks.assign)
  POST   /api/tasks/:id/submit         → CLIENT_REVIEW (or INTERNAL_REVIEW)
  POST   /api/tasks/:id/approve        client approves → DONE       [client-scoped]
  POST   /api/tasks/:id/request-changes  → CHANGES_REQUESTED        [client-scoped]

Requests (intake)
  POST   /api/requests                 client raises a request      [client-scoped]
  GET    /api/requests                 manager allocation inbox     [requests.triage]
  POST   /api/requests/:id/convert     → real task in a project     [requests.triage]
  POST   /api/requests/:id/decline                                   [requests.triage]
```

Every query is company-scoped already; client-scoped endpoints additionally filter to
`project.clientId = caller's client`.

---

## 4. What each door renders once this exists

| Door | New/changed screen | Source |
|---|---|---|
| Admin | "All work for client X" on ClientDetail; project list | `/api/clients/:id/projects` |
| Manager | Allocation inbox; assign within project | `/api/requests`, `/api/projects/:id/tasks` |
| Employee | "My projects" + tasks grouped by project | tasks filtered to assignee |
| Client | Project progress bar + deliverables to approve | clientVisible tasks, computed progress |

---

## 5. Rollout (safe, phased — nothing breaks mid-way)

- **1a — structure.** Add `Project` table + `Task.projectId` (nullable) + real date columns.
  Backfill: create one "General" project per existing client and link existing tasks where a
  client is obvious; leave the rest `projectId = null`. Ship. Everything still works.
- **1b — workflow.** Add statuses, `clientVisible`, approval fields + the state-machine
  endpoints. Admin/employee boards gain the new statuses. No client login yet.
- **1c — managers.** Add the permission keys, the Manager preset, the requests inbox and
  `tasks.assign` enforcement.
- **1d — client read.** Build the separate client portal shell consuming the client-scoped
  endpoints (projects, quotes, invoices, messages).

Phase 2 (separate spec): billable time tracking wired to invoices, dependencies, templates,
recurring tasks.

---

## 6. Decisions assumed here (confirm or change)

1. `projectId` starts **nullable**, becomes required after backfill. (safe default)
2. Progress is **computed**, not stored. (recommended)
3. Discipline reuses **`EmsEmployeeProfile.department`** rather than a new field.
4. **Decided:** **project managers** — one PM owns a whole client/project end-to-end and
   allocates across all disciplines. So each `Project.managerUserId` = that project's PM,
   and the allocation inbox is **per-project (per-PM)**, not per-discipline. A PM assigns a
   task to any employee regardless of discipline; the employee's discipline
   (`EmsEmployeeProfile.department`) is used for filtering/suggestions, not routing.
```
