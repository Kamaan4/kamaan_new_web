import React, { useEffect, useMemo, useState } from "react";
import { Box, Typography, Tabs, Tab, Stack, CircularProgress } from "@mui/material";
import AddBoxOutlined from "@mui/icons-material/AddBoxOutlined";
import AssignmentIndOutlined from "@mui/icons-material/AssignmentIndOutlined";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import { tasksApi, TaskRow } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import TaskListView from "./TaskListView";

const STATE_GROUPS = [
  { key: "Backlog", color: "#9ca3af", statuses: ["REQUESTS"] },
  { key: "Not started", color: "#3b82f6", statuses: ["TO DO"] },
  { key: "Working on", color: "#f59e0b", statuses: ["IN PROGRESS", "ON HOLD", "MANAGER REVIEW", "SENT TO CLIENT"] },
  { key: "Completed", color: "#22c55e", statuses: ["CLOSED"] },
  { key: "Cancelled", color: "#ef4444", statuses: ["CANCELLED"] },
];
function groupOf(status: string): string {
  return STATE_GROUPS.find((g) => g.statuses.includes(status))?.key || "Not started";
}
const PRIORITIES = [
  { key: "Urgent", color: "#dc2626" },
  { key: "High", color: "#ea580c" },
  { key: "Normal", color: "#2563eb" },
  { key: "Low", color: "#9ca3af" },
  { key: "None", color: "#d1d5db" },
];

function Donut({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 45, C = 2 * Math.PI * r;
  let offset = 0;
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={3} alignItems="center">
      <svg viewBox="0 0 120 120" width={150} height={150}>
        <circle cx={60} cy={60} r={r} fill="none" stroke="#2a2a2a" strokeWidth={16} />
        {total > 0 && data.map((d) => {
          if (d.value === 0) return null;
          const seg = (d.value / total) * C;
          const el = (
            <circle key={d.label} cx={60} cy={60} r={r} fill="none" stroke={d.color} strokeWidth={16}
              strokeDasharray={`${seg} ${C - seg}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" />
          );
          offset += seg;
          return el;
        })}
      </svg>
      <Box sx={{ minWidth: 200 }}>
        {data.map((d) => (
          <Stack key={d.label} direction="row" alignItems="center" justifyContent="space-between" sx={{ py: 0.4 }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: d.color }} />
              <Typography variant="body2" color="text.secondary">{d.label}</Typography>
            </Stack>
            <Typography variant="body2" fontWeight={600}>{d.value}</Typography>
          </Stack>
        ))}
      </Box>
    </Stack>
  );
}

function BarChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <Box sx={{ display: "flex", alignItems: "flex-end", gap: 3, height: 200, px: 2 }}>
      {data.map((d) => (
        <Stack key={d.label} alignItems="center" justifyContent="flex-end" spacing={1} sx={{ flex: 1, height: "100%" }}>
          <Typography variant="caption" fontWeight={600}>{d.value || ""}</Typography>
          <Box sx={{ width: "60%", maxWidth: 48, height: `${(d.value / max) * 100}%`, minHeight: d.value ? 6 : 2, bgcolor: d.value ? d.color : "action.disabledBackground", borderRadius: 1 }} />
          <Typography variant="caption" color="text.secondary">{d.label}</Typography>
        </Stack>
      ))}
    </Box>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <Box sx={{ flex: 1, p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2, display: "flex", alignItems: "center", gap: 2 }}>
      <Box sx={{ width: 40, height: 40, borderRadius: 1.5, bgcolor: "action.hover", display: "flex", alignItems: "center", justifyContent: "center", color: "text.secondary" }}>{icon}</Box>
      <Box>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
        <Typography variant="h5" fontWeight={700}>{value}</Typography>
      </Box>
    </Box>
  );
}

function Summary() {
  const [assigned, setAssigned] = useState<TaskRow[]>([]);
  const [createdCount, setCreatedCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([tasksApi.list({ assignedTo: "me" }), tasksApi.list({ createdBy: "me" })])
      .then(([a, c]) => { setAssigned(a); setCreatedCount(c.length); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const workload = useMemo(() => {
    const m: Record<string, number> = {};
    STATE_GROUPS.forEach((g) => (m[g.key] = 0));
    assigned.forEach((t) => { m[groupOf(t.status)]++; });
    return m;
  }, [assigned]);

  const byPriority = useMemo(() => {
    const m: Record<string, number> = {};
    PRIORITIES.forEach((p) => (m[p.key] = 0));
    assigned.forEach((t) => { m[t.priority || "None"] = (m[t.priority || "None"] ?? 0) + 1; });
    return m;
  }, [assigned]);

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ py: 1 }}>
      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Overview</Typography>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 3 }}>
        <StatCard icon={<AddBoxOutlined />} label="Work items created" value={createdCount} />
        <StatCard icon={<AssignmentIndOutlined />} label="Work items assigned" value={assigned.length} />
        <StatCard icon={<CheckCircleOutline />} label="Completed" value={workload["Completed"]} />
      </Stack>

      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Workload</Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 4 }}>
        {STATE_GROUPS.map((g) => (
          <Box key={g.key} sx={{ flex: 1, p: 1.5, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: g.color }} />
              <Typography variant="body2" color="text.secondary">{g.key}</Typography>
            </Stack>
            <Typography variant="h5" fontWeight={700}>{workload[g.key]}</Typography>
          </Box>
        ))}
      </Stack>

      <Stack direction={{ xs: "column", md: "row" }} spacing={4}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Work items by priority</Typography>
          <BarChart data={PRIORITIES.map((p) => ({ label: p.key, value: byPriority[p.key] || 0, color: p.color }))} />
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Work items by state</Typography>
          <Donut data={STATE_GROUPS.map((g) => ({ label: g.key, value: workload[g.key], color: g.color }))} />
        </Box>
      </Stack>
    </Box>
  );
}

export default function YourWork() {
  const { user } = useAuth();
  const [tab, setTab] = useState(0);
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Your work</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {user?.name ? `${user.name} — ` : ""}your assigned tasks, what you created, and your workload at a glance.
      </Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: "1px solid", borderColor: "divider" }}>
        <Tab label="Summary" sx={{ textTransform: "none" }} />
        <Tab label="Assigned" sx={{ textTransform: "none" }} />
        <Tab label="Created" sx={{ textTransform: "none" }} />
      </Tabs>
      {tab === 0 && <Summary />}
      {tab === 1 && <TaskListView />}
      {tab === 2 && <TaskListView mode="created" />}
    </Box>
  );
}
