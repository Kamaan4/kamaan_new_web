# Role ladder — who can see and change what

This is the foundation document for the "one engine, three doors" plan. The upper
admin controls the whole client-delivery system by setting these rules; every other
door (client portal, employee task center) inherits from here.

There are **four tiers**. The first three are *internal* (Kamaan staff) and are driven
by the existing permission checklist. The fourth — **Client** — is *external* and works
differently (see the note at the bottom).

---

## The four tiers

| Tier | Maps to today | In one line |
|---|---|---|
| **1. Upper Admin** | `OWNER` | Owns the whole system. Sets the rules everyone else inherits. |
| **2. Manager** | `ADMIN` / custom role | Runs delivery day-to-day. Broad access, but cannot change roles or owner-only finance. |
| **3. Employee** | `USER` + custom role | Scoped to their own assigned work — their tasks, their clients, their shifts. |
| **4. Client** | *(does not exist yet)* | An outsider who sees **only their own records**. New build for the portal. |

---

## Who can see / who can change

Legend: **Full** = see + change · **View** = see only · **Own** = only their own records · **—** = no access

| Delivery object | Upper Admin | Manager | Employee | Client |
|---|---|---|---|---|
| Client profile & detail | Full | Full | Assigned only | Own |
| Internal notes on a client | Full | Full | View | — |
| CRM pipeline & deals | Full | Full | Assigned only | — |
| Quotes | Full | Full | View | Own (view) |
| Invoices & payments | Full | Full | View | Own (view + pay) |
| Products catalog | Full | Full | View | — |
| Bank accounts | Full | Manager-set | — | — |
| Tasks / projects | Full | Full | Assigned only | Own project status |
| Team chat & direct messages | Full | Full | Their teams | — |
| EMS — shifts & calendar | Full | Full | Own shifts | — |
| EMS — hiring | Full | Full | — | — |
| EMS — supervise / agent activity | Full | Owner-granted | — | — |
| User accounts | Full | — | — | — |
| Roles & permissions | Full | — | — | — |
| Company settings | Full | — | — | — |

---

## How this maps to the existing permission keys

The three internal tiers are just **bundles** of the keys already in
`billing_system/server/src/permission-catalog.ts`:

- **Upper Admin** = every key, including the owner-only ones:
  `admin.users`, `admin.roles`, `settings.company`, `ems.supervise`.
- **Manager** = everything *except* the four owner-only keys above.
- **Employee** = the "do my work" keys, scoped to assignment:
  `tasks.view`, `tasks.kanban`, `tasks.chat`, `clients.view`, `crm.view`,
  `ems.view` — but **not** create/delete/manage on money or people.

So tiers 1–3 need **no new database concepts** — just three saved role presets.

---

## The one new thing: the Client tier

A Client is **not** a checklist user. Notice every internal key is a yes/no switch
("can you view clients?"). A client needs a different rule: "you can view clients —
but the query is automatically filtered to *your* client record only."

That means the client portal needs two things the system doesn't have yet:

1. An **external user type** that lives outside the `OWNER / ADMIN / USER` enum, so a
   client login can never accidentally inherit staff permissions.
2. **Row-level scoping** — every request from a client is silently filtered to
   "where client_id = you." This is the safety mechanism, not a checklist.

This is why, in the build order, the client portal is the genuinely new construction —
and why we harden the admin (tiers 1–3) first, before opening an outside door.

---

## Decisions still yours to make

1. **Manager vs Employee line on money** — should a Manager be able to *send* invoices,
   or only draft them for an Upper Admin to send?
2. **"Assigned only" definition** — is an employee assigned to a *client*, or to
   individual *tasks*? (This decides how scoping works for tier 3.)
3. **Client self-service on invoices** — view only, or view + pay online?
