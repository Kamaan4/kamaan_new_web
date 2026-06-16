---
name: Employee agent EXE plan
overview: Position the Windows EXE as an EMS-linked extension of this monorepo—same [server](server) API and DB—syncing telemetry into models consumed by EMS employee views ([web](web) Supervise / future per-employee activity tabs), plus Google-based identity, screenshots, shifts, and low-resource operation.
todos:
  - id: ems-ui-activity-apis
    content: Add authenticated EMS APIs + web UI to show agent data per User (devices, activity timeline, screenshots) joined from TrackedDevice/EmployeeActivity
    status: completed
  - id: google-auth-accounts
    content: Add Google OAuth for web signup/login and agent sign-in; link TrackedDevice to User (userId); keep externalDeviceId as non-secret machine metadata only
    status: completed
  - id: wire-agent-auth
    content: Agent obtains token via Google login (or Google + device registration), DPAPI token store, heartbeat + batched activity sync; deprecate UUID-as-identity pairing UX
    status: completed
  - id: keyboard-aggregates
    content: Add pynput key counter-only monitor and stats_window payloads (no key content)
    status: completed
  - id: server-config-uploads
    content: Add GET /api/agent/config (shifts, intervals) and screenshot upload (multipart or presigned) + DB/storage for blobs
    status: completed
  - id: shift-scheduler
    content: Implement local shift state machine + auto timer start/stop with offline reconcile
    status: completed
  - id: perf-eco-mode
    content: SQLite outbox, adaptive screenshot interval, tunable focus poll, PyInstaller packaging tests
    status: completed
isProject: false
---

# Employee tracking EXE: architecture and build plan

## Master execution checklist (step-by-step)

Work top to bottom within each phase; later steps assume earlier ones.

### Phase A — Foundation (identity and data model)

1. **Prisma / User model** — Add Google OAuth fields (e.g. `googleSub`, optional `passwordHash` for migration); migrate DB.
2. **Web auth** — “Continue with Google” on signup/login; map Google account to `User` + `companyId`; keep existing email/password path if needed.
3. **TrackedDevice.userId** — Add nullable `userId` FK to `User`; backfill strategy for existing devices (manual or re-pair).
4. **Agent registration API** — `POST` endpoint: validate Google ID token (or OAuth code exchange) + company proof (pairing code / invite); mint agent token; upsert `TrackedDevice` with `userId` set; return plain token once.
5. **Legal / UX copy** — First-run notice in EXE + web: what is collected; link to policy (align with counsel).

### Phase B — Agent client (sync and security)

6. **Config** — Production `API_BASE_URL` (HTTPS only); no secrets in repo.
7. **Google sign-in in EXE** — System browser or embedded PKCE; call registration endpoint; receive agent token.
8. **Token storage** — Persist agent token with Windows DPAPI (or keyring); load on startup.
9. **Replace [api_client.py](application/api_client.py)** — All ingest via `Authorization: Bearer <agent_token>` to `/api/agent/*`.
10. **Heartbeat** — Periodic `/api/agent/heartbeat` with `appVersion`, `machineName`.
11. **Outbox** — SQLite (or equivalent) queue for failed uploads; single worker; backoff.
12. **Batched activity** — `stats_window` (and similar) with `startedAt`/`endedAt`; not one request per event.

### Phase C — Capture features

13. **Keyboard monitor** — pynput counts only; extend [stats_store.py](application/stats_store.py); verify no key content in payloads.
14. **Mouse / focus / process** — Keep or tune existing monitors; align payloads with batched windows.
15. **Shift scheduler** — Local state machine; optional server `GET /api/agent/config` for schedule + feature flags.
16. **Screenshots** — Capture, resize, JPEG; server **multipart or presigned upload** + DB row for metadata (avoid 5 MB JSON body limit).
17. **Eco mode** — Tunable focus poll; adaptive screenshot interval; tray-only startup option.

### Phase D — EMS integration (main web)

