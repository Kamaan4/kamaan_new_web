# kamaan-mcp-server

Unified **MCP server** for the Kamaan Solutions ops platform. It exposes the
Billing/Ops API to a Claude chat so you can run your team and business in natural
language — **people & EMS, messaging, CRM, clients, and billing** — through one
scoped service account.

This is the **Claude control layer** described in [`../docs/SITEMAP.md`](../docs/SITEMAP.md).

---

## What it can do (52 tools)

| Domain | Examples |
|---|---|
| **People & teams** | list colleagues/team, create user, assign custom role, create team, add member |
| **EMS** | team pulse overview, employee profiles, shifts (CRUD), calendar reminders |
| **Hiring** | requisitions, candidates, move candidates through stages |
| **Monitoring** | Employee-Agent devices, activity (focus time/keystrokes), screenshot metadata |
| **Messaging** | read/post group chat, read/send DMs, notifications, task-assigned alerts |
| **CRM** | list/create/update/delete contacts |
| **Sales cockpit** | overview, search leads, full lead profile, cross-check emails/phones already known, update stage and follow-up, log calls and notes, import a lead file from disk, export all leads to a file |
| **Clients** | list/search, detail, overview, create, set status, delete |
| **Billing** | finance dashboard, invoices (list/get/create draft/finalize/mark-paid), quotes, products |

### Action safety — risk tiers

Every tool is tagged with a risk tier, matching your "auto low-risk, confirm
high-risk" policy:

- **read** → safe, runs freely (`readOnlyHint`).
- **low** → writes that are easy to undo (assign role, create shift, add contact) — run freely.
- **high** → outward or irreversible (post to all-company chat, send a DM, finalize/mark-paid an
  invoice, delete anything, create a login). These are **confirm-gated**: calling them without
  `confirm: true` performs **no action** and returns a preview. The model must surface it to you
  and re-call with `confirm: true`.

This gate is structural (server-side), so it holds regardless of which client UI is used.

---

## Online connector (recommended): any device, no install

The same tools run on the live site at **`https://kamaansolutions.com/mcp`**
(`src/http.ts`, started by `npm run render:start` next to the other services).
Add it once in **claude.ai → Settings → Connectors → Add custom connector** with that
address. Claude then opens a Kamaan "Connect Claude" page where you sign in with your
own Ops email and password, and it works in Claude on the web, desktop and phone.

- **No shared password.** Each person signs in as themselves; Claude acts with that
  account's Ops permissions. Only `OWNER` and `ADMIN` accounts may connect.
- **Sign-in server** lives in the Ops API: `kamaan_ops/server/src/mcp-oauth.ts`
  (OAuth 2.1 + PKCE via the MCP SDK). Access tokens last 1 hour; refresh tokens last
  90 days, are stored only as hashes, rotate on every use, and reusing an old one
  cancels the sign-in. Only Claude's own return addresses (and loopback, for
  Claude Code) can register.
- **Gateway** (`gateway.cjs`) forwards `/mcp` to this server and the OAuth paths
  (`/.well-known/oauth-*`, `/authorize`, `/token`, `/register`, `/revoke`,
  `/oauth/approve`) to the Ops API.
- **Full ad account control:** `kamaan_google_ads_query` (any GAQL read), `kamaan_google_ads_change`
  (any create / edit / remove via GoogleAdsService.Mutate), `kamaan_google_ads_keyword_ideas`,
  `kamaan_google_ads_diagnostics`, `kamaan_meta_ads_read` / `kamaan_meta_ads_change` (Marketing API),
  `kamaan_upload_ad_image`, `kamaan_analytics_report` (GA4) and `kamaan_search_console_query`.
  **Standing rule, enforced in Ops (`kamaan_ops/server/src/cs-ads-control.ts`): Claude never makes a campaign
  go live.** Campaigns are created paused and can't be switched on; ad groups / ad sets and ads can be switched
  on only inside a paused campaign; a running campaign's schedule can't be moved; there is no resume tool.
  Removals need an explicit confirm, budgets are checked against the client's cap, only accounts linked to the
  client can be touched, account / billing / access changes are impossible, and every change is logged.
- **Not available online:** `kamaan_sales_import_file` / `kamaan_sales_export_file`
  (they read and write files on the machine running the server, which online would
  be the web server). Use the local setup below for those.
