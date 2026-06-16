# Employee activity tracking: strategy vs your current app

## Is “what you are doing” the right direction?

**Yes, as a pattern:** a small **per-PC agent** that measures **foreground time**, **optional coarse input activity** (clicks or idle), and **occasional process events** is a standard way to answer “who is using what and roughly how much,” without turning the database into a firehose.

**Not perfect as-is for a company product:** your current project (`stats_store.py`, `api_client.py`) is a solid **proof of concept**, but it is **session-only (RAM)**, **manual “Send to API”**, and posts a **full snapshot** each time. For many employees and 24/7 operation you want **automatic scheduled sync**, **durable queue on disk**, and **server-side aggregation** into narrow tables.

```mermaid
flowchart LR
  subgraph agent [Per_PC_agent]
    sample[Sampling_and_hooks]
    localAgg[Local_aggregates]
    queue[SQLite_outbox]
    sample --> localAgg --> queue
  end
  subgraph server [Backend]
    ingest[Batch_ingest_API]
    rollups[Merge_into_time_buckets]
    db[(DB)]
    ingest --> rollups --> db
  end
  queue -->|"HTTPS every N min"| ingest
```

## How to know *which employee* is which

- **Bind each install** to an identity: device enrollment token, or login to your IdP (Microsoft Entra / Google) inside the agent, or **machine certificate + admin mapping** (IT assigns PC serial to employee).
- Every payload must include stable **`employee_id`** (or `user_principal_name`) + **`device_id`** + **`client_version`** + wall-clock **interval** the metrics cover (e.g. `window_start`, `window_end` UTC).

Without this, the server cannot attribute activity reliably.

## How to keep CPU load low (agent)

- Keep **polling** for foreground (you already use a small interval in `config.py` via `FOCUS_POLL_SECONDS`) — avoid sub-100ms loops.
- **Aggregate on the client** into buckets you already lean toward: seconds per **exe path** / app name, not a DB row per poll.
- **Do not** log full window titles to the server if you want privacy and smaller payloads; or **hash/truncate** titles, or only send titles for an allowlist of apps (policy decision).
- **Clicks:** totals and rates are enough for “active vs idle”; avoid storing every click as its own row.

## How to keep database load low (server)

**Core rule:** the database should mostly store **pre-aggregated intervals**, not raw streams.

- **Ingest API** accepts **batches** (e.g. 5–15 minute windows): one HTTP POST with `{ employee_id, device_id, interval_start, interval_end, focus_seconds_by_app: { ... } }`.
- **Write path:** single transaction per batch: `INSERT` into a **staging** table or direct **`UPSERT`** into **`daily_app_usage`** keyed by `(employee_id, date, app_key)` incrementing seconds — **one row update per app per day** (or per hour if you need finer dashboards).
- **Optional:** push raw batches to **object storage** (S3/Blob) for audit, and only **materialize rollups** asynchronously — even lighter on the primary DB.
- **Retention:** roll old detail into weekly/monthly summaries and **delete** fine-grained rows after N days.

This yields **O(employees × apps × days)** rows, not **O(events)**.

## How to know “is working right now” vs “was active today”

- **Heartbeat:** agent sends a lightweight ping every few minutes with **last_input_ts** or **last_foreground_change_ts** and **idle_seconds** if you add idle detection.
- **Dashboard logic:** “online” = heartbeat in last 5–10 minutes; “active” = non-idle or foreground not screensaver/lock.

## Gaps to close vs your current codebase

| Area | Today | Production-oriented change |
|------|--------|---------------------------|
| Data durability | In-memory only | **SQLite** (or local file) outbox + retry on failure |
| Sync | Manual button | **Timer** (e.g. every 5–15 min) + on shutdown flush |
| Payload | Full cumulative snapshot | **Delta per interval** or idempotent **window** with server merge |
| Identity | Generic API key | **Per-user or per-device token** mapped to employee |
| Tampering | User can quit agent | Policy + **Windows service** mode, optional MDM deployment, integrity checks (proportionate to risk) |

## Legal and workplace reality (non-optional)

Employee monitoring is **regulated** in many places (notice, consent, proportionality, works council, union rules). Treat **technical design** and **HR/legal signoff** as one workstream: define **what you collect**, **who can see it**, and **retention** before scaling.

## Recommendation

- **Keep** the agent approach (Windows foreground + coarse activity + batched metrics).
- **Change** the pipeline to: **local aggregate → periodic batch → server upsert into bucketed tables**, not continuous raw event inserts.
- **Add** identity, scheduling, persistence, and a clear **data minimization** policy (especially window titles and keystrokes — avoid keylogging unless strictly necessary and legally cleared).

If you later specify backend (e.g. Postgres + FastAPI) and whether PCs are **Entra-joined**, the same plan maps cleanly to concrete tables and one ingest endpoint.

---

## Implementation checklist (from plan todos)

1. **Identity model** — Define employee/device identity: Entra login vs enrollment token vs IT-mapped device IDs.
2. **Local outbox** — Add SQLite (or similar) outbox: store time-window aggregates, retry failed uploads.
3. **Batch ingest** — Design ingest API: 5–15 min windows, batch JSON, idempotent keys (employee, device, interval).
4. **DB rollups** — Model DB as upserted buckets (e.g. `daily_app_usage`) not per-poll rows; set retention/archival.
5. **Agent service** — Plan deployment as optional Windows service + policy; document tamper/limitations.
6. **Legal / privacy** — Align collection fields (titles, clicks) with legal review; minimize sensitive fields.
