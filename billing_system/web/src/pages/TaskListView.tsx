import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box, Typography, Button, Stack, Chip, Menu, MenuItem, IconButton, Avatar, AvatarGroup,
  Tooltip, TextField, Checkbox, ListItemText, CircularProgress, ToggleButtonGroup, ToggleButton,
} from "@mui/material";
import Add from "@mui/icons-material/Add";
import PlayArrow from "@mui/icons-material/PlayArrow";
import Stop from "@mui/icons-material/Stop";
import ExpandMore from "@mui/icons-material/ExpandMore";
import ChevronRight from "@mui/icons-material/ChevronRight";
import Flag from "@mui/icons-material/Flag";
import { tasksApi, timeApi, usersApi, TaskRow } from "../utils/api";
import { useAuth } from "../context/AuthContext";

const STATUSES = ["REQUESTS", "TO DO", "IN PROGRESS", "ON HOLD", "MANAGER REVIEW", "SENT TO CLIENT", "CLOSED"];
const STATUS_COLOR: Record<string, string> = {
  "REQUESTS": "#facc15", "TO DO": "#6b7280", "IN PROGRESS": "#7c3aed", "ON HOLD": "#a16207",
  "MANAGER REVIEW": "#ea580c", "SENT TO CLIENT": "#0d9488", "CLOSED": "#15803d",
};
const PRIORITIES = ["Urgent", "High", "Normal", "Low", ""];
const PRIORITY_COLOR: Record<string, string> = { Urgent: "#dc2626", High: "#ea580c", Normal: "#2563eb", Low: "#9ca3af", "": "#d1d5db" };
const SERVICES = ["Web Dev", "Ads", "Social", "Shopify", "Design", "SEO", "Content", "Other"];

type Group = { key: string; label: string; collapsedByDefault?: boolean };
const GROUPS: Group[] = [
  { key: "overdue", label: "Overdue" },
  { key: "today", label: "Due today" },
  { key: "week", label: "Due this week" },
  { key: "later", label: "Later" },
  { key: "none", label: "No date" },
  { key: "done", label: "Completed", collapsedByDefault: true },
];

function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
function endOfWeek() { const d = startOfToday(); d.setDate(d.getDate() + (7 - d.getDay())); d.setHours(23, 59, 59, 999); return d; }
function taskDue(t: TaskRow): Date | null {
  if (t.dueAt) return new Date(t.dueAt);
  if (t.dueDate) { const d = new Date(t.dueDate); return Number.isNaN(d.getTime()) ? null : d; }
  return null;
}
function groupFor(t: TaskRow): string {
  if (t.status === "CLOSED") return "done";
  const due = taskDue(t);
  if (!due) return "none";
  const today = startOfToday();
  const tEnd = new Date(today); tEnd.setHours(23, 59, 59, 999);
  if (due < today) return "overdue";
  if (due <= tEnd) return "today";
  if (due <= endOfWeek()) return "week";
  return "later";
}
function fmtDuration(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}
function ymd(d: Date) { return d.toISOString().slice(0, 10); }

/** Writable scalar payload from a row — sent in full so a partial edit never wipes other fields. */
function writable(t: TaskRow) {
  return {
    title: t.title, status: t.status, priority: t.priority, assigneeName: t.assigneeName,
    startDate: t.startDate, dueDate: t.dueDate, timeEstimate: t.timeEstimate,
    trackingActive: !!t.trackingActive, tags: t.tags || [], description: t.description, hasCover: !!t.hasCover,
    serviceType: t.serviceType ?? "", phase: t.phase ?? "", dueAt: t.dueAt ?? null,
  };
}

