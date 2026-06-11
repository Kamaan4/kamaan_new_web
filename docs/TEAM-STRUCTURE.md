# Agency employee structure

Companion to `ROLE-LADDER.md` and `VIEWS-MATRIX.md`. Defines how staff are organised
and how tasks are allocated.

## Two axes, not one

Every staff member is described by **two independent things**:

- **Tier** — how much power they have (permission level)
- **Discipline** — what kind of work they do (which team)

A person = one tier + one discipline. e.g. "Manager · Design", "Employee · Development".

### Tiers (permission level)

| Tier | Maps to today | Role in delivery |
|---|---|---|
| Super admin | `OWNER` | Controls everything; sets the rules |
| Admin | `ADMIN` / preset | Back office: billing, invoices, people, settings |
| **Manager** | new preset | **Receives incoming tasks and allocates them to their team** |
| Employee | `USER` + preset | Does assigned work, logs time, submits for review |

### Disciplines (kind of work) = Teams

| Discipline | Backed by today |
|---|---|
| Designers | a `Team` ("Design") + `TeamMember` |
| Developers | a `Team` ("Development") |
| Marketers | a `Team` ("Marketing") |
| (add more as needed) | new `Team` rows |

An employee's discipline is simply which Team they belong to.

## Allocation flow (the core rule)

Managers are the routing point between incoming work and who does it.

1. A client request / new task arrives → lands in the **Manager's allocation inbox**
   for the relevant discipline — NOT on any individual board.
2. The Manager **assigns** it to the right employee in their team, sets priority + due date.
3. Lifecycle continues: employee works → logs billable time → submits → (Manager optional
   internal QA) → client reviews → Approve or Request changes → Done.

Super admin and Admin can see and override everything; day-to-day, Managers run the
board for their discipline.

## What's new to build

- A **Manager** role preset (everything an employee has, plus allocation powers).
- A new **`tasks.assign`** permission key (assign tasks to other people).
- A per-discipline **allocation inbox** screen for managers.
- A **discipline/team** assigned to each employee (reuse existing `Team` / `TeamMember`).

Everything else — teams, task assignees, the board, statuses — already exists.

## Manager model — DECIDED: project managers

One **project manager (PM)** owns a whole client/project end-to-end and allocates work
across all disciplines (design, dev, marketing) for that client. Allocation is organised
**by client/project**, not by craft. A PM can assign a task to any employee; an employee's
discipline (`EmsEmployeeProfile.department`) is used to filter/suggest the right person,
not to gate who can be assigned. The allocation inbox is per-project (per-PM).

## Open decisions

1. **Can a Manager also be an Employee** who does hands-on work, or pure allocation?
2. **Does the Admin tier touch delivery at all,** or strictly back office?