18. **Authorization helpers** — Server: given JWT user, allow read if `sub === targetUserId` OR user is `OWNER`/`ADMIN` OR user is `managerUserId` on target’s [EmsEmployeeProfile](server/prisma/schema.prisma).
19. **Read APIs** — e.g. devices list, activity range query, screenshot list for `userId` (same company).
20. **Web routes + UI** — From [EmsSupervise.tsx](web/src/pages/EmsSupervise.tsx) (or new page): per-employee **Activity / devices / screenshots**; employee self-view uses same components with `userId = self`.
21. **Multi-device UX** — If multiple `TrackedDevice` per user, show device picker or aggregated timeline without double-counting metrics.

### Phase E — Ship

22. **PyInstaller** — Build EXE; test clean VM; document VC++ prerequisites.
23. **Code signing** — Sign binary for fewer SmartScreen/AV false positives.
24. **Observability** — Stale `lastSeenAt` visibility for admins (Overview widget or report).
25. **Versioning** — Heartbeat sends version; server can warn or block ancient agents.

---

## Success rubric (how you know you are done)

Score each row **Pass**, **Partial**, or **Fail** at milestone reviews. **Pass** = shippable for that dimension; **Partial** = works but gaps documented; **Fail** = not acceptable for production.

- **Identity and tenancy**
  - **Pass:** Employees authenticate with Google; devices bind to `User` + `companyId` via invite/code; no orphan cross-tenant access.
  - **Partial:** Google works; edge cases (invite expiry, duplicate device) handled only manually.
  - **Fail:** Machine UUID or shared secret alone grants access; or any user can read another company’s data.

- **Agent security**
  - **Pass:** Agent token stored with DPAPI; HTTPS-only; tokens never logged server-side in plain form.
  - **Partial:** Token in DPAPI but no rotation story; HTTP allowed in dev only with explicit flag.
  - **Fail:** Token in plain config file or screenshots of payloads contain secrets.

- **Data minimization (keyboard)**
  - **Pass:** Only aggregate key counts (or coarse categories); verified by code review and sample payloads.
  - **Partial:** Counts only but window titles or strings leak in another field.
  - **Fail:** Key content, passwords, or typed text captured.

- **Reliability and offline**
  - **Pass:** Outbox drains after outage; no silent data loss without user-visible error; clock skew documented.
  - **Partial:** Small queues only; large offline windows untested.
  - **Fail:** Activity lost on restart or network blip with no retry.

- **Screenshots**
  - **Pass:** Upload path avoids JSON size limits; images viewable in EMS for authorized roles; retention policy documented.
  - **Partial:** Upload works; retention manual; no purge job.
  - **Fail:** 413/errors in production; or screenshots not tied to `userId`/device.

- **EMS access control**
  - **Pass:** Managers see only direct reports; admins see company; employee sees self only; automated tests or checklist for forbidden cross-read.
  - **Partial:** Correct for main paths; edge roles untested.
  - **Fail:** Any JWT user can open another employee’s screenshots.

- **Performance (low-spec)**
  - **Pass:** Eco profile tested on target min hardware; CPU idle acceptable; screenshot cadence adapts under load.
  - **Partial:** Works on dev machines only; min spec not validated.
  - **Fail:** Fan always on, UI frozen, or OOM during normal screenshot cadence.

- **Operational readiness**
  - **Pass:** Signed EXE; update or redeploy path documented; stale agent / dead device visible to admins.
  - **Partial:** Unsigned build; IT runbook missing.
  - **Fail:** No version in heartbeat; cannot tell which builds are in the field.

- **Legal and notice**
  - **Pass:** Notice and purpose match deployed behavior; retention and access described; counsel sign-off where required.
  - **Partial:** Generic terms only; jurisdiction not reviewed.
  - **Fail:** Covert install or no notice while screenshots + keys are collected.

---

## What you already have (use it)

