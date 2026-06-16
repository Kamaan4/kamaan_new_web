# Kamaan — repository map

This repo holds **two products** that run together on one public host, plus deploy glue at the root.

## Repo root

| Folder / file | What it is |
|---|---|
| `kamaan_web/` | **Public website** — React frontend, content API, SQL schemas, static media |
| `kamaan_ops/` | **Internal ops platform** — served under `/kamaan_ops` |
| `kamaan-mcp/` | Claude control layer (optional tooling) |
| `gateway.cjs` | Production traffic director — `kamaan_web/dist` + `/api` + `/kamaan_ops` |
| `render.yaml` | Render deploy blueprint |
| `package.json` | `npm run stack` (local dev) and `render:build` / `render:start` |

## Inside `kamaan_web/`

| Path | Role |
|---|---|
| `frontend/` | React SPA (includes `/admin` CMS) |
| `frontend/src/css/` | Page stylesheets (imported by Vite — not served as loose `/css/` files) |
| `frontend/public/media/` | Static marketing assets → copied to `dist/media/` on build |
| `server/` | Content API (`/api/...`) |
| `media/` | **Runtime admin uploads only** (writable; `.gitkeep` only in git). Static assets → `frontend/public/media/`. |
| `sql/` | Website DB table definitions |
| `dist/` | Vite build output (generated, gitignored) |
| `render.env.example` | Production env checklist for Render |

> ⚠️ Path names above are wired in `gateway.cjs`, root `package.json`, and `kamaan_web/frontend/vite.config.ts`. Renaming folders requires updating those files.

## Local dev

```bash
npm run stack
```

Opens the marketing site on Vite (default `:5173`), Kamaan API on `:3000`, ops on `:4000` / `:3001`.

Ops login (via Vite proxy): `http://localhost:5173/kamaan_ops/login`

## Generated (not in git)

`kamaan_web/dist/`, `kamaan_web/server/dist/`, `kamaan_ops/**/dist`, `kamaan_ops/web/build/`, `node_modules/`
