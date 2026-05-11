import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  InputAdornment,
  Alert,
  CircularProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
} from "@mui/material";
import {
  AutoAwesome,
  CalendarMonth,
  ChatBubbleOutline,
  FilterList,
  Flag,
  LabelOutlined,
  Search,
  Settings,
  ViewKanban,
  AccountTreeOutlined,
  AttachFile,
  Add,
  PlayArrow,
  HourglassEmpty,
  PersonOutline,
  CheckCircleOutline,
} from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import { ALL_TASKS_STORAGE_KEY, dispatchAllTasksUpdated } from "../utils/homeTaskStorage";
import {
  usersApi,
  workspaceNotificationsApi,
  type ColleagueRow,
  type WorkspaceNotificationRow,
} from "../utils/api";

const STATUSES = [
  { key: "TO DO", label: "TO DO", header: "#e8eaed", text: "#1d2125" },
  { key: "REQUESTS", label: "REQUESTS", header: "#facc15", text: "#1d2125" },
  { key: "IN PROGRESS", label: "IN PROGRESS", header: "#7c3aed", text: "#fff" },
  { key: "ON HOLD", label: "ON HOLD", header: "#a16207", text: "#fff" },
  { key: "MANAGER REVIEW", label: "MANAGER REVIEW", header: "#ea580c", text: "#fff" },
  { key: "SENT TO CLIENT", label: "SENT TO CLIENT", header: "#0d9488", text: "#fff" },
  { key: "CLOSED", label: "CLOSED", header: "#15803d", text: "#fff" },
] as const;

type StatusKey = (typeof STATUSES)[number]["key"];

export type AllTaskCard = {
  id: string;
  title: string;
  status: StatusKey;
  assigneeName: string;
  assigneeInitials: string;
  assigneeColor: string;
  startDate: string;
  dueDate: string;
  priority: "" | "low" | "normal" | "high" | "urgent";
  timeEstimate: string;
  trackingActive: boolean;
  tags: string[];
  description: string;
  subtasks: number;
  comments: number;
  attachments: number;
  hasCover: boolean;
};

function emptyTask(status: StatusKey): AllTaskCard {
  return {
    id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    title: "",
    status,
    assigneeName: "",
    assigneeInitials: "?",
    assigneeColor: "#94a3b8",
    startDate: "",
    dueDate: "",
    priority: "",
    timeEstimate: "",
    trackingActive: false,
    tags: [],
    description: "",
    subtasks: 0,
    comments: 0,
    attachments: 0,
    hasCover: false,
  };
}

function initialsFromName(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  if (p.length === 1) return p[0]!.slice(0, 2).toUpperCase();
  return `${p[0]![0]}${p[p.length - 1]![0]}`.toUpperCase();
}

const AVATAR_COLORS = ["#6366f1", "#0ea5e9", "#ec4899", "#14b8a6", "#f97316", "#8b5cf6"];

function colorForName(name: string): string {
  if (!name.trim()) return "#94a3b8";
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h + name.charCodeAt(i)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[h]!;
}

