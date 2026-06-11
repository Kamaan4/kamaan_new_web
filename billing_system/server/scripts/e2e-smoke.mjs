// End-to-end smoke test for the Project keystone.
// Boots a throwaway Postgres, runs migrations, starts the real server, and drives
// the admin / manager / employee / client flows over HTTP. No external DB touched.
import EmbeddedPostgres from "embedded-postgres";
import { execSync, spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "..");
const DB_PORT = 5433;
const DATABASE_URL = `postgresql://postgres:postgres@localhost:${DB_PORT}/kamaan_test`;
const API = "http://localhost:4000/api";

let pass = 0, fail = 0;
function check(name, cond, extra = "") {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}  ${extra}`); }
}

async function req(method, p, token, body) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${p}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null;
  try { json = await res.json(); } catch { /* 204 */ }
  return { status: res.status, json };
}

async function waitForHealth(ms = 30000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try { const r = await fetch("http://localhost:4000/health"); if (r.ok) return true; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

const pg = new EmbeddedPostgres({
  databaseDir: path.join(serverRoot, ".pgtest-data"),
  user: "postgres", password: "postgres", port: DB_PORT, persistent: false,
  // Force UTF-8 so migrations containing characters like "→" apply (Windows
  // initdb otherwise defaults to WIN1252). Matches the real UTF-8 Supabase DB.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

let server;
try {
  console.log("Starting embedded Postgres…");
  await pg.initialise();
  await pg.start();
  try { await pg.createDatabase("kamaan_test"); } catch { /* exists */ }

  console.log("Running migrations…");
  execSync("npx prisma migrate deploy", { cwd: serverRoot, env: { ...process.env, DATABASE_URL }, stdio: "inherit" });

  console.log("Starting server…");
  server = spawn("node", ["dist/index.js"], {
    cwd: serverRoot,
    env: { ...process.env, DATABASE_URL, JWT_SECRET: "e2e-secret", NODE_ENV: "development", SKIP_PRISMA_MIGRATE: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (d) => process.env.E2E_VERBOSE && process.stdout.write(`[srv] ${d}`));
  server.stderr.on("data", (d) => process.stderr.write(`[srv] ${d}`));

  if (!(await waitForHealth())) throw new Error("server did not become healthy");

  console.log("\n== Admin: signup + client + project ==");
  const signup = await req("POST", "/auth/signup", null, { name: "Aubi", email: "owner@test.com", password: "password123", companyName: "Kamaan Test" });
  check("owner signup returns token", !!signup.json?.token, JSON.stringify(signup.json));
  const staff = signup.json.token;

  const clientRes = await req("POST", "/clients", staff, { displayName: "Northside Co" });
  check("create client", clientRes.status === 201 && !!clientRes.json?.id, JSON.stringify(clientRes.json));
  const clientId = clientRes.json.id;

  const projRes = await req("POST", "/projects", staff, { name: "Website redesign", clientId });
  check("create project (progress 0)", projRes.status === 201 && projRes.json?.progress === 0, JSON.stringify(projRes.json));
  const projectId = projRes.json.id;

  console.log("\n== Manager/Employee: allocate + workflow ==");
  const taskRes = await req("POST", `/projects/${projectId}/tasks`, staff, { title: "Homepage hero", clientVisible: true });
  check("allocate task into project (TO DO)", taskRes.status === 201 && taskRes.json?.status === "TO DO", JSON.stringify(taskRes.json));
  const taskId = taskRes.json.id;

  const toProgress = await req("PATCH", `/tasks/${taskId}`, staff, { status: "IN PROGRESS" });
  check("employee moves task to IN PROGRESS", toProgress.json?.status === "IN PROGRESS", JSON.stringify(toProgress.json));

  const submit1 = await req("PATCH", `/tasks/${taskId}/submit`, staff);
  check("submit -> MANAGER REVIEW", submit1.json?.status === "MANAGER REVIEW", JSON.stringify(submit1.json));
  const submit2 = await req("PATCH", `/tasks/${taskId}/submit`, staff);
  check("submit -> SENT TO CLIENT (client-visible)", submit2.json?.status === "SENT TO CLIENT" && submit2.json?.clientVisible === true, JSON.stringify(submit2.json));

  console.log("\n== Provision client login ==");
  const puRes = await req("POST", `/clients/${clientId}/portal-users`, staff, { email: "client@northside.com", password: "clientpass1", name: "Nora" });
  check("create portal login", puRes.status === 201 && !!puRes.json?.id, JSON.stringify(puRes.json));

  console.log("\n== Client portal: login + review ==");
  const login = await req("POST", "/portal/login", null, { email: "client@northside.com", password: "clientpass1" });
  check("client login returns token", !!login.json?.token, JSON.stringify(login.json));
  const portal = login.json.token;

  const pProjects = await req("GET", "/portal/projects", portal);
  check("client sees exactly 1 project, progress 0", Array.isArray(pProjects.json) && pProjects.json.length === 1 && pProjects.json[0].progress === 0, JSON.stringify(pProjects.json));

  const pDetail = await req("GET", `/portal/projects/${projectId}`, portal);
  check("client sees 1 deliverable awaiting review", pDetail.json?.deliverables?.length === 1 && pDetail.json.deliverables[0].status === "SENT TO CLIENT", JSON.stringify(pDetail.json));

  const approve = await req("POST", `/portal/tasks/${taskId}/approve`, portal);
  check("client approves -> CLOSED", approve.json?.status === "CLOSED", JSON.stringify(approve.json));

  const pProjects2 = await req("GET", "/portal/projects", portal);
  check("progress now 100", pProjects2.json?.[0]?.progress === 100, JSON.stringify(pProjects2.json));

  console.log("\n== Client request -> manager triage ==");
  const newReq = await req("POST", "/portal/requests", portal, { title: "Add a blog section" });
  check("client raises request", newReq.status === 201, JSON.stringify(newReq.json));

  const inbox = await req("GET", "/requests", staff);
  check("request appears in manager inbox", Array.isArray(inbox.json) && inbox.json.some((r) => r.title === "Add a blog section"), JSON.stringify(inbox.json));
  const reqId = inbox.json.find((r) => r.title === "Add a blog section").id;

  const convert = await req("POST", `/requests/${reqId}/convert`, staff, { projectId });
  check("convert request -> TO DO task", convert.json?.status === "TO DO" && convert.json?.type === "TASK", JSON.stringify(convert.json));

  console.log("\n== Isolation: a second client cannot see the first's data ==");
  const client2 = await req("POST", "/clients", staff, { displayName: "Harbor Ltd" });
  await req("POST", `/clients/${client2.json.id}/portal-users`, staff, { email: "other@harbor.com", password: "otherpass1" });
  const login2 = await req("POST", "/portal/login", null, { email: "other@harbor.com", password: "otherpass1" });
  const other = login2.json.token;
  const otherProjects = await req("GET", "/portal/projects", other);
  check("second client sees 0 projects (scoped)", Array.isArray(otherProjects.json) && otherProjects.json.length === 0, JSON.stringify(otherProjects.json));
  const crossAccess = await req("GET", `/portal/projects/${projectId}`, other);
  check("second client cannot open first client's project (404)", crossAccess.status === 404, `status ${crossAccess.status}`);

  console.log("\n== Time tracking + multi-assignee + service/phase ==");
  const users = await req("GET", "/users", staff);
  const ownerId = Array.isArray(users.json) ? (users.json.find((x) => x.email === "owner@test.com")?.id) : null;
  check("can read company users", !!ownerId, JSON.stringify(users.json)?.slice(0, 200));

  const t2 = await req("POST", "/tasks", staff, { title: "Build landing page", assigneeIds: ownerId ? [ownerId] : [], serviceType: "web_dev", phase: "Phase 1 — Discovery" });
  check("create task with service + phase", t2.status === 201, JSON.stringify(t2.json));
  const t2id = t2.json.id;

  const start = await req("POST", `/tasks/${t2id}/time/start`, staff);
  check("start timer", start.status === 201 && start.json?.running === true, JSON.stringify(start.json));
  const cur = await req("GET", "/time/current", staff);
  check("current timer reflects running task", cur.json?.taskId === t2id, JSON.stringify(cur.json));
  const stop = await req("POST", "/time/stop", staff);
  check("stop timer", stop.json?.stopped >= 1, JSON.stringify(stop.json));
  const curAfter = await req("GET", "/time/current", staff);
  check("no running timer after stop", curAfter.json === null, JSON.stringify(curAfter.json));

  const manual = await req("POST", `/tasks/${t2id}/time`, staff, { minutes: 30, billable: true });
  check("manual time entry (30m)", manual.status === 201 && manual.json?.durationSeconds === 1800, JSON.stringify(manual.json));

  const tasksList = await req("GET", "/tasks?assignedTo=me", staff);
  const mine = Array.isArray(tasksList.json) ? tasksList.json.find((x) => x.id === t2id) : null;
  check("task appears in my assigned list", !!mine, `len ${tasksList.json?.length}`);
  check("task carries service + phase + assignee", mine?.serviceType === "web_dev" && mine?.phase === "Phase 1 — Discovery" && mine?.assignees?.length === 1, JSON.stringify(mine)?.slice(0, 240));
  check("time tracked >= 30m", (mine?.timeTrackedSeconds ?? 0) >= 1800, `secs ${mine?.timeTrackedSeconds}`);

  console.log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);
} catch (err) {
  console.error("FATAL:", err?.message || err);
  fail++;
} finally {
  if (server) server.kill();
  try { await pg.stop(); } catch {}
}
process.exit(fail > 0 ? 1 : 0);
