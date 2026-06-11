# The three-views matrix — Super Admin vs Employee vs Client

Companion to `ROLE-LADDER.md`. This lists every "thing" (object, feature, or screen)
in the system and what each of the three views gets.

**Legend**
- **Full** — see, create, edit, delete
- **Manage** — see + create/edit (no delete or no owner-only powers)
- **View** — read only
- **Own** — read only, but filtered to their own records
- **Assigned** — only the items they're assigned to
- **—** — no access
- 🆕 = needs new build (data link or surface doesn't exist yet)

---

## 1. Tasks & projects

| Thing | Super Admin | Employee | Client |
|---|---|---|---|
| Projects (Client → Project → Task) 🆕 | Full | Assigned | Own (status view) |
| Tasks | Full | Assigned | Own project's, read 🆕 |
| Subtasks | Full | Assigned | — |
| Task comments | Full | On assigned | — |
| Task attachments | Full | On assigned | View deliverables 🆕 |
| Dependencies (blocking / waiting-on) 🆕 | Full | View | — |
| Board / List / Calendar views 🆕 | All | Mine | My project only 🆕 |
| Project templates 🆕 | Full | — | — |

## 2. Time tracking

| Thing | Super Admin | Employee | Client |
|---|---|---|---|
| Start/stop timer on a task 🆕 | Full | Own | — |
| Timesheets | Full (everyone) | Own | — |
| Billable flag → feeds invoice 🆕 | Full | Set on own | — |

## 3. Clients & CRM

| Thing | Super Admin | Employee | Client |
|---|---|---|---|
| Client profile & detail | Full | Assigned (read) | Own |
| Internal notes on client | Full | View | — |
| CRM pipeline & deals | Full | Assigned | — |
| CRM contacts | Full | Assigned | — |
| Client activity log | Full | — | Own (curated) 🆕 |

## 4. Quotes, invoices & billing

| Thing | Super Admin | Employee | Client |
|---|---|---|---|
| Quotes | Full | View | Own — view + approve 🆕 |
| Invoices | Full | View | Own — view + pay 🆕 |
| Payments | Full | View | Make payment 🆕 |
| Billing plans | Full | — | Own (view) |
| Billable items | Full | — | — |
| Products catalog | Full | View | — |
| Bank accounts | Full | — | — |

## 5. Messaging & chat

| Thing | Super Admin | Employee | Client |
|---|---|---|---|
| Team / group chat | Full | Their teams | — |
| Direct messages (staff) | Full | Own threads | — |
| Client ↔ Kamaan messages 🆕 | Full (admin inbox) 🆕 | If assigned 🆕 | Own thread 🆕 |
| @mentions in comments 🆕 | Full | In assigned | — |

## 6. EMS (employee management)

| Thing | Super Admin | Employee | Client |
|---|---|---|---|
| Shifts | Full | Own | — |
| Calendar / reminders | Full | Own | — |
| Employee profile | Full | Own | — |
| Hiring (requisitions, candidates) | Full | — | — |
| Activity tracking & screenshots | View (one-way mirror) | captured, not shown | — |

## 7. Marketing

| Thing | Super Admin | Employee | Client |
|---|---|---|---|
| SEO (Search Console) | Full | — | — |
| Meta ads | Full | — | — |
| Google ads | Full | — | — |
| (Future) client-facing report 🆕 | Full | — | Own (read) 🆕 |

## 8. People, roles & settings

| Thing | Super Admin | Employee | Client |
|---|---|---|---|
| User accounts | Full | — | — |
| Roles & permissions | Full | — | — |
| Teams | Full | View own | — |
| Company settings | Full | — | — |
| My own profile/settings | Full | Own | Own |

## 9. Dashboard & notifications

| Thing | Super Admin | Employee | Client |
|---|---|---|---|
| Dashboard | Full company KPIs | "My day" (my tasks/shifts) | "My project + invoices" 🆕 |
| Notifications / inbox | All | Own | Own 🆕 |

---

## How to read this

- **Super Admin** = the un-scoped god view. Sees and governs every row. This is today's `/app`.
- **Employee** = the same objects, filtered to **Assigned / Own**. Lives in the same staff app, short menu.
- **Client** = a separate portal, filtered to **Own**, and only the rows that make sense to an outsider
  (projects status, quotes, invoices, messages, their account). Most client rows are read-only.

## Build dependency

Almost every 🆕 in the Client column depends on **one keystone**: the Project layer
(`Client → Project → Task`). Build that first and the client portal, the admin god-view of
"all work per client," and the ClickUp-style hierarchy all unlock together.