function formatDueShort(iso: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function normAssigneeToken(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Match task assignee text to the logged-in user (name, email, first name, display ID). */
function matchesMe(
  assigneeName: string,
  user: { name?: string | null; email: string; displayId?: string } | null | undefined
): boolean {
  if (!user) return false;
  const a = normAssigneeToken(assigneeName);
  if (!a) return false;
  const n = normAssigneeToken(user.name || "");
  const e = normAssigneeToken(user.email);
  const d = normAssigneeToken(user.displayId || "");
  if (d && a === d) return true;
  if (n && a === n) return true;
  if (e && a === e) return true;
  if (e.includes("@")) {
    const local = e.split("@")[0] || "";
    if (local && a === local) return true;
  }
  if (n) {
    const first = n.split(/\s+/)[0] || "";
    if (first && a === first) return true;
  }
  return false;
}

function colleagueMenuLabel(c: ColleagueRow): string {
  return c.name?.trim() || c.email;
}

/** Maps stored assignee text to a <select> value (directory label when it matches someone). */
function assigneeSelectValue(assigneeName: string, colleagues: ColleagueRow[]): string {
  const t = assigneeName.trim();
  if (!t) return "";
  const match = colleagues.find((c) =>
    matchesMe(t, { name: c.name, email: c.email, displayId: c.displayId })
  );
  if (match) return colleagueMenuLabel(match);
  return t;
}

const SIDEBAR_TASK_VIEWS = new Set(["inbox", "my", "replies", "assigned", "assigned-comments", "today"]);

function emptySidebarViewHint(
  viewFilter: string,
  user: { name?: string | null; email: string } | null | undefined
): string {
  const profile = user?.name?.trim() || user?.email || "your account";
  switch (viewFilter) {
    case "inbox":
      return "No unassigned tasks here. The list below shows tasks with no assignee; assignment alerts from teammates appear in Notifications above.";
    case "my":
      return `“My Tasks” compares the Assignee field to your profile (${profile}). Creating a task from this view pre-fills assignee for you.`;
    case "assigned":
    case "assigned-comments":
      return `“Assigned Comments” needs tasks assigned to you (${profile}) with Comments (display) set to at least 1. Edit a task and increase that number, or add a task with New task while this view is open.`;
    case "replies":
      return "“Replies” lists tasks with Comments (display) at least 1. Edit any task and set that field to see it here.";
    case "today":
      return "This view lists open tasks due today or overdue. Add due dates on your tasks.";
    default:
      return "";
  }
}

function isOverdueOrToday(dueIso: string, now: Date): "today" | "overdue" | null {
  if (!dueIso) return null;
  const d = new Date(dueIso);
  if (Number.isNaN(d.getTime())) return null;
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dueDay = day(d);
  const today = day(now);
  if (dueDay < today) return "overdue";
  if (dueDay === today) return "today";
  return null;
}

export default function AllTasksBoard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const viewFilter = (searchParams.get("view") || "").toLowerCase();
  const qRaw = (searchParams.get("q") || "").trim();
  const qLower = qRaw.toLowerCase();
  const statusParam = searchParams.get("status");
  const statusFilter: StatusKey | "all" = STATUSES.some((s) => s.key === statusParam) ? (statusParam as StatusKey) : "all";

  const [viewTab, setViewTab] = React.useState<"list" | "board" | "due">(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const t = p.get("tab");
      if (t === "list" || t === "board" || t === "due") return t;
      const vf = (p.get("view") || "").toLowerCase();
      if (SIDEBAR_TASK_VIEWS.has(vf)) return "list";
    } catch {
      /* ignore */
    }
    return "board";
  });
  const [tasks, setTasks] = React.useState<AllTaskCard[]>(() => {
    try {
      const raw = localStorage.getItem(ALL_TASKS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as AllTaskCard[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AllTaskCard | null>(null);
  const [colleagues, setColleagues] = React.useState<ColleagueRow[]>([]);
  const [inboxNotifications, setInboxNotifications] = React.useState<WorkspaceNotificationRow[]>([]);
  const [inboxNotifLoading, setInboxNotifLoading] = React.useState(false);
  const [inboxNotifError, setInboxNotifError] = React.useState<string | null>(null);

  React.useEffect(() => {
    localStorage.setItem(ALL_TASKS_STORAGE_KEY, JSON.stringify(tasks));
    dispatchAllTasksUpdated();
  }, [tasks]);

  React.useEffect(() => {
    if (!user) {
      setColleagues([]);
      return;
    }
    usersApi
      .colleagues()
      .then(setColleagues)
      .catch(() => setColleagues([]));
  }, [user?.id]);

  React.useEffect(() => {
    if (!user || viewFilter !== "inbox") {
      setInboxNotifError(null);
      return;
    }
    let cancelled = false;
    setInboxNotifLoading(true);
    workspaceNotificationsApi
      .list()
      .then((rows) => {
        if (!cancelled) {
          setInboxNotifications(rows);
          setInboxNotifError(null);
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setInboxNotifError(e.message || "Could not load notifications");
      })
      .finally(() => {
        if (!cancelled) setInboxNotifLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, viewFilter]);

  const moveCard = (status: StatusKey, taskId: string) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
  };

  const openCreate = (status: StatusKey = "TO DO") => {
    let base = emptyTask(status);
    if (
      user &&
      (viewFilter === "my" || viewFilter === "assigned" || viewFilter === "assigned-comments")
    ) {
      const me = user.name?.trim() || user.email?.trim() || "";
      if (me) {
        base = {
          ...base,
          assigneeName: me,
          assigneeInitials: initialsFromName(me),
          assigneeColor: colorForName(me),
        };
      }
    }
    setEditing(base);
    setDialogOpen(true);
  };

  const openEdit = (task: AllTaskCard) => {
    setEditing({ ...task });
    setDialogOpen(true);
  };

  const saveTask = () => {
    if (!editing || !editing.title.trim()) return;
    const name = editing.assigneeName.trim();
    const next: AllTaskCard = {
      ...editing,
      title: editing.title.trim(),
      assigneeName: name,
      assigneeInitials: initialsFromName(name || "U"),
      assigneeColor: colorForName(name || editing.id),
      tags: editing.tags.map((t) => t.trim()).filter(Boolean),
    };
    const existed = tasks.some((t) => t.id === next.id);
    const prevAssignee = existed ? tasks.find((t) => t.id === next.id)?.assigneeName.trim() ?? "" : "";
    const assigneeChanged = normAssigneeToken(prevAssignee) !== normAssigneeToken(name);

    setTasks((prev) => {
      const exists = prev.some((t) => t.id === next.id);
      if (exists) return prev.map((t) => (t.id === next.id ? next : t));
      return [...prev, next];
    });
    setDialogOpen(false);
    setEditing(null);

    if (!user || !assigneeChanged || !name) return;

    void (async () => {
      try {
        let list = colleagues;
        if (!list.length) {
          list = await usersApi.colleagues();
          setColleagues(list);
        }
        const recipient = list.find(
          (c) =>
            c.id !== user.id &&
            matchesMe(name, { name: c.name, email: c.email, displayId: c.displayId })
        );
        if (!recipient) return;
        await workspaceNotificationsApi.notifyTaskAssigned({
          recipientUserId: recipient.id,
          taskTitle: next.title,
          taskLocalRef: next.id,
        });
      } catch {
        /* non-blocking */
      }
    })();
  };

  const deleteTask = () => {
    if (!editing) return;
    setTasks((prev) => prev.filter((t) => t.id !== editing.id));
    setDialogOpen(false);
    setEditing(null);
  };

  const updateEditing = (patch: Partial<AllTaskCard>) => {
    setEditing((e) => (e ? { ...e, ...patch } : null));
  };

  const [tagDraft, setTagDraft] = React.useState("");
  const [searchDraft, setSearchDraft] = React.useState("");
  const searchFieldRef = React.useRef<HTMLInputElement>(null);
  const filtersStripRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setSearchDraft(searchParams.get("q") || "");
  }, [searchParams]);

  React.useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "list" || t === "board" || t === "due") {
      setViewTab(t);
      return;
    }
    const vf = (searchParams.get("view") || "").toLowerCase();
    if (SIDEBAR_TASK_VIEWS.has(vf)) setViewTab("list");
    else setViewTab("board");
  }, [searchParams]);

  React.useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    setEditing(emptyTask("TO DO"));
    setDialogOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  React.useEffect(() => {
    if (searchParams.get("focus") !== "search") return;
    const tid = window.setTimeout(() => searchFieldRef.current?.focus(), 150);
    const next = new URLSearchParams(searchParams);
    next.delete("focus");
    setSearchParams(next, { replace: true });
    return () => window.clearTimeout(tid);
  }, [searchParams, setSearchParams]);

  React.useEffect(() => {
    if (searchParams.get("filters") !== "1") return;
    const tid = window.setTimeout(() => filtersStripRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    const next = new URLSearchParams(searchParams);
    next.delete("filters");
    setSearchParams(next, { replace: true });
    return () => window.clearTimeout(tid);
  }, [searchParams, setSearchParams]);

  const commitTaskSearch = React.useCallback(() => {
    const next = new URLSearchParams(searchParams);
    const t = searchDraft.trim();
    if (t) next.set("q", t);
    else next.delete("q");
    setSearchParams(next, { replace: true });
  }, [searchDraft, searchParams, setSearchParams]);

  const scrollToFiltersAndSearch = React.useCallback(() => {
    filtersStripRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => searchFieldRef.current?.focus(), 200);
  }, []);

  const viewFiltered = React.useMemo(() => {
    const now = new Date();
    if (!viewFilter) return tasks;
    if (viewFilter === "my") {
      return tasks.filter((t) => matchesMe(t.assigneeName, user));
    }
    if (viewFilter === "inbox") {
      return tasks.filter((t) => !t.assigneeName.trim());
    }
    if (viewFilter === "replies") {
      return tasks.filter((t) => t.comments > 0);
    }
    if (viewFilter === "assigned" || viewFilter === "assigned-comments") {
      return tasks.filter((t) => t.comments > 0 && matchesMe(t.assigneeName, user));
    }
    if (viewFilter === "today") {
      return tasks.filter((t) => {
        if (t.status === "CLOSED") return false;
        const x = isOverdueOrToday(t.dueDate, now);
        return x === "today" || x === "overdue";
      });
    }
    return tasks;
  }, [tasks, viewFilter, user]);

  const afterStatus = React.useMemo(() => {
    if (statusFilter === "all") return viewFiltered;
    return viewFiltered.filter((t) => t.status === statusFilter);
  }, [viewFiltered, statusFilter]);

  const displayTasks = React.useMemo(() => {
    if (!qLower) return afterStatus;
    return afterStatus.filter((t) => {
      const hay = [t.title, t.assigneeName, t.description, ...t.tags].join(" ").toLowerCase();
      return hay.includes(qLower);
    });
  }, [afterStatus, qLower]);

  const counts = React.useMemo(() => {
    const m: Record<string, number> = {};
    STATUSES.forEach((s) => {
      m[s.key] = displayTasks.filter((t) => t.status === s.key).length;
    });
    return m;
  }, [displayTasks]);

  const filterDescription =
    viewFilter === "my"
      ? "Showing tasks assigned to you"
      : viewFilter === "inbox"
        ? "Unassigned tasks · teammate alerts above"
        : viewFilter === "replies"
          ? "Showing tasks with comments"
          : viewFilter === "assigned" || viewFilter === "assigned-comments"
            ? "Showing your tasks with comments"
            : viewFilter === "today"
              ? "Showing today & overdue (excludes closed)"
              : null;

  const filterCaption = [filterDescription, qRaw ? `Search: “${qRaw}”` : null, statusFilter !== "all" ? `Status: ${statusFilter}` : null]
    .filter(Boolean)
    .join(" · ");

  const colleaguesSorted = React.useMemo(
    () =>
      [...colleagues].sort((a, b) =>
        colleagueMenuLabel(a).localeCompare(colleagueMenuLabel(b), undefined, { sensitivity: "base" })
      ),
    [colleagues]
  );
  const colleagueMenuSet = React.useMemo(
    () => new Set(colleagues.map((c) => colleagueMenuLabel(c))),
    [colleagues]
  );
  const assigneeMenuValue = editing ? assigneeSelectValue(editing.assigneeName, colleagues) : "";
  const assigneeExtraMenuItem =
    editing && assigneeMenuValue && !colleagueMenuSet.has(assigneeMenuValue) ? assigneeMenuValue : null;

  const showViewEmptyHint =
    SIDEBAR_TASK_VIEWS.has(viewFilter) &&
    displayTasks.length === 0 &&
    !(viewFilter === "inbox" && inboxNotifications.length > 0);
  const viewEmptyHintText = showViewEmptyHint ? emptySidebarViewHint(viewFilter, user) : "";

  const dialogTitle = editing?.title?.trim() ? editing.title : "New task";

  const userInitial = (user?.name?.[0] || user?.email?.[0] || "?").toUpperCase();

  return (
    <Box sx={{ bgcolor: "#f8f9fb", minHeight: "100%", ml: { md: -3 }, mr: { md: -3 }, mt: { md: -3 }, mb: { md: -3 }, p: { xs: 2, md: 2.5 } }}>
      <Box sx={{ maxWidth: "100%" }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700, color: "#1d2125", letterSpacing: "-0.02em" }}>
              All Tasks
            </Typography>
            {filterCaption ? (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                {filterCaption}
              </Typography>
            ) : null}
          </Box>
          <Button variant="contained" size="small" startIcon={<Add />} onClick={() => openCreate("TO DO")} sx={{ textTransform: "none", fontWeight: 600 }}>
            New task
          </Button>
        </Stack>

        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
          <Tabs
            value={viewTab}
            onChange={(_, v) => {
              setViewTab(v);
              const next = new URLSearchParams(searchParams);
              next.set("tab", v);
              setSearchParams(next, { replace: true });
            }}
            sx={{
              minHeight: 40,
              "& .MuiTab-root": { textTransform: "none", fontWeight: 600, fontSize: "0.875rem", minHeight: 40, py: 0 },
              "& .Mui-selected": { color: "#1d2125 !important" },
              "& .MuiTabs-indicator": { bgcolor: "#7c3aed", height: 3, borderRadius: 1 },
            }}
          >
            <Tab label="List" value="list" />
            <Tab
              label={
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                  <ViewKanban sx={{ fontSize: 18 }} />
                  Board
                </Box>
              }
              value="board"
            />
            <Tab label="Due dates" value="due" />
          </Tabs>

          <Stack direction="row" alignItems="center" spacing={0.5}>
            <Button
              size="small"
              disabled
              title="Coming soon"
              startIcon={<AutoAwesome sx={{ fontSize: 18, color: "#94a3b8" }} />}
              sx={{ textTransform: "none", fontWeight: 600, color: "#94a3b8", border: "1px solid #e2e8f0", bgcolor: "#fff", px: 1.5 }}
            >
              Ask AI
            </Button>
            <IconButton size="small" sx={{ color: "#64748b" }} aria-label="Search tasks" onClick={scrollToFiltersAndSearch}>
              <Search fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              sx={{ color: "#64748b" }}
              aria-label="Open filters"
              onClick={() => filtersStripRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
            >
              <FilterList fontSize="small" />
            </IconButton>
            <IconButton size="small" sx={{ color: "#64748b" }}>
              <Settings fontSize="small" />
            </IconButton>
            <Avatar sx={{ width: 28, height: 28, fontSize: "0.7rem", bgcolor: "#7c3aed" }}>{userInitial}</Avatar>
          </Stack>
        </Stack>

        <Paper
          ref={filtersStripRef}
          elevation={0}
          sx={{
            border: "1px solid #e8eaed",
            borderRadius: 2,
            px: 1.5,
            py: 1,
            mb: 1.5,
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1,
            bgcolor: "#fff",
          }}
        >
          <TextField
            inputRef={searchFieldRef}
            size="small"
            placeholder="Search tasks…"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitTaskSearch();
              }
            }}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label="Apply search" onClick={commitTaskSearch} edge="end">
                    <Search fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{ minWidth: { xs: "100%", sm: 220 } }}
          />
          <TextField
            select
            size="small"
            sx={{ minWidth: 160 }}
            label="Status"
            value={statusFilter}
            onChange={(e) => {
              const v = e.target.value as StatusKey | "all";
              const next = new URLSearchParams(searchParams);
              if (v === "all") next.delete("status");
              else next.set("status", v);
              setSearchParams(next, { replace: true });
            }}
          >
            <MenuItem value="all">All statuses</MenuItem>
            {STATUSES.map((s) => (
              <MenuItem key={s.key} value={s.key}>
                {s.label}
              </MenuItem>
            ))}
          </TextField>
          <Typography variant="caption" color="text.secondary" sx={{ ml: { xs: 0, md: "auto" } }}>
            Filters apply to list, board, and due dates
          </Typography>
        </Paper>

        {viewFilter === "inbox" && user ? (
          <Paper
            elevation={0}
            sx={{ border: "1px solid #e8eaed", borderRadius: 2, mb: 1.5, bgcolor: "#fff", overflow: "hidden" }}
          >
            <Box
              sx={{
                px: 1.5,
                py: 1,
                borderBottom: "1px solid #f1f2f4",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#1d2125" }}>
                Notifications
              </Typography>
              {inboxNotifLoading ? <CircularProgress size={18} sx={{ color: "#7c3aed" }} /> : null}
            </Box>
            {inboxNotifError ? (
              <Alert severity="warning" sx={{ m: 1.5 }}>
                {inboxNotifError}
              </Alert>
            ) : inboxNotifications.length === 0 && !inboxNotifLoading ? (
              <Typography variant="body2" color="text.secondary" sx={{ px: 1.5, py: 1.5 }}>
                No alerts yet. When someone sets a task assignee to a teammate&apos;s name or email, they get an alert
                here.
              </Typography>
            ) : (
              <List dense disablePadding>
                {inboxNotifications.map((n) => {
                  const unread = !n.readAt;
                  const mark = () => {
                    void workspaceNotificationsApi
                      .markRead(n.id)
                      .then(() =>
                        setInboxNotifications((prev) =>
                          prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x))
                        )
                      )
                      .catch(() => {});
                  };
                  return (
                    <ListItem
                      key={n.id}
                      disablePadding
                      secondaryAction={
                        unread ? (
                          <Button size="small" sx={{ textTransform: "none", mr: 1, mt: 0.5 }} onClick={mark}>
                            Mark read
                          </Button>
                        ) : null
                      }
                    >
                      <ListItemButton
                        onClick={() => {
                          if (unread) mark();
                          const q = n.body?.trim() || "";
                          navigate(`/app/tasks/all-tasks?view=my${q ? `&q=${encodeURIComponent(q)}` : ""}`);
                        }}
                        sx={{ alignItems: "flex-start", py: 1.25, px: 1.5, pr: unread ? 10 : 1.5 }}
                      >
                        <ListItemText
                          primary={n.title}
                          primaryTypographyProps={{ fontWeight: unread ? 700 : 500, fontSize: "0.875rem" }}
                          secondary={
                            <span>
                              {n.body ? (
                                <Typography component="span" variant="body2" display="block" sx={{ mb: 0.25 }}>
                                  {n.body}
                                </Typography>
                              ) : null}
                              <Typography component="span" variant="caption" color="text.secondary">
                                {new Date(n.createdAt).toLocaleString()}
                              </Typography>
                            </span>
                          }
                        />
                      </ListItemButton>
                    </ListItem>
                  );
                })}
              </List>
            )}
          </Paper>
        ) : null}

        {showViewEmptyHint && viewEmptyHintText ? (
          <Alert severity="info" sx={{ mb: 1.5 }}>
            {viewEmptyHintText}
          </Alert>
        ) : null}

        {viewTab === "board" ? (
          <Box sx={{ display: "flex", gap: 1.25, overflowX: "auto", pb: 2, alignItems: "flex-start" }}>
            {STATUSES.map((col) => {
              const colTasks = displayTasks.filter((t) => t.status === col.key);
              return (
                <Paper
                  key={col.key}
                  elevation={0}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("text/plain");
                    if (id) moveCard(col.key, id);
                  }}
                  sx={{
                    flex: "0 0 280px",
                    minWidth: 260,
                    bgcolor: "#f1f2f4",
                    borderRadius: 2,
                    border: "1px solid #e8eaed",
                    p: 1,
                    minHeight: 420,
                  }}
                >
                  <Box
                    sx={{
                      bgcolor: col.header,
                      color: col.text,
                      borderRadius: 1.5,
                      px: 1.25,
                      py: 0.75,
                      mb: 1,
                      fontWeight: 700,
                      fontSize: "0.72rem",
                      letterSpacing: "0.02em",
                    }}
                  >
                    {col.label} ({counts[col.key] ?? 0})
                  </Box>
                  <Button
                    fullWidth
                    size="small"
                    startIcon={<Add sx={{ fontSize: 18 }} />}
                    onClick={() => openCreate(col.key)}
                    sx={{ textTransform: "none", mb: 1, color: "#64748b", border: "1px dashed #cbd5e1", py: 0.5 }}
                  >
                    Add task
                  </Button>
                  <Stack spacing={1}>
                    {colTasks.map((task) => {
                      const dueLabel = formatDueShort(task.dueDate);
                      const showUrgent = task.priority === "urgent" || task.priority === "high";
                      return (
                        <Paper
                          key={task.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
                          onClick={() => openEdit(task)}
                          elevation={0}
                          sx={{
                            bgcolor: "#fff",
                            border: "1px solid #e8eaed",
                            borderRadius: 2,
                            p: 1.25,
                            cursor: "pointer",
                            boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                            "&:hover": { boxShadow: "0 4px 12px rgba(0,0,0,0.08)" },
                          }}
                        >
                          {task.hasCover ? (
                            <Box
                              sx={{
                                height: 72,
                                borderRadius: 1,
                                mb: 1,
                                background: "linear-gradient(135deg,#e0e7ff 0%,#ddd6fe 50%,#fce7f3 100%)",
                                border: "1px solid #e2e8f0",
                              }}
                            />
                          ) : null}
                          <Typography variant="body2" sx={{ fontWeight: 600, color: "#1d2125", lineHeight: 1.35, mb: 1 }}>
                            {task.title}
                          </Typography>
                          {showUrgent ? (
                            <Chip
                              size="small"
                              icon={<Flag sx={{ fontSize: "14px !important", color: "#dc2626 !important" }} />}
                              label={task.priority === "urgent" ? "Urgent" : "High"}
                              sx={{
                                height: 22,
                                fontSize: "0.65rem",
                                fontWeight: 700,
                                bgcolor: "#fef2f2",
                                color: "#b91c1c",
                                border: "1px solid #fecaca",
                                mb: 0.75,
                              }}
                            />
                          ) : null}
                          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75} sx={{ mt: 0.5 }}>
                            <Tooltip title={task.assigneeName || "Assignee"}>
                              <Avatar sx={{ width: 22, height: 22, fontSize: "0.6rem", bgcolor: task.assigneeColor }}>
                                {task.assigneeInitials}
                              </Avatar>
                            </Tooltip>
                            {task.comments > 0 ? (
                              <Stack direction="row" alignItems="center" spacing={0.25} sx={{ color: "#64748b" }}>
                                <ChatBubbleOutline sx={{ fontSize: 14 }} />
                                <Typography variant="caption">{task.comments}</Typography>
                              </Stack>
                            ) : null}
                            {dueLabel ? (
                              <Stack direction="row" alignItems="center" spacing={0.25} sx={{ color: "#64748b" }}>
                                <CalendarMonth sx={{ fontSize: 14 }} />
                                <Typography variant="caption">{dueLabel}</Typography>
                              </Stack>
                            ) : null}
                            {task.attachments > 0 ? (
                              <Stack direction="row" alignItems="center" spacing={0.25} sx={{ color: "#64748b" }}>
                                <AttachFile sx={{ fontSize: 14 }} />
                                <Typography variant="caption">{task.attachments}</Typography>
                              </Stack>
                            ) : null}
                            {task.tags.length > 0 ? <LabelOutlined sx={{ fontSize: 14, color: "#94a3b8" }} /> : null}
                            {task.priority === "low" || task.priority === "normal" ? (
                              <Flag sx={{ fontSize: 14, color: "#cbd5e1" }} />
                            ) : null}
                          </Stack>
                          {task.subtasks > 0 ? (
                            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mt: 1, color: "#64748b" }}>
                              <AccountTreeOutlined sx={{ fontSize: 16 }} />
                              <Typography variant="caption">{task.subtasks} subtasks</Typography>
                            </Stack>
                          ) : null}
                        </Paper>
                      );
                    })}
                  </Stack>
                </Paper>
              );
            })}
          </Box>
        ) : viewTab === "list" ? (
          <Paper sx={{ border: "1px solid #e8eaed", overflow: "auto" }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Task</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Assignee</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Due</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    Comments
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {displayTasks.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <Typography variant="body2" color="text.secondary">
                        No tasks match this view.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  displayTasks.map((task) => (
                    <TableRow key={task.id} hover sx={{ cursor: "pointer" }} onClick={() => openEdit(task)}>
                      <TableCell sx={{ fontWeight: 600 }}>{task.title}</TableCell>
                      <TableCell>{task.status}</TableCell>
                      <TableCell>{task.assigneeName || "—"}</TableCell>
                      <TableCell>{formatDueShort(task.dueDate) || "—"}</TableCell>
                      <TableCell align="right">{task.comments}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Paper>
        ) : (
          <Paper sx={{ p: 2, border: "1px solid #e8eaed" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              By due date
            </Typography>
            {(() => {
              const withDue = displayTasks.filter((t) => t.dueDate);
              const noDue = displayTasks.filter((t) => !t.dueDate);
              const sorted = [...withDue].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
              if (sorted.length === 0 && noDue.length === 0) {
                return (
                  <Typography variant="body2" color="text.secondary">
                    No tasks match this view.
                  </Typography>
                );
              }
              return (
                <Stack spacing={1.5}>
                  {sorted.map((task) => (
                    <Paper
                      key={task.id}
                      variant="outlined"
                      onClick={() => openEdit(task)}
                      sx={{ p: 1.25, cursor: "pointer", borderColor: "#e8eaed" }}
                    >
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {task.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Due {formatDueShort(task.dueDate)} · {task.status}
                      </Typography>
                    </Paper>
                  ))}
                  {noDue.length > 0 ? (
                    <Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.5 }}>
                        No due date ({noDue.length})
                      </Typography>
                      <Stack spacing={0.75}>
                        {noDue.map((task) => (
                          <Paper
                            key={task.id}
                            variant="outlined"
                            onClick={() => openEdit(task)}
                            sx={{ p: 1, cursor: "pointer", borderColor: "#e8eaed" }}
                          >
                            <Typography variant="body2">{task.title}</Typography>
                          </Paper>
                        ))}
                      </Stack>
                    </Box>
                  ) : null}
                </Stack>
              );
            })()}
          </Paper>
        )}
      </Box>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 2 } }}>
        <DialogTitle sx={{ fontWeight: 700, pb: 0 }}>{dialogTitle}</DialogTitle>
        <DialogContent>
          {editing ? (
            <Stack spacing={2} sx={{ pt: 2 }}>
              <TextField label="Task name" fullWidth required size="small" value={editing.title} onChange={(e) => updateEditing({ title: e.target.value })} autoFocus />

              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Status"
                  value={editing.status}
                  onChange={(e) => updateEditing({ status: e.target.value as StatusKey })}
                  InputProps={{ startAdornment: <CheckCircleOutline sx={{ mr: 1, color: "text.secondary", fontSize: 20 }} /> }}
                >
                  {STATUSES.map((s) => (
                    <MenuItem key={s.key} value={s.key}>
                      {s.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Assignee"
                  value={assigneeMenuValue}
                  onChange={(e) => {
                    const v = e.target.value;
                    updateEditing({
                      assigneeName: v,
                      assigneeInitials: initialsFromName(v || "U"),
                      assigneeColor: colorForName(v || editing.id),
                    });
                  }}
                  InputProps={{
                    startAdornment: <PersonOutline sx={{ mr: 1, color: "text.secondary", fontSize: 20 }} />,
                  }}
                  SelectProps={{
                    displayEmpty: true,
                    renderValue: (selected) =>
                      selected === "" || selected == null ? (
                        <Typography component="span" variant="body2" color="text.secondary">
                          Unassigned
                        </Typography>
                      ) : (
                        (selected as string)
                      ),
                  }}
                  helperText={
                    colleaguesSorted.length === 0 && user
                      ? "No users in your company directory yet (only you, or list still loading)."
                      : undefined
                  }
                >
                  <MenuItem value="">
                    <em>Unassigned</em>
                  </MenuItem>
                  {colleaguesSorted.map((c) => {
                    const v = colleagueMenuLabel(c);
                    return (
                      <MenuItem key={c.id} value={v}>
                        <Stack spacing={0} sx={{ py: 0.25 }}>
                          <Typography variant="body2">{v}</Typography>
                          {c.name?.trim() ? (
                            <Typography variant="caption" color="text.secondary">
                              {c.email}
                            </Typography>
                          ) : null}
                        </Stack>
                      </MenuItem>
                    );
                  })}
                  {assigneeExtraMenuItem ? (
                    <MenuItem value={assigneeExtraMenuItem}>{assigneeExtraMenuItem} (not in directory)</MenuItem>
                  ) : null}
                </TextField>
              </Stack>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="Start"
                  value={editing.startDate}
                  onChange={(e) => updateEditing({ startDate: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                  InputProps={{ startAdornment: <CalendarMonth sx={{ mr: 1, color: "text.secondary", fontSize: 20 }} /> }}
                />
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  label="Due"
                  value={editing.dueDate}
                  onChange={(e) => updateEditing({ dueDate: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                  InputProps={{ startAdornment: <CalendarMonth sx={{ mr: 1, color: "text.secondary", fontSize: 20 }} /> }}
                />
              </Stack>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Priority"
                  value={editing.priority || ""}
                  onChange={(e) => updateEditing({ priority: e.target.value as AllTaskCard["priority"] })}
                  InputProps={{ startAdornment: <Flag sx={{ mr: 1, color: "text.secondary", fontSize: 20 }} /> }}
                >
                  <MenuItem value="">Empty</MenuItem>
                  <MenuItem value="low">Low</MenuItem>
                  <MenuItem value="normal">Normal</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                  <MenuItem value="urgent">Urgent</MenuItem>
                </TextField>
                <TextField
                  fullWidth
                  size="small"
                  label="Time estimate"
                  placeholder="e.g. 2h"
                  value={editing.timeEstimate}
                  onChange={(e) => updateEditing({ timeEstimate: e.target.value })}
                  InputProps={{ startAdornment: <HourglassEmpty sx={{ mr: 1, color: "text.secondary", fontSize: 20 }} /> }}
                />
              </Stack>

              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography variant="body2" color="text.secondary" sx={{ minWidth: 88 }}>
                  Track time
                </Typography>
                <Button
                  size="small"
                  variant={editing.trackingActive ? "contained" : "outlined"}
                  startIcon={<PlayArrow />}
                  onClick={() => updateEditing({ trackingActive: !editing.trackingActive })}
                  sx={{ textTransform: "none" }}
                >
                  {editing.trackingActive ? "Stop" : "Start"}
                </Button>
              </Stack>

              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 0.5 }}>
                  Tags
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mb: 1 }}>
                  {editing.tags.map((t) => (
                    <Chip key={t} size="small" label={t} onDelete={() => updateEditing({ tags: editing.tags.filter((x) => x !== t) })} />
                  ))}
                </Stack>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Add tag, press Enter"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const t = tagDraft.trim();
                      if (t && !editing.tags.includes(t)) {
                        updateEditing({ tags: [...editing.tags, t] });
                        setTagDraft("");
                      }
                    }
                  }}
                  InputProps={{ startAdornment: <LabelOutlined sx={{ mr: 1, color: "text.secondary", fontSize: 20 }} /> }}
                />
              </Box>

              <TextField
                label="Description"
                fullWidth
                multiline
                minRows={3}
                size="small"
                placeholder="Add description, or write with AI."
                value={editing.description}
                onChange={(e) => updateEditing({ description: e.target.value })}
              />

              <Typography variant="caption" color="text.secondary">
                Quick actions
              </Typography>
              <Stack spacing={0.5}>
                <Typography variant="body2" color="primary" sx={{ cursor: "default" }}>
                  + Add subtask
                </Typography>
                <TextField
                  type="number"
                  size="small"
                  label="Subtask count"
                  inputProps={{ min: 0 }}
                  value={editing.subtasks}
                  onChange={(e) => updateEditing({ subtasks: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                />
                <Typography variant="body2" color="text.secondary">
                  Relate items or add dependencies — soon
                </Typography>
              </Stack>

              <Divider />

              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                  type="number"
                  size="small"
                  label="Comments (display)"
                  inputProps={{ min: 0 }}
                  value={editing.comments}
                  onChange={(e) => updateEditing({ comments: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                />
                <TextField
                  type="number"
                  size="small"
                  label="Attachments (display)"
                  inputProps={{ min: 0 }}
                  value={editing.attachments}
                  onChange={(e) => updateEditing({ attachments: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                />
              </Stack>

              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography variant="body2">Cover image strip on card</Typography>
                <Button size="small" variant={editing.hasCover ? "contained" : "outlined"} onClick={() => updateEditing({ hasCover: !editing.hasCover })} sx={{ textTransform: "none" }}>
                  {editing.hasCover ? "On" : "Off"}
                </Button>
              </Stack>
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {editing && tasks.some((t) => t.id === editing.id) ? (
            <Button color="error" onClick={deleteTask} sx={{ mr: "auto", textTransform: "none" }}>
              Delete
            </Button>
          ) : null}
          <Button onClick={() => setDialogOpen(false)} sx={{ textTransform: "none" }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveTask} disabled={!editing?.title?.trim()} sx={{ textTransform: "none" }}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
