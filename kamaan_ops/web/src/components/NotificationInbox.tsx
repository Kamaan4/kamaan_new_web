import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import {
  Check,
  DoneAll,
  FilterList,
  Launch,
  Link as LinkIcon,
  Settings,
} from "@mui/icons-material";
import { workspaceNotificationsApi, type WorkspaceNotificationRow } from "../utils/api";
import { CRM_TASK_PATHS } from "../workspace";
import { CS_BASE, CS_SETTINGS_PATH, csPath } from "../pages/clientServices/sections";

const LATER_KEY = "notifications:later:v1";

type InboxTab = "primary" | "other" | "later" | "cleared";
type DateGroup = "today" | "yesterday" | "last7" | "older";
type FilterKind = "all" | "assignments" | "messages";

const GROUP_LABELS: Record<DateGroup, string> = {
  today: "Today",
  yesterday: "Yesterday",
  last7: "Last 7 days",
  older: "Older",
};

function loadLaterIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LATER_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is string => typeof x === "string"));
  } catch {
    return new Set();
  }
}

function actorInitials(actor: WorkspaceNotificationRow["actor"]): string {
  const n = (actor?.name || actor?.email || "?").trim();
  const p = n.split(/\s+/).filter(Boolean);
  if (p.length >= 2) return `${p[0]![0]}${p[1]![0]}`.toUpperCase();
  return n.slice(0, 2).toUpperCase();
}

function avatarColor(id: string): string {
  const palette = ["#6366f1", "#8b5cf6", "#0ea5e9", "#14b8a6", "#f59e0b", "#ec4899"];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return palette[h % palette.length]!;
}

function dateGroup(iso: string): DateGroup {
  const d = new Date(iso);
  const now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = day(now) - day(d);
  if (diff === 0) return "today";
  if (diff === 86400000) return "yesterday";
  if (diff < 7 * 86400000) return "last7";
  return "older";
}