export default function TaskListView({ mode = "assigned" }: { mode?: "assigned" | "created" }) {
  const { user } = useAuth();
  const myId = user?.id || "";
  const isManager = user?.role === "OWNER" || user?.role === "ADMIN";

  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [scope, setScope] = useState<"me" | "all">("me");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(GROUPS.filter((g) => g.collapsedByDefault).map((g) => [g.key, true]))
  );
  const loadedAt = useRef(Date.now());
  const [, setTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params =
        mode === "created" ? { createdBy: "me" } : scope === "me" ? { assignedTo: "me" } : undefined;
      const rows = await tasksApi.list(params);
      setTasks(rows);
      loadedAt.current = Date.now();
      setError("");
    } catch (e: any) { setError(e?.message || "Failed to load tasks"); }
    finally { setLoading(false); }
  }, [scope, mode]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { usersApi.list().then((u) => setUsers(Array.isArray(u) ? u : [])).catch(() => {}); }, []);
  // Tick once a second while any timer runs, so the running total updates live.
  useEffect(() => {
    if (!tasks.some((t) => t.runningTimer)) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [tasks]);

  const patch = async (t: TaskRow, changes: Record<string, unknown>) => {
    setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, ...changes } : x))); // optimistic
    try { await tasksApi.update(t.id, { ...writable(t), ...changes } as any); }
    catch (e: any) { setError(e?.message || "Failed to save"); void load(); }
  };

  const setAssignees = async (t: TaskRow, userIds: string[]) => {
    const names = users.filter((u) => userIds.includes(u.id)).map((u) => ({ userId: u.id, name: u.name || u.email }));
    setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, assignees: names } : x)));
    try { await tasksApi.setAssignees(t.id, userIds); } catch (e: any) { setError(e?.message || "Failed"); void load(); }
  };

  const toggleTimer = async (t: TaskRow) => {
    try {
      if (t.runningTimer) await timeApi.stop();
      else await timeApi.start(t.id);
      await load();
    } catch (e: any) { setError(e?.message || "Timer failed"); }
  };

  const addTask = async (groupKey: string, title: string) => {
    if (!title.trim()) return;
    const data: any = { title: title.trim() };
    if (scope === "me" && myId) data.assigneeIds = [myId];
    if (groupKey === "today") data.dueAt = new Date().toISOString();
    else if (groupKey === "week") data.dueAt = endOfWeek().toISOString();
    try { await tasksApi.create(data); await load(); } catch (e: any) { setError(e?.message || "Failed to add task"); }
  };

  const grouped = useMemo(() => {
    const m: Record<string, TaskRow[]> = {};
    for (const g of GROUPS) m[g.key] = [];
    for (const t of tasks) (m[groupFor(t)] ||= []).push(t);
    return m;
  }, [tasks]);

  return (
    <Box sx={{ p: 2 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Stack direction="row" alignItems="center" spacing={2}>
          <Typography variant="h6" fontWeight={700}>{mode === "created" ? "Created by me" : "My tasks"}</Typography>
          {mode === "assigned" && (
            <ToggleButtonGroup size="small" exclusive value={scope} onChange={(_, v) => v && setScope(v)}>
              <ToggleButton value="me" sx={{ textTransform: "none" }}>Assigned to me</ToggleButton>
              {isManager && <ToggleButton value="all" sx={{ textTransform: "none" }}>Everyone</ToggleButton>}
            </ToggleButtonGroup>
          )}
        </Stack>
        <QuickAdd onAdd={(title) => addTask("none", title)} />
      </Stack>

      {error && <Typography color="error" sx={{ mb: 1 }}>{error}</Typography>}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>
      ) : (
        <Box sx={{ overflowX: "auto", border: "1px solid", borderColor: "divider", borderRadius: 1 }}>
          <Box sx={{ minWidth: 1100 }}>
            <HeaderRow />
            {GROUPS.map((g) => {
              const rows = grouped[g.key] || [];
              if (rows.length === 0 && g.key === "done") return null;
              const isCollapsed = collapsed[g.key];
              return (
                <Box key={g.key}>
                  <Box
                    onClick={() => setCollapsed((c) => ({ ...c, [g.key]: !c[g.key] }))}
                    sx={{ display: "flex", alignItems: "center", gap: 0.5, px: 1, py: 0.75, cursor: "pointer", bgcolor: "action.hover", borderTop: "1px solid", borderColor: "divider", position: "sticky", left: 0 }}
                  >
                    {isCollapsed ? <ChevronRight fontSize="small" /> : <ExpandMore fontSize="small" />}
                    <Typography variant="body2" fontWeight={700} sx={{ color: g.key === "overdue" ? "error.main" : "text.primary" }}>{g.label}</Typography>
                    <Chip size="small" label={rows.length} sx={{ height: 18, fontSize: 11 }} />
                  </Box>
                  {!isCollapsed && (
                    <>
                      {rows.map((t) => (
                        <TaskRowItem
                          key={t.id} t={t} users={users} myId={myId} loadedAt={loadedAt.current}
                          onPatch={patch} onAssignees={setAssignees} onTimer={toggleTimer}
                        />
                      ))}
                      <InlineAdd onAdd={(title) => addTask(g.key, title)} />
                    </>
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>
      )}
    </Box>
  );
}

// ---- columns layout (must match header + rows) ----
const COLS = "minmax(260px,2fr) 130px 110px 130px 110px 110px 120px 120px 110px";
const cellSx = { px: 1, py: 0.75, display: "flex", alignItems: "center", borderBottom: "1px solid", borderColor: "divider", fontSize: 13, overflow: "hidden" } as const;
const stickySx = { position: "sticky", left: 0, bgcolor: "background.paper", zIndex: 1 } as const;

function HeaderRow() {
  const heads = ["Name", "Status", "Assignees", "Client", "Service", "Priority", "Due date", "Time tracked", "Subtasks"];
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: COLS, bgcolor: "background.paper" }}>
      {heads.map((h, i) => (
        <Box key={h} sx={{ ...cellSx, ...(i === 0 ? stickySx : {}), color: "text.secondary", fontWeight: 600, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.4 }}>{h}</Box>
      ))}
    </Box>
  );
}

function TaskRowItem({ t, users, myId, loadedAt, onPatch, onAssignees, onTimer }: {
  t: TaskRow; users: any[]; myId: string; loadedAt: number;
  onPatch: (t: TaskRow, c: Record<string, unknown>) => void;
  onAssignees: (t: TaskRow, ids: string[]) => void;
  onTimer: (t: TaskRow) => void;
}) {
  const [menu, setMenu] = useState<{ kind: string; anchor: HTMLElement } | null>(null);
  const liveSecs = (t.timeTrackedSeconds || 0) + (t.runningTimer ? (Date.now() - loadedAt) / 1000 : 0);
  const due = taskDue(t);

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: COLS, "&:hover": { bgcolor: "action.hover" } }}>
      {/* Name (sticky) */}
      <Box sx={{ ...cellSx, ...stickySx, gap: 0.5 }}>
        <Typography variant="body2" noWrap title={t.title}>{t.title}</Typography>
        {t.subtasks > 0 && <Chip size="small" variant="outlined" label={`☰ ${t.subtasks}`} sx={{ height: 18, fontSize: 10 }} />}
      </Box>
      {/* Status pill */}
      <Box sx={cellSx}>
        <Chip size="small" label={t.status} onClick={(e) => setMenu({ kind: "status", anchor: e.currentTarget })}
          sx={{ cursor: "pointer", color: "#fff", bgcolor: STATUS_COLOR[t.status] || "#6b7280", height: 22, fontSize: 11, fontWeight: 600 }} />
      </Box>
      {/* Assignees */}
      <Box sx={cellSx}>
        <Box onClick={(e) => setMenu({ kind: "assignees", anchor: e.currentTarget })} sx={{ cursor: "pointer", display: "flex", alignItems: "center" }}>
          {t.assignees && t.assignees.length > 0 ? (
            <AvatarGroup max={3} sx={{ "& .MuiAvatar-root": { width: 24, height: 24, fontSize: 11 } }}>
              {t.assignees.map((a) => <Avatar key={a.userId}>{(a.name || "?").slice(0, 2).toUpperCase()}</Avatar>)}
            </AvatarGroup>
          ) : <Avatar sx={{ width: 24, height: 24, fontSize: 11, bgcolor: "action.selected", color: "text.secondary" }}>+</Avatar>}
        </Box>
      </Box>
      {/* Client (read-only, from project) */}
      <Box sx={cellSx}><Typography variant="body2" color="text.secondary" noWrap>{t.clientName || "—"}</Typography></Box>
      {/* Service */}
      <Box sx={cellSx}>
        <Chip size="small" variant="outlined" label={t.serviceType || "—"} onClick={(e) => setMenu({ kind: "service", anchor: e.currentTarget })} sx={{ cursor: "pointer", height: 22, fontSize: 11 }} />
      </Box>
      {/* Priority */}
      <Box sx={cellSx}>
        <Box onClick={(e) => setMenu({ kind: "priority", anchor: e.currentTarget })} sx={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 0.5 }}>
          <Flag sx={{ fontSize: 16, color: PRIORITY_COLOR[t.priority || ""] }} />
          <Typography variant="caption">{t.priority || "—"}</Typography>
        </Box>
      </Box>
      {/* Due date */}
      <Box sx={cellSx}>
        <TextField type="date" size="small" variant="standard" value={due ? ymd(due) : ""}
          onChange={(e) => { const v = e.target.value; onPatch(t, { dueAt: v ? new Date(v).toISOString() : null, dueDate: v }); }}
          InputProps={{ disableUnderline: true }} sx={{ "& input": { fontSize: 12, p: 0, color: groupFor(t) === "overdue" ? "error.main" : "text.primary" } }} />
      </Box>
      {/* Time tracked */}
      <Box sx={cellSx}>
        <IconButton size="small" onClick={() => onTimer(t)} sx={{ color: t.runningTimer ? "error.main" : "success.main" }}>
          {t.runningTimer ? <Stop fontSize="small" /> : <PlayArrow fontSize="small" />}
        </IconButton>
        <Typography variant="caption" sx={{ fontVariantNumeric: "tabular-nums", color: t.runningTimer ? "error.main" : "text.secondary" }}>
          {fmtDuration(liveSecs)}
        </Typography>
      </Box>
      {/* Subtasks count */}
      <Box sx={cellSx}><Typography variant="caption" color="text.secondary">{t.subtasks} · {t.comments}💬</Typography></Box>

      {/* Menus */}
      <Menu open={menu?.kind === "status"} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
        {STATUSES.map((s) => <MenuItem key={s} selected={s === t.status} onClick={() => { onPatch(t, { status: s }); setMenu(null); }}>
          <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: STATUS_COLOR[s], mr: 1 }} />{s}
        </MenuItem>)}
      </Menu>
      <Menu open={menu?.kind === "priority"} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
        {PRIORITIES.map((p) => <MenuItem key={p || "none"} selected={p === t.priority} onClick={() => { onPatch(t, { priority: p }); setMenu(null); }}>
          <Flag sx={{ fontSize: 16, color: PRIORITY_COLOR[p], mr: 1 }} />{p || "None"}
        </MenuItem>)}
      </Menu>
      <Menu open={menu?.kind === "service"} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => { onPatch(t, { serviceType: "" }); setMenu(null); }}>—</MenuItem>
        {SERVICES.map((s) => <MenuItem key={s} selected={s === t.serviceType} onClick={() => { onPatch(t, { serviceType: s }); setMenu(null); }}>{s}</MenuItem>)}
      </Menu>
      <Menu open={menu?.kind === "assignees"} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
        {users.length === 0 && <MenuItem disabled>No users</MenuItem>}
        {users.map((u) => {
          const ids = (t.assignees || []).map((a) => a.userId);
          const on = ids.includes(u.id);
          return (
            <MenuItem key={u.id} onClick={() => onAssignees(t, on ? ids.filter((x) => x !== u.id) : [...ids, u.id])}>
              <Checkbox size="small" checked={on} />
              <ListItemText primary={u.name || u.email} secondary={u.id === myId ? "you" : undefined} />
            </MenuItem>
          );
        })}
      </Menu>
    </Box>
  );
}

