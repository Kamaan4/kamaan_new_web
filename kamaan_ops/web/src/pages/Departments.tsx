import React, { useCallback, useEffect, useState } from "react";
import {
  Box, Typography, Stack, Chip, IconButton, Avatar, Collapse, TextField, CircularProgress, Divider,
} from "@mui/material";
import Add from "@mui/icons-material/Add";
import ExpandMore from "@mui/icons-material/ExpandMore";
import ChevronRight from "@mui/icons-material/ChevronRight";
import { departmentsApi, tasksApi, Department, DepartmentMember, TaskRow } from "../utils/api";

const STATUS_COLOR: Record<string, string> = {
  "REQUESTS": "#facc15", "TO DO": "#6b7280", "IN PROGRESS": "#7c3aed", "ON HOLD": "#a16207",
  "MANAGER REVIEW": "#ea580c", "SENT TO CLIENT": "#0d9488", "CLOSED": "#15803d",
};

function MemberRow({ m }: { m: DepartmentMember }) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [tasks, setTasks] = useState<TaskRow[] | null>(null);
  const [counts, setCounts] = useState({ total: m.total, backlog: m.backlog, inProgress: m.inProgress, done: m.done });

  const loadTasks = useCallback(async () => {
    const rows = await tasksApi.list({ assignedTo: m.userId }).catch(() => []);
    setTasks(rows);
    setCounts({
      total: rows.length,
      backlog: rows.filter((t) => t.status === "TO DO" || t.status === "REQUESTS").length,
      inProgress: rows.filter((t) => !["TO DO", "REQUESTS", "CLOSED"].includes(t.status)).length,
      done: rows.filter((t) => t.status === "CLOSED").length,
    });
  }, [m.userId]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && tasks === null) await loadTasks();
  };

  const addTask = async () => {
    if (!title.trim()) return;
    await tasksApi.create({ title: title.trim(), assigneeIds: [m.userId] } as any).catch(() => {});
    setTitle("");
    setAdding(false);
    if (open) await loadTasks();
    else setCounts((c) => ({ ...c, total: c.total + 1, backlog: c.backlog + 1 }));
  };

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ pl: 3, pr: 1, py: 0.75, "&:hover": { bgcolor: "action.hover" } }}>
        <IconButton size="small" onClick={toggle}>{open ? <ExpandMore fontSize="small" /> : <ChevronRight fontSize="small" />}</IconButton>
        <Avatar sx={{ width: 26, height: 26, fontSize: 12 }}>{(m.name || "?").slice(0, 2).toUpperCase()}</Avatar>
        <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>{m.name}</Typography>
        <Chip size="small" variant="outlined" label={`${counts.total} total`} sx={{ height: 20, fontSize: 11 }} />
        {counts.backlog > 0 && <Chip size="small" label={`${counts.backlog} backlog`} sx={{ height: 20, fontSize: 11, bgcolor: "#6b728022" }} />}
        {counts.inProgress > 0 && <Chip size="small" label={`${counts.inProgress} active`} sx={{ height: 20, fontSize: 11, bgcolor: "#7c3aed22" }} />}
        <IconButton size="small" onClick={() => setAdding((a) => !a)} title="Add task for this person"><Add fontSize="small" /></IconButton>
      </Stack>

      {adding && (
        <Box sx={{ pl: 8, pr: 2, pb: 1 }}>
          <TextField size="small" fullWidth autoFocus placeholder={`New task for ${m.name}…`} value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void addTask(); if (e.key === "Escape") setAdding(false); }} />
        </Box>
      )}

      <Collapse in={open} unmountOnExit>
        <Box sx={{ pl: 8, pr: 2, pb: 1 }}>
          {tasks === null ? <CircularProgress size={18} /> : tasks.length === 0 ? (
            <Typography variant="caption" color="text.secondary">No tasks.</Typography>
          ) : (
            <Stack spacing={0.5}>
              {tasks.map((t) => (
                <Stack key={t.id} direction="row" alignItems="center" spacing={1}>
                  <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: STATUS_COLOR[t.status] || "#888" }} />
                  <Typography variant="body2" noWrap sx={{ flex: 1 }}>{t.title}</Typography>
                  <Chip size="small" label={t.status} sx={{ height: 18, fontSize: 10, color: "#fff", bgcolor: STATUS_COLOR[t.status] || "#888" }} />
                </Stack>
              ))}
            </Stack>
          )}
        </Box>
      </Collapse>
    </Box>
  );
}

export default function Departments() {
  const [data, setData] = useState<{ departments: Department[]; unassigned: DepartmentMember[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    departmentsApi.list().then(setData).catch((e) => setError(e?.message || "Failed to load")).finally(() => setLoading(false));
  }, []);

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;
  if (error) return <Box sx={{ p: 3 }}><Typography color="error">{error}</Typography></Box>;

  const groups = [
    ...(data?.departments || []),
    ...(data && data.unassigned.length ? [{ teamId: "__unassigned", name: "Unassigned", members: data.unassigned }] : []),
  ];

  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: "auto" }}>
      <Typography variant="h5" fontWeight={700}>Departments</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Everyone's workload by department. Expand a person to see their tasks; add tasks straight to them.
      </Typography>
      {groups.length === 0 && <Typography variant="body2" color="text.secondary">No departments yet. Create teams to organise people.</Typography>}
      <Stack spacing={1}>
        {groups.map((d) => {
          const isCollapsed = collapsed[d.teamId];
          return (
            <Box key={d.teamId} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
              <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1, py: 1, bgcolor: "action.hover", cursor: "pointer" }}
                onClick={() => setCollapsed((c) => ({ ...c, [d.teamId]: !c[d.teamId] }))}>
                {isCollapsed ? <ChevronRight fontSize="small" /> : <ExpandMore fontSize="small" />}
                <Typography fontWeight={600}>{d.name}</Typography>
                <Chip size="small" label={`${d.members.length}`} sx={{ height: 18, fontSize: 11 }} />
              </Stack>
              <Collapse in={!isCollapsed} unmountOnExit>
                <Divider />
                {d.members.length === 0 ? (
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", pl: 3, py: 1 }}>No members.</Typography>
                ) : d.members.map((m) => <MemberRow key={m.userId} m={m} />)}
              </Collapse>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}
