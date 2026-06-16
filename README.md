# Kamaan — repository map

This repo holds **several projects that run together as one website + ops platform**.
This page explains what every top-level folder is, so the layout is easy to follow.
Nothing here changes how the site looks — it's just a guide.

## The live website (the public Kamaan site)

| Folder / file | What it is |
|---|---|
| `frontend/` | The **live website** — the React app visitors see. This is the main front end. |
| `server/` | The website's **content API** (blog, case studies, bookings, admin login). |
| `css/` | Stylesheets the live site loads (brand tokens, page styles). **Load-bearing — don't move.** |
| `js/` | Small scripts the live site loads at runtime (case-study, spotlight, admin). **Load-bearing.** |
| `media/` | Images and video served on the site at `/media/`. |
| `admin.html` | The **legacy admin dashboard** (still live; the React app links to it). |
| `sql/` | Database table definitions for the website (blogs, case studies, etc.). |

## The glue that runs & deploys everything

| File | What it is |
|---|---|
| `gateway.cjs` | The traffic director in production — serves the site and routes `/api` and `/billing`. |
| `render.yaml` | Deploy recipe for Render (the host). |
| `render.env.example` | **Production env checklist** — every key to set in the Render dashboard (not a file to upload). |
| `package.json` | Top-level scripts that build and start all the pieces together. |
| `.htaccess` | Apache fallback rules (for Apache-style hosting). |

> ⚠️ The folder **names** above (`frontend`, `server`, `css`, `js`, `media`, `billing_system`)
> are written into `gateway.cjs`, `render.yaml`, `package.json`, and `frontend/vite.config.ts`.
> Renaming any of them requires updating those files too — otherwise the deploy breaks.

## Separate products in this repo

| Folder | What it is |
|---|---|
| `billing_system/` | A **separate internal product** — staff billing & operations. Contains its own server (`server/`), web app (`web/`), a Windows desktop tracker (`EmployeeAgent/`), and a Python agent (`application/`). Served on the site under `/billing`. |
| `kamaan-mcp/` | The **Claude control layer** — lets you run the business from a Claude chat. |

## Supporting files

| Folder / file | What it is |
|---|---|
| `docs/` | Written guides and reports (deploy notes, sitemap, roadmaps, dashboards). |
| `dev/` | One-off developer scripts (e.g. brand-palette generator). |
| `BRAND.md`, `BRAND-palette.png` | The official brand guide (colours, fonts). See also `css/brand-tokens.css`. |
| `CLAUDE.md` | Instructions for AI assistants working in this repo. |
| `_archive/` | **Old, unused code kept for reference only** — not part of the live site. Safe to ignore. See `_archive/README.md`. |

## Where things get built (not in git)

These are generated automatically and are intentionally **not** stored in git:
`dist/`, `*/dist/`, `*/build/`, `node_modules/`, `__pycache__/`, `bin/`, `obj/`.