function InlineAdd({ onAdd }: { onAdd: (title: string) => void }) {
  const [val, setVal] = useState("");
  return (
    <Box sx={{ display: "flex", alignItems: "center", px: 1, py: 0.5, borderBottom: "1px solid", borderColor: "divider", position: "sticky", left: 0 }}>
      <Add fontSize="small" sx={{ color: "text.disabled", mr: 0.5 }} />
      <TextField variant="standard" size="small" placeholder="Add Task" value={val} onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && val.trim()) { onAdd(val); setVal(""); } }}
        InputProps={{ disableUnderline: true }} sx={{ "& input": { fontSize: 13, p: 0 } }} />
    </Box>
  );
}

function QuickAdd({ onAdd }: { onAdd: (title: string) => void }) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState("");
  if (!open) return <Button variant="contained" startIcon={<Add />} onClick={() => setOpen(true)} sx={{ textTransform: "none", fontWeight: 600 }}>Task</Button>;
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <TextField size="small" autoFocus placeholder="Task name" value={val} onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && val.trim()) { onAdd(val); setVal(""); setOpen(false); } if (e.key === "Escape") setOpen(false); }} />
      <Button variant="contained" onClick={() => { if (val.trim()) { onAdd(val); setVal(""); setOpen(false); } }} sx={{ textTransform: "none" }}>Add</Button>
    </Stack>
  );
}