- **Backend**: [server/src/employee-agent.ts](server/src/employee-agent.ts) — pairing codes, per-device token (stored hashed server-side), `POST /api/agent/pair`, `POST /api/agent/heartbeat`, `POST /api/agent/activity` with flexible `type` + JSON `payload`, and [EmployeeActivity](server/prisma/schema.prisma) rows keyed by `deviceId`.
- **Desktop prototype**: [application/main.py](application/main.py) — [click_monitor.py](application/click_monitor.py) (pynput mouse), [focus_monitor.py](application/focus_monitor.py), [process_monitor.py](application/process_monitor.py), [stats_store.py](application/stats_store.py). Packaging note already references PyInstaller.
- **Gap**: [application/api_client.py](application/api_client.py) posts to a generic `/activity` with `API_KEY`; it should be replaced or extended to use **`Authorization: Bearer <agent_token>`** against `/api/agent/*` after the employee has authenticated (see **Identity** below).
- **EMS (main web product)**: [server/src/ems.ts](server/src/ems.ts) serves `/ems/profiles`, shifts, calendar, hiring; [web/src/pages/EmsSupervise.tsx](web/src/pages/EmsSupervise.tsx) lists company users with [EmsEmployeeProfile](server/prisma/schema.prisma). Agent data is not yet first-class in those screens—plan below wires it in.

---

## Extension app vs main web: one system

The desktop tracker is **not** a separate SaaS or database. It is a **client** of the same backend as [web](web):

| Piece | Role |
|--------|------|
| **[web](web)** | Main product UI; EMS workspace (Overview, Supervise, Shift, Calendar, Hiring). Managers use **JWT session** (existing [auth](server/src/auth.ts)). |
| **[server](server)** | Single API host: human auth on `/api/auth/*`, EMS on `/api/ems/*`, agent ingest on `/api/agent/*`. One PostgreSQL schema. |
| **Python EXE** | Distributed to employees; uses **agent token** + optional Google sign-in; pushes heartbeats, `EmployeeActivity`, screenshots metadata. |

**Linking to “relevant employee tabs”:** EMS already centers on **`User`** (and optional `EmsEmployeeProfile`). Once `TrackedDevice.userId` is set, every activity row is attributable to that employee. The web work is to **surface** the same rows in EMS:

- **Supervise** ([EmsSupervise.tsx](web/src/pages/EmsSupervise.tsx)): add a row action or detail drawer—**“Activity / devices”**—or link to `/app/ems/supervise/:userId/activity` (route to add).
- **Optional**: an **EMS Overview** widget (“online agents”, “last activity”) aggregating `lastSeenAt` from devices by user.
- **Shift / calendar**: can stay schedule-only, or overlay “tracked time” vs `EmsShiftAssignment` once you define merge rules.

**New read APIs (JWT, `requireAuth`, same company):** e.g. `GET /api/ems/users/:userId/agent-devices`, `GET /api/ems/users/:userId/activity?from=&to=`, `GET /api/ems/users/:userId/screenshots?...`—implemented in [ems.ts](server/src/ems.ts) or a small `ems-agent-read.ts` router mounted under `/api`. Reuse patterns from [employee-agent.ts](server/src/employee-agent.ts) for query shapes but **never** expose agent tokens to the browser.

```mermaid
flowchart TB
  subgraph clients [Clients]
    Browser[Web_EMS_Browser]
    EXE[Desktop_agent_EXE]
  end
  subgraph api [Single_API_server]
    JWT[JWT_routes_ems]
    Agent[Agent_token_routes]
  end
  subgraph data [PostgreSQL]
    UserT[(User)]
    Prof[(EmsEmployeeProfile)]
    Dev[(TrackedDevice)]
    Act[(EmployeeActivity)]
  end
  Browser -->|Bearer_JWT| JWT
  EXE -->|Bearer_agent_token| Agent
  JWT --> UserT
  JWT --> Act
  Agent --> Dev
  Agent --> Act
  UserT --> Prof
  Dev -->|userId| UserT
  Act -->|deviceId| Dev
```

---

## Clarified decisions (access control)

These choices drive EMS API authorization and UI:

- **Who sees telemetry:** **Company admins plus line managers**, scoped so a manager only sees **direct reports** (use [EmsEmployeeProfile.managerUserId](server/prisma/schema.prisma) / org hierarchy). Admins (`OWNER`/`ADMIN`) retain company-wide access.
- **Employee self-view:** The **monitored user may open the web app and see the same agent-derived views** (activity, devices, screenshots) as applied to their own `userId`—full transparency. Implementation: JWT `sub` must match `userId` **or** caller must be admin/manager of that user; never allow cross-employee reads.

---

## Open questions to resolve before or during build

The following are not fully specified in the plan; decide when you implement or with counsel:

- **Jurisdiction and notice:** Employment-monitoring laws vary by country/state; written notice, works-council rules, and consent artifacts may be required. Product copy and “first run” flows should match legal advice.
- **Retention and deletion:** Default retention for `EmployeeActivity` rows and screenshots; **right to erasure** (GDPR-style) and whether ex-employees’ data is purged on termination.
- **Personal / break time:** Whether the agent pauses off-shift only, or also supports an explicit **“pause monitoring”** (and if managers can disable that).
- **Screenshot sensitivity:** Whether to **blur** secondary monitors, mask known password-manager regions, or skip capture when certain apps are focused (higher engineering cost).
- **Corporate networks:** Proxies and TLS inspection may break pinning or OAuth redirects; may need configurable proxy or relaxed pinning for enterprise.
- **Fleet deployment:** MDM/SCCM silent install vs employee download; affects pairing UX and update channel.

---

## Identity: Gmail / Google sign-in (accounts are people, not PCs)