function formatTimeLabel(iso: string): string {
  const d = new Date(iso);
  const g = dateGroup(iso);
  if (g === "today") {
    return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }
  if (g === "yesterday") {
    return "Yesterday";
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function isStaleUnread(iso: string): boolean {
  const age = Date.now() - new Date(iso).getTime();
  return age > 48 * 60 * 60 * 1000;
}

function dmPeerId(n: WorkspaceNotificationRow): string | null {
  const ref = n.taskLocalRef?.trim();
  if (!ref?.startsWith("dm:")) return null;
  return ref.slice(3) || null;
}

function spaceMeta(n: WorkspaceNotificationRow): { label: string; color: string; letter: string } {
  if (n.type === "DIRECT_MESSAGE") {
    return { label: "Direct Messages", color: "#0ea5e9", letter: "D" };
  }
  if (n.type === "TASK_ASSIGNED") {
    return { label: "All Tasks", color: "#8b5cf6", letter: "A" };
  }
  if (n.type === "CONNECTION_HEALTH") {
    return { label: "Client services", color: "#f97316", letter: "C" };
  }
  return { label: "Workspace", color: "text.secondary", letter: "W" };
}

function activityLine(n: WorkspaceNotificationRow): string {
  return n.title;
}

function detailLine(n: WorkspaceNotificationRow): string | null {
  return n.body;
}

function renderMentionText(text: string) {
  const parts = text.split(/(@[\w\s.-]+)/g);
  return parts.map((part, i) =>
    part.startsWith("@") ? (
      <Box
        key={i}
        component="span"
        sx={{
          color: "#2563eb",
          bgcolor: "rgba(37,99,235,0.1)",
          px: 0.4,
          borderRadius: 0.5,
          fontWeight: 600,
        }}
      >
        {part}
      </Box>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

function NotificationRow({
  n,
  onClear,
  onOpen,
}: {
  n: WorkspaceNotificationRow;
  onClear: () => void;
  onOpen: () => void;
}) {
  const [hover, setHover] = React.useState(false);
  const space = spaceMeta(n);
  const detail = detailLine(n);
  const unread = !n.readAt;

  return (
    <Box
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: 1.25,
        px: 2,
        py: 1.5,
        cursor: "pointer",
        bgcolor: hover ? "rgba(99,102,241,0.04)" : unread ? "rgba(99,102,241,0.02)" : "transparent",
        borderBottom: "1px solid #f1f2f4",
        position: "relative",
        "&:last-child": { borderBottom: "none" },
      }}
      onClick={onOpen}
    >
      <Box
        sx={{
          width: 10,
          height: 10,
          borderRadius: "50%",
          bgcolor: space.color,
          mt: 0.75,
          flexShrink: 0,
        }}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, color: "text.primary", mb: 0.35 }}>
          {space.label}
        </Typography>
        <Stack direction="row" spacing={0.75} alignItems="flex-start">
          {n.actor ? (
            <Avatar
              sx={{
                width: 22,
                height: 22,
                fontSize: "0.65rem",
                bgcolor: avatarColor(n.actor.id),
                mt: 0.15,
              }}
            >
              {actorInitials(n.actor)}
            </Avatar>
          ) : null}
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" sx={{ color: "text.primary", lineHeight: 1.45 }}>
              {renderMentionText(activityLine(n))}
            </Typography>
            {detail ? (
              <Typography
                variant="body2"
                sx={{
                  color: "text.secondary",
                  mt: 0.35,
                  fontWeight: 500,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {detail}
              </Typography>
            ) : null}
          </Box>
        </Stack>
      </Box>

      <Box sx={{ flexShrink: 0, textAlign: "right", minWidth: 72, pt: 0.25 }}>
        {hover && unread ? (
          <Stack direction="row" spacing={0.25} justifyContent="flex-end" sx={{ mb: 0.5 }}>
            <IconButton
              size="small"
              title="Open task"
              onClick={(e) => {
                e.stopPropagation();
                onOpen();
              }}
              sx={{ color: "text.secondary" }}
            >
              <Launch sx={{ fontSize: 16 }} />
            </IconButton>
            <IconButton size="small" title="Copy link" sx={{ color: "text.secondary" }} onClick={(e) => e.stopPropagation()}>
              <LinkIcon sx={{ fontSize: 16 }} />
            </IconButton>
            <Button
              size="small"
              variant="contained"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              sx={{
                textTransform: "none",
                fontWeight: 600,
                fontSize: "0.75rem",
                py: 0.25,
                px: 1.25,
                minWidth: 0,
                bgcolor: "primary.main",
                boxShadow: "none",
                "&:hover": { bgcolor: "primary.dark" },
              }}
            >
              Clear
            </Button>
          </Stack>
        ) : null}
        <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 500, whiteSpace: "nowrap" }}>
          {formatTimeLabel(n.createdAt)}
        </Typography>
      </Box>
    </Box>
  );
}

export default function NotificationInbox() {
  const navigate = useNavigate();
  const [items, setItems] = React.useState<WorkspaceNotificationRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<InboxTab>("primary");
  const [filter, setFilter] = React.useState<FilterKind>("all");
  const [filterAnchor, setFilterAnchor] = React.useState<null | HTMLElement>(null);
  const [laterIds] = React.useState<Set<string>>(() => loadLaterIds());

  const load = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const rows = await workspaceNotificationsApi.list();
      setItems(rows);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not load notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
    const id = window.setInterval(() => load(), 20000);
    return () => window.clearInterval(id);
  }, [load]);

  const markRead = async (id: string) => {
    try {
      await workspaceNotificationsApi.markRead(id);
      setItems((prev) => prev.map((x) => (x.id === id ? { ...x, readAt: new Date().toISOString() } : x)));
    } catch {
      /* ignore */
    }
  };

  const openNotification = (n: WorkspaceNotificationRow) => {
    if (!n.readAt) void markRead(n.id);
    const peerId = dmPeerId(n);
    if (n.type === "DIRECT_MESSAGE" && peerId) {
      navigate(CRM_TASK_PATHS.directMessage(peerId));
      return;
    }
    if (n.type === "CONNECTION_HEALTH") {
      const ref = n.taskLocalRef?.trim() || "";
      if (ref === "cs:settings") {
        navigate(CS_SETTINGS_PATH);
        return;
      }
      if (ref.startsWith("cs:") && ref.length > 3) {
        navigate(csPath(ref.slice(3), "connections"));
        return;
      }
      navigate(CS_BASE);
      return;
    }
    const q = n.body?.trim() || "";
    navigate(`/app/tasks/all-tasks?view=my${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  };

  const filtered = React.useMemo(() => {
    let rows = [...items];
    if (filter === "assignments") {
      rows = rows.filter((n) => n.type === "TASK_ASSIGNED");
    } else if (filter === "messages") {
      rows = rows.filter((n) => n.type === "DIRECT_MESSAGE");
    }
    if (tab === "primary") {
      rows = rows.filter((n) => !n.readAt && !laterIds.has(n.id) && !isStaleUnread(n.createdAt));
    } else if (tab === "other") {
      rows = rows.filter((n) => !n.readAt && !laterIds.has(n.id) && isStaleUnread(n.createdAt));
    } else if (tab === "later") {
      rows = rows.filter((n) => laterIds.has(n.id) && !n.readAt);
    } else {
      rows = rows.filter((n) => !!n.readAt);
    }
    return rows;
  }, [items, tab, filter, laterIds]);

  const counts = React.useMemo(() => {
    const primary = items.filter((n) => !n.readAt && !laterIds.has(n.id) && !isStaleUnread(n.createdAt)).length;
    const other = items.filter((n) => !n.readAt && !laterIds.has(n.id) && isStaleUnread(n.createdAt)).length;
    const later = items.filter((n) => laterIds.has(n.id) && !n.readAt).length;
    const cleared = items.filter((n) => !!n.readAt).length;
    return { primary, other, later, cleared };
  }, [items, laterIds]);

  const clearAllInTab = async () => {
    if (!filtered.some((n) => !n.readAt)) return;
    try {
      await workspaceNotificationsApi.markAllRead();
      setItems((prev) => prev.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
    } catch {
      /* ignore */
    }
  };

  const grouped = React.useMemo(() => {
    const order: DateGroup[] = ["today", "yesterday", "last7", "older"];
    const map = new Map<DateGroup, WorkspaceNotificationRow[]>();
    for (const g of order) map.set(g, []);
    for (const n of filtered) {
      map.get(dateGroup(n.createdAt))!.push(n);
    }
    return order
      .map((g) => ({ group: g, rows: map.get(g)! }))
      .filter((x) => x.rows.length > 0);
  }, [filtered]);

  const tabs: { id: InboxTab; label: string; count?: number }[] = [
    { id: "primary", label: "Primary" },
    { id: "other", label: "Other", count: counts.other },
    { id: "later", label: "Later", count: counts.later },
    { id: "cleared", label: "Cleared" },
  ];

  return (
    <Box
      sx={{
        bgcolor: "background.paper",
        borderRadius: 2,
        border: "1px solid", borderColor: "divider",
        overflow: "hidden",
        minHeight: 520,
        boxShadow: "0 1px 3px rgba(15,23,42,0.04)",
      }}
    >
      <Box sx={{ borderBottom: "1px solid #e8eaed", px: 0 }}>
        <Stack direction="row" sx={{ px: 2, pt: 1.5 }}>
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <Button
                key={t.id}
                onClick={() => setTab(t.id)}
                sx={{
                  textTransform: "none",
                  fontWeight: active ? 700 : 500,
                  fontSize: "0.9375rem",
                  color: active ? "#ffffff" : "#8e8a82",
                  borderRadius: 0,
                  pb: 1.25,
                  pt: 0.5,
                  minWidth: 0,
                  borderBottom: active ? "3px solid #ff4d1c" : "3px solid transparent",
                  "&:hover": { bgcolor: "transparent", color: "text.primary" },
                }}
              >
                {t.label}
                {t.count !== undefined && t.count > 0 ? (
                  <Chip
                    label={t.count}
                    size="small"
                    sx={{
                      ml: 0.75,
                      height: 20,
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      bgcolor: active ? "rgba(255,77,28,0.16)" : "rgba(255,255,255,0.08)",
                    }}
                  />
                ) : null}
              </Button>
            );
          })}
        </Stack>
      </Box>

      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ px: 2, py: 1.25, borderBottom: "1px solid #f1f2f4" }}
      >
        <Button
          startIcon={<FilterList sx={{ fontSize: 18 }} />}
          onClick={(e) => setFilterAnchor(e.currentTarget)}
          sx={{ textTransform: "none", color: "text.primary", fontWeight: 600, border: "1px solid", borderColor: "divider", borderRadius: 1.5, px: 1.5 }}
        >
          Filter{filter !== "all" ? `: ${filter}` : ""}
        </Button>
        <Menu anchorEl={filterAnchor} open={Boolean(filterAnchor)} onClose={() => setFilterAnchor(null)}>
          <MenuItem
            selected={filter === "all"}
            onClick={() => {
              setFilter("all");
              setFilterAnchor(null);
            }}
          >
            All activity
          </MenuItem>
          <MenuItem
            selected={filter === "assignments"}
            onClick={() => {
              setFilter("assignments");
              setFilterAnchor(null);
            }}
          >
            Assignments
          </MenuItem>
          <MenuItem
            selected={filter === "messages"}
            onClick={() => {
              setFilter("messages");
              setFilterAnchor(null);
            }}
          >
            Messages
          </MenuItem>
        </Menu>

        <Stack direction="row" alignItems="center" spacing={0.5}>
          <IconButton size="small" sx={{ color: "text.secondary" }} aria-label="Notification settings">
            <Settings fontSize="small" />
          </IconButton>
          <Button
            startIcon={<DoneAll sx={{ fontSize: 18 }} />}
            onClick={() => void clearAllInTab()}
            disabled={!filtered.some((n) => !n.readAt)}
            sx={{ textTransform: "none", fontWeight: 600, color: "text.primary" }}
          >
            Clear all
          </Button>
        </Stack>
      </Stack>

      <Box sx={{ minHeight: 400, maxHeight: "calc(100vh - 280px)", overflowY: "auto" }}>
        {loading ? (
          <Stack alignItems="center" py={6}>
            <CircularProgress size={28} sx={{ color: "#7c3aed" }} />
          </Stack>
        ) : error ? (
          <Typography color="error" sx={{ p: 3 }}>
            {error}
          </Typography>
        ) : grouped.length === 0 ? (
          <Stack alignItems="center" justifyContent="center" sx={{ py: 8, px: 3, color: "text.secondary" }}>
            <Check sx={{ fontSize: 40, mb: 1, opacity: 0.35 }} />
            <Typography variant="body1" fontWeight={600}>
              {tab === "cleared" ? "No cleared notifications" : "You're all caught up"}
            </Typography>
            <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ mt: 0.5 }}>
              {tab === "primary"
                ? "New task assignments and mentions will appear here."
                : "Switch tabs to see other notification buckets."}
            </Typography>
          </Stack>
        ) : (
          grouped.map(({ group, rows }) => (
            <Box key={group}>
              <Typography
                sx={{
                  px: 2,
                  py: 1,
                  fontWeight: 800,
                  fontSize: "0.8125rem",
                  color: "text.primary",
                  bgcolor: "action.hover",
                  borderBottom: "1px solid #f1f2f4",
                  position: "sticky",
                  top: 0,
                  zIndex: 1,
                }}
              >
                {GROUP_LABELS[group]}
              </Typography>
              {rows.map((n) => (
                <NotificationRow key={n.id} n={n} onClear={() => void markRead(n.id)} onOpen={() => openNotification(n)} />
              ))}
            </Box>
          ))
        )}
      </Box>
    </Box>
  );
}