- **Config:** `MCP_PUBLIC_URL` (default `https://kamaansolutions.com` in production; must
  match in Ops and here), `MCP_HTTP_PORT` (4101), `KAMAAN_API_URL` (`http://127.0.0.1:4001`).

## Local setup (stdio)

### 1. Create the scoped "Claude" service account

In the ops platform, create a dedicated user for Claude (don't reuse your own login):

- **Email/password** you'll put in the MCP config below.
- **Role**: choose based on how much you want Claude to reach.
  - `ADMIN` — needed for full team management. Several endpoints (view all users,
    create users, **all Employee-Agent monitoring**, EMS overview) are hard-gated to
    `OWNER`/`ADMIN` in the API, so monitoring + user management require this.
  - `USER` + a **custom role** (Settings → Roles & Permissions) — tighter scope. Grant only
    the permission keys you want (`clients.*`, `crm.*`, `quotes.*`, `invoices.*`, `tasks.*`,
    `ems.view`…). Note: the OWNER/ADMIN-gated endpoints above will return 403 for a plain USER.

  **Recommended:** `ADMIN` role, treated as an auditable, separate identity. You still get
  scoping two ways — it's a distinct account you can disable/rotate at any time, and the MCP's
  high-risk confirm-gate sits on top regardless of role.

### 2. Configure & build

```bash
cd kamaan-mcp
npm install
npm run build
cp .env.example .env   # then edit
```

Set in `.env` (or directly in the MCP client config):

- `KAMAAN_API_URL` — origin of the billing API. Local: `http://localhost:4000`.
  Through the gateway / prod: `https://your-domain.com/kamaan_ops`.
- `KAMAAN_SERVICE_EMAIL` + `KAMAAN_SERVICE_PASSWORD` — the account from step 1
  (the MCP logs in and refreshes the 7-day JWT automatically), **or**
- `KAMAAN_SERVICE_TOKEN` — a pre-issued JWT (takes precedence; no auto-refresh).

### 3. Register with Claude

**Claude Code** (`.mcp.json` in your project, or `claude mcp add`):

```json
{
  "mcpServers": {
    "kamaan": {
      "command": "node",
      "args": ["E:/aubi_github/kamaan_new_web/kamaan-mcp/dist/index.js"],
      "env": {
        "KAMAAN_API_URL": "http://localhost:4000",
        "KAMAAN_SERVICE_EMAIL": "claude@your-company.com",
        "KAMAAN_SERVICE_PASSWORD": "..."
      }
    }
  }
}
```

**Claude Desktop** (`claude_desktop_config.json`): same `mcpServers` block.

Then restart the client. Try: *"Give me the EMS overview"*, *"Who's on shift this week?"*,
*"List open requisitions"*, *"Draft an invoice for client X"*.

---

## Develop

```bash
npm run dev     # tsx watch
npm run build   # tsc → dist/
```

Quick protocol check (lists all tools) without a live backend:

```bash
KAMAAN_SERVICE_TOKEN=dummy printf '%s\n' \
 '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"x","version":"0"}}}' \
 '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
 '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' | node dist/index.js
```

---

## ⚠️ Known gap: Tasks / Kanban have no backend yet

Your **"All Tasks" board is stored in browser `localStorage` only**
(`home:allTasks:kanban:v2` in `kamaan_ops/web`), not in the database. The
`home-spaces` table persists only *sharing config* for the built-in board, with an
empty payload. **No server — and therefore no MCP — can read or write those tasks.**

So task management (your #1 goal) is **not** in this v1. What *is* possible today:
`kamaan_notify_task_assigned` (the assignment notification is backend-backed).

**To make tasks chat-controllable**, the platform needs a real tasks API:

1. Add a `Task` model in Prisma (title, status, assigneeUserId, dueDate, priority, tags,
   description, companyId…) — mirror the `AllTaskCard` shape in `AllTasksBoard.tsx`.
2. Add CRUD endpoints (`/api/tasks`) with the existing `tasks.*` permission keys.
3. Migrate `AllTasksBoard` to read/write the API instead of `localStorage`.
4. Add `kamaan_list_tasks` / `create` / `update` / `assign` / `move` tools here.

That's the recommended immediate next step — see `../docs/SITEMAP.md`.

## Roadmap

Future tool domains to add (read/analytics-first): `meta_ads_*`, `ga4_*`,
`search_console_*`, `google_ads_*`.