**Goal:** Account creation and login use **Google (Gmail) OAuth**, not “the computer’s UUID.” A machine id may still exist for **telemetry and multi-device** (“this is laptop #2”), but it must **never** be the primary credential.

**Current model:** [server/src/employee-agent.ts](server/src/employee-agent.ts) pairs with a **pairing code** + `externalDeviceId` (often a hardware UUID). That is fine as a **device fingerprint**, not as the employee’s identity.

**Target model:**

1. **Web app ([User](server/prisma/schema.prisma))**  
   - Add **Google OAuth**: e.g. `googleSub` (stable Google user id) + optional `email` sync; make `passwordHash` optional for OAuth-only users, or use a separate `Account` / `OAuthIdentity` table.  
   - **Signup**: “Continue with Google” creates company + owner user (or joins via invite), same as typical SaaS.

2. **Desktop agent login**  
   - **Sign in with Google** using a **system browser** or embedded flow with **PKCE** (recommended for native apps).  
   - Agent receives either: (a) a **short-lived code** exchanged on your server for an **agent token**, or (b) your server validates the **Google ID token** and mints the agent token.  
   - Server creates or updates a **`TrackedDevice`** row: `userId` = that `User`, `externalDeviceId` = random install id or soft hardware id (for duplicate detection only), `authTokenHash` as today.

3. **Joining the right company**  
   - Do **not** let any Gmail automatically attach to a company. Use one of: **invite link / invite email**, **pairing code after Google sign-in** (code proves company), or **domain allowlist** (`@yourcompany.com`). The code ties the authenticated Google user to `companyId`.

4. **Schema direction**  
   - Add **`userId`** (nullable at first for migration) on `TrackedDevice` linking to `User`.  
   - `EmployeeActivity` already ties to `deviceId`; reports can join to **person** via `device.userId`.

```mermaid
sequenceDiagram
  participant Agent as Desktop_agent
  participant Google as Google_OAuth
  participant API as Your_API
  Agent->>Google: Sign_in_PKCE
  Google->>Agent: Auth_code_or_tokens
  Agent->>API: Exchange_code_plus_optional_pairing
  API->>API: Verify_Google_create_or_load_User
  API->>API: Bind_company_via_invite_or_code
  API->>Agent: Agent_token_plus_device_id
```

**Security note:** Store **Google refresh tokens** only if you need offline Gmail access (you usually **do not** for this use case). Prefer **server-issued agent tokens** for agent API calls; keep Google interaction to the login moment.

---

Treat the agent as three layers: **capture** (hooks/pollers) → **aggregate + queue** (disk-backed) → **sync** (batched HTTPS). That separation is what keeps low-spec PCs stable and makes security auditing easier.

```mermaid
flowchart LR
  subgraph capture [Capture]
    Mouse[Mouse listener]
    Keys[Key counter only]
    Focus[Focus sampler]
    Shot[Screenshot timer]
  end
  subgraph local [Local]
    Agg[Aggregator]
    Queue[SQLite queue]
    Shift[Shift scheduler]
  end
  subgraph remote [Server]
    API["/api/agent/activity"]
    Blobs["Screenshots storage"]
  end
  Mouse --> Agg
  Keys --> Agg
  Focus --> Agg
  Shot --> Queue
  Agg --> Queue
  Shift --> Agg
  Queue --> API
  API --> Blobs
```

---

## Legal and policy (structural, not optional)

Employee monitoring is regulated and sensitive. Before rollout: **written notice**, **purpose limitation** (time + activity metrics you listed), **data retention**, and jurisdiction-specific rules (e.g. works councils, state privacy). Architecturally: show a **clear “monitoring active”** state in the tray/UI, document what is **not** collected (e.g. no key *content*), and allow **company-configured** policies from the server where possible.

---

## Security measures (client)

| Area | Recommendation |
|------|----------------|
| **Transport** | HTTPS only; reject plaintext `API_BASE_URL`. Optional certificate pinning for your production host (trade-off: breaks some corporate proxies). |
| **Secrets** | Store **agent token** (and any OAuth refresh material if unavoidable) with **Windows DPAPI** under the **signed-in Windows user** profile, not plain text in `config.py`. |
| **Integrity** | Code-sign the EXE; distribute updates over HTTPS; consider version checks via heartbeat. |
| **Minimize data** | **Keystrokes: counts only** via pynput `Listener(on_press=...)` incrementing counters—**do not** log characters, modifiers, or window titles in the key path. Mouse: keep current button aggregates. |
| **Screenshots** | Encrypt at rest in the outbound queue if you buffer to disk; purge after successful upload. |

---

## Security measures (server)

| Area | Recommendation |
|------|----------------|
| **Auth** | Keep using hashed agent tokens ([hashToken in employee-agent.ts](server/src/employee-agent.ts)); never log raw tokens. |
| **Upload size** | Express JSON limit is **5mb** ([server/src/index.ts](server/src/index.ts)). Full-screen JPEGs as base64 in `payload` will hit this quickly. **Plan a dedicated upload path**: e.g. `POST /api/agent/screenshot` with **multipart** or **presigned URL to object storage** (S3-compatible), then store metadata + URL in `EmployeeActivity` or a new `Screenshot` table. |
| **Shift rules** | Prefer **server as source of truth**: e.g. `GET /api/agent/config` (auth: device token) returns schedule, retention, screenshot interval, feature flags—so policies are not only client-side. |

---

## Features: concrete design choices

### 1) Time tracking + shift-based auto start/stop

- **Shift model**: recurring windows per weekday + timezone + optional grace minutes; support “active only during shift” vs “always on but tagged in/out of shift.”
- **Auto timer**: local scheduler wakes a small state machine: `Idle` → `ShiftPending` → `TrackingActive` → `Break` (if you add breaks later). On transition, enqueue activity rows: e.g. `type: "shift_start"`, `type: "timer_start"` with `startedAt`/`endedAt` as you already support in [employee-agent activity handler](server/src/employee-agent.ts).
- **Offline**: cache last-known shift config; if offline at shift start, start local timer and **reconcile** timestamps when back online (include `clientClockSkewMs` in payload if needed).

### 2) Keystrokes and mouse

- **Mouse**: keep [click_monitor.py](application/click_monitor.py) pattern (already efficient: event-driven).
- **Keyboard**: mirror that pattern with **global totals and maybe coarse categories** (e.g. printable vs non-printable) **without strings**. Avoid `on_release` work unless you need it; one counter per interval is enough for “activity level.”

### 3) Periodic screenshots

- Timer in a **dedicated low-priority thread**; capture with **mss** or **Pillow ImageGrab** (mss is often faster). Resize to max width (e.g. 1280px) and **JPEG quality ~60–70** before upload.
- **Frequency**: server-driven (e.g. every 5–15 min during shift, disabled off-shift if policy says so). **Skip** if workstation is locked (`WTSQueryUserToken` / session check) or display off, if you choose that policy.
- **Storage**: implement **multipart or object storage** as noted above; avoid giant JSON payloads.

### 4) Sync and reliability

- **Outbox pattern**: SQLite (or append-only JSONL) with rows: `id`, `kind`, `body`, `created_at`, `attempts`, `last_error`. Worker thread drains with exponential backoff.
- **Batching**: send **aggregated windows** every N minutes (e.g. mouse/keys/focus totals for interval) as one `type: "stats_window"` activity with `startedAt`/`endedAt`, not one HTTP request per click.
- **Heartbeat**: call `/api/agent/heartbeat` on an interval (e.g. 1–5 min) with app version; server already updates `lastSeenAt`.

Wire the client to real routes: base URL `https://your-host/api`, paths **`/agent/pair`** (optional if you move to “Google + invite only”) or **`/agent/register-device`** after OAuth, **`/agent/heartbeat`**, **`/agent/activity`** (and **`/agent/config`**, **`/agent/screenshot`**).

---

## Low-spec PC optimization

- **Event-driven** for mouse/keyboard; **avoid** tight loops. Keep [FOCUS_POLL_SECONDS](application/config.py) configurable; default **1.0s** on “eco” profile vs **0.5s** on “accurate.”
- **Single worker** for uploads; cap concurrent network jobs to **1**.
- **Adaptive screenshot**: lengthen interval under battery power or if last capture+upload took longer than threshold (signals a weak machine).
- **Memory**: downscale screenshots immediately; do not hold raw bitmaps in RAM.
- **CPU**: optional `psutil`/`os` check to pause non-critical work when CPU sustained high (still send heartbeats).
- **Startup**: tray-only mode + “start with Windows” optional; defer heavy imports where possible.

---

## Packaging as EXE

- **PyInstaller** (you already reference it in [main.py](application/main.py)): one-folder vs one-file (one-file is slower to start; one-folder is gentler on low-spec).
- Bundle **VC++ runtime** expectations and test on a clean Windows VM.
- Consider **Nuitka** later if you need harder obfuscation or smaller binaries (optional, not required for v1).

---

## Suggested implementation phases

1. **Google identity**: Web + API — Google OAuth signup/login; Prisma changes for OAuth users; optional `TrackedDevice.userId`; agent endpoint to **exchange OAuth session + company proof** for **agent token** (pairing code can remain as the company proof).
2. **Hardening sync**: Replace generic [api_client.py](application/api_client.py) with agent token auth + **Google sign-in** in the agent UI; DPAPI storage; heartbeat + batched `stats_window` activities.
3. **Keyboard aggregates**: New `key_monitor.py` + extend [stats_store.py](application/stats_store.py); document “no keylogging content.”
4. **Shift engine**: Server `GET /api/agent/config` + local scheduler + auto timer events.
5. **Screenshots**: Server upload endpoint + storage; client queue + JPEG pipeline.
6. **EMS integration**: Read APIs + [web](web) employee detail / Supervise extensions so managers see devices, activity windows, and screenshot history **per roster user** (same `userId` as EMS profile).
7. **Polish**: eco profiles, signed builds, update channel; optional EMS Overview tiles for fleet health.

---

## Risk note

Full **global keyboard hooks** may trigger AV/EDR scrutiny; **code signing**, narrow data collection, and transparent UX reduce friction. If deployment is enterprise-heavy, plan a short **allowlist** doc for IT.
