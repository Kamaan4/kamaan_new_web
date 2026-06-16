# Deploying the Kamaan platform to Render

One Render **web service** runs everything via `npm run render:start`:

```
Browser ──▶ Gateway (Render $PORT)
              ├── serves SPA from kamaan_web/dist (+ static /media from build)
              ├── /media (optional) ──▶ kamaan_web/media admin uploads
              ├── /api      ──▶ Kamaan content API   (127.0.0.1:3001)
              └── /billing  ──▶ Billing/Ops API      (127.0.0.1:4001)
                                  ▲
                       kamaan-mcp talks here:  KAMAAN_API_URL = https://<service>.onrender.com/billing
```

Both APIs share one Postgres database.

---

## 1. First-time deploy

> **Database:** This platform uses **Supabase** as its one and only database — there is **no
> Render-managed Postgres**. `render.yaml` declares no `databases:` block, and `DATABASE_URL`
> is set manually (see step 3). See [`INFRASTRUCTURE.md`](INFRASTRUCTURE.md) for the full picture.

1. Push this repo to GitHub/GitLab.
2. In Render: **New + → Blueprint**, select this repo. Render reads [`../render.yaml`](../render.yaml)
   and provisions:
   - the `kamaan` web service (build: `npm run render:build`, start: `npm run render:start`),
   - a 1 GB persistent disk mounted at `billing_system/server/uploads`,
   - generated secrets (`SESSION_SECRET`, `JWT_SECRET`, `ADMIN_API_TOKEN`).
3. Set **`DATABASE_URL`** manually on the web service to the **Supabase** connection string
   (Supabase → Project Settings → Database → Connection string / URI).
4. Deploy.
5. Set the **`FRONTEND_URL`** env var to the public URL (`https://www.kamaansolutions.com`),
   then redeploy. (Only used by billing Google-auth redirects — the app otherwise serves
   single-origin, so CORS is a non-issue.)

## 2. ⚠️ One-time shared-DB bootstrap (important)

Kamaan (raw SQL migrations) and billing (Prisma) share one database. On a brand-new DB,
billing's `prisma migrate deploy` can fail with **P3005** ("database schema is not empty")
if Kamaan's tables get created first and Prisma has no migration history to baseline against.

If the **first** deploy's logs show `P3005` from `[billing] Running prisma migrate deploy…`,
open the service's **Shell** in Render and run once:

```bash
cd billing_system/server
npm run prisma:bootstrap-shared-db -- --yes
npm run prisma:deploy
```

Then trigger a redeploy. Subsequent deploys migrate normally on startup (no manual step).
Back up the DB first if it already holds data.

## 3. Required / notable env vars

| Var | Source | Notes |
|---|---|---|
| `DATABASE_URL` | **you set** | the Supabase connection string (single source of truth) |
| `SESSION_SECRET`, `JWT_SECRET`, `ADMIN_API_TOKEN` | generated | stable across deploys |
| `NODE_ENV=production` | set | triggers startup migrations on both APIs |
| `TRUST_PROXY=1`, `SESSION_COOKIE_SECURE=1` | set | correct behaviour behind Render's proxy |
| `FRONTEND_URL` | **you set** | your public URL, after first deploy |
| `GOOGLE_CLIENT_ID(S)` | optional | leave blank to disable Google login |
| `PORT` | Render | the gateway binds it automatically; do **not** set it yourself |

## 4. Health checks

- Gateway: `GET /healthz` → `{ "ok": true }` (this is the service health check path).
- DB: `GET /healthz/db` (proxied to Kamaan) → confirms DB + admin user + session table.
- Billing: `GET /billing/health` → `{ "status": "ok", "db": "connected", "emsTables": true }`.

## 5. Point kamaan-mcp at the deployment

On each machine (laptop + desktop), set in the MCP config:

```
KAMAAN_API_URL=https://<service>.onrender.com/billing
```

The MCP appends `/api/...`; the gateway strips `/billing` and forwards to the billing API.
Use the same service-account login on both machines. See [`../kamaan-mcp/README.md`](../kamaan-mcp/README.md).

---

## Known limitation: Kamaan media uploads

The persistent disk covers **billing** uploads (screenshots, logos, attachments). Kamaan's
admin uploads (works/blog images via `/admin`) write to **`kamaan_web/media/`** (`MEDIA_ROOT`),
which is **ephemeral** on Render. Static marketing assets live in **`kamaan_web/frontend/public/media/`**
and are baked into **`kamaan_web/dist/media/`** on build. Render allows only one disk per service;
the durable fix is Supabase Storage (or S3/R2) for admin uploads.
