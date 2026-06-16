import React from "react";
import { useSearchParams } from "react-router-dom";
import {
  Avatar,
  Box,
  Button,
  Checkbox,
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
  useTheme,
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
  Close,
} from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import { writeAllTasksCount } from "../utils/homeTaskStorage";
import { tasksApi, taskCommentsApi, taskSubtasksApi, taskAttachmentsApi, usersApi, workspaceNotificationsApi, type ColleagueRow, type TaskRow, type TaskWriteInput, type TaskCommentRow, type TaskSubtaskRow, type TaskAttachmentRow } from "../utils/api";
import NotificationInbox from "../components/NotificationInbox";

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

const PRIORITY_VALUES = ["low", "normal", "high", "urgent"];

/** Map a server task row to the board's card shape (computes avatar initials/colour). */
function fromRow(r: TaskRow): AllTaskCard {
  const name = r.assigneeName || "";
  return {
    id: r.id,
    title: r.title,
    status: (STATUSES.some((s) => s.key === r.status) ? r.status : "TO DO") as StatusKey,
    assigneeName: name,
    assigneeInitials: initialsFromName(name || "U"),
    assigneeColor: colorForName(name || r.id),
    startDate: r.startDate,
    dueDate: r.dueDate,
    priority: (PRIORITY_VALUES.includes(r.priority) ? r.priority : "") as AllTaskCard["priority"],
    timeEstimate: r.timeEstimate,
    trackingActive: r.trackingActive,
    tags: r.tags,
    description: r.description,
    subtasks: r.subtasks,
    comments: r.comments,
    attachments: r.attachments,
    hasCover: r.hasCover,
  };
}

/** Build the payload the server accepts from a board card. */
function toWrite(t: AllTaskCard): TaskWriteInput {
  return {
    title: t.title,
    status: t.status,
    priority: t.priority,
    assigneeName: t.assigneeName,
    startDate: t.startDate,
    dueDate: t.dueDate,
    timeEstimate: t.timeEstimate,
    trackingActive: t.trackingActive,
    tags: t.tags,
    description: t.description,
    // comments / subtasks / attachments are derived from real rows on the server — not sent.
    hasCover: t.hasCover,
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

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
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
      return "Your notification inbox is above.";
    case "my":
      return `“My Tasks” compares the Assignee field to your profile (${profile}). Creating a task from this view pre-fills assignee for you.`;
    case "assigned":
    case "assigned-comments":
      return `“Assigned Comments” shows tasks assigned to you (${profile}) that have at least one comment. Open a task and post a comment to see it here.`;
    case "replies":
      return "“Replies” shows tasks that have at least one comment. Open any task and add a comment to start a discussion.";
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
  const [tasks, setTasks] = React.useState<AllTaskCard[]>([]);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AllTaskCard | null>(null);
  const [colleagues, setColleagues] = React.useState<ColleagueRow[]>([]);
  const [loadError, setLoadError] = React.useState(false);

  // Real comment thread for the task open in the dialog.
  const [comments, setComments] = React.useState<TaskCommentRow[]>([]);
  const [commentsLoading, setCommentsLoading] = React.useState(false);
  const [commentDraft, setCommentDraft] = React.useState("");
  const [postingComment, setPostingComment] = React.useState(false);

  const loadComments = React.useCallback(async (taskId: string) => {
    setCommentsLoading(true);
    try {
      setComments(await taskCommentsApi.list(taskId));
    } catch {
      setComments([]);
    } finally {
      setCommentsLoading(false);
    }
  }, []);

  // Real subtasks + attachments for the task open in the dialog.
  const [subtasks, setSubtasks] = React.useState<TaskSubtaskRow[]>([]);
  const [subtaskDraft, setSubtaskDraft] = React.useState("");
  const [attachments, setAttachments] = React.useState<TaskAttachmentRow[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadSubtasks = React.useCallback(async (taskId: string) => {
    try {
      setSubtasks(await taskSubtasksApi.list(taskId));
    } catch {
      setSubtasks([]);
    }
  }, []);

  const loadAttachments = React.useCallback(async (taskId: string) => {
    try {
      setAttachments(await taskAttachmentsApi.list(taskId));
    } catch {
      setAttachments([]);
    }
  }, []);

  /** Keep the board card's count for one task in sync after add/remove. */
  const bumpCount = (taskId: string, field: "subtasks" | "attachments", delta: number) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, [field]: Math.max(0, t[field] + delta) } : t)));
  };

  const reloadTasks = React.useCallback(async () => {
    try {
      const rows = await tasksApi.list();
      setTasks(rows.map(fromRow));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  // Load the shared company board from the server.
  React.useEffect(() => {
    if (!user) {
      setTasks([]);
      return;
    }
    void reloadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, reloadTasks]);

  // Keep the sidebar "All Tasks" badge in sync with how many tasks we have.
  React.useEffect(() => {
    writeAllTasksCount(tasks.length);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const moveCard = (status: StatusKey, taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target || target.status === status) return;
    // Optimistic move; re-sync from server if the save fails.
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
    void tasksApi.update(taskId, { status }).catch(() => reloadTasks());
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
    setComments([]);
    setCommentDraft("");
    setSubtasks([]);
    setSubtaskDraft("");
    setAttachments([]);
    setDialogOpen(true);
  };

  const openEdit = (task: AllTaskCard) => {
    setEditing({ ...task });
    setComments([]);
    setCommentDraft("");
    setSubtasks([]);
    setSubtaskDraft("");
    setAttachments([]);
    setDialogOpen(true);
    void loadComments(task.id);
    void loadSubtasks(task.id);
    void loadAttachments(task.id);
  };

  const addSubtask = () => {
    const title = subtaskDraft.trim();
    if (!editing || !title || !tasks.some((t) => t.id === editing.id)) return;
    const taskId = editing.id;
    setSubtaskDraft("");
    void (async () => {
      try {
        const row = await taskSubtasksApi.add(taskId, title);
        setSubtasks((prev) => [...prev, row]);
        bumpCount(taskId, "subtasks", 1);
      } catch {
        /* ignore */
      }
    })();
  };

  const toggleSubtask = (sub: TaskSubtaskRow) => {
    if (!editing) return;
    const next = !sub.done;
    setSubtasks((prev) => prev.map((s) => (s.id === sub.id ? { ...s, done: next } : s)));
    void taskSubtasksApi.update(editing.id, sub.id, { done: next }).catch(() => {
      setSubtasks((prev) => prev.map((s) => (s.id === sub.id ? { ...s, done: sub.done } : s)));
    });
  };

  const deleteSubtask = (sub: TaskSubtaskRow) => {
    if (!editing) return;
    const taskId = editing.id;
    setSubtasks((prev) => prev.filter((s) => s.id !== sub.id));
    bumpCount(taskId, "subtasks", -1);
    void taskSubtasksApi.remove(taskId, sub.id).catch(() => loadSubtasks(taskId));
  };

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editing || !tasks.some((t) => t.id === editing.id)) return;
    const taskId = editing.id;
    setUploading(true);
    void (async () => {
      try {
        const row = await taskAttachmentsApi.upload(taskId, file);
        setAttachments((prev) => [...prev, row]);
        bumpCount(taskId, "attachments", 1);
      } catch {
        /* ignore — file may be too big or a blocked type */
      } finally {
        setUploading(false);
      }
    })();
  };

  const deleteAttachment = (att: TaskAttachmentRow) => {
    if (!editing) return;
    const taskId = editing.id;
    setAttachments((prev) => prev.filter((a) => a.id !== att.id));
    bumpCount(taskId, "attachments", -1);
    void taskAttachmentsApi.remove(att.id).catch(() => loadAttachments(taskId));
  };

  const submitComment = () => {
    const text = commentDraft.trim();
    if (!editing || !text) return;
    const taskId = editing.id;
    // Only existing (saved) tasks can hold a thread — new ones have no server id yet.
    if (!tasks.some((t) => t.id === taskId)) return;
    setPostingComment(true);
    void (async () => {
      try {
        const row = await taskCommentsApi.add(taskId, text);
        setComments((prev) => [...prev, row]);
        setCommentDraft("");
        // Bump the card's comment count so the board badge updates immediately.
        setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, comments: t.comments + 1 } : t)));
      } catch {
        /* leave draft so the user can retry */
      } finally {
        setPostingComment(false);
      }
    })();
  };

  const saveTask = () => {
    if (!editing || !editing.title.trim()) return;
    const name = editing.assigneeName.trim();
    const card: AllTaskCard = {
      ...editing,
      title: editing.title.trim(),
      assigneeName: name,
      assigneeInitials: initialsFromName(name || "U"),
      assigneeColor: colorForName(name || editing.id),
      tags: editing.tags.map((t) => t.trim()).filter(Boolean),
    };
    const existing = tasks.find((t) => t.id === card.id);
    const prevAssignee = existing?.assigneeName.trim() ?? "";
    const assigneeChanged = normAssigneeToken(prevAssignee) !== normAssigneeToken(name);

    setDialogOpen(false);
    setEditing(null);

    void (async () => {
      let saved: AllTaskCard;
      try {
        if (existing) {
          saved = fromRow(await tasksApi.update(card.id, toWrite(card)));
          setTasks((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
        } else {
          saved = fromRow(await tasksApi.create(toWrite(card)));
          setTasks((prev) => [...prev, saved]);
        }
      } catch {
        // Save failed — re-sync so the board reflects the real server state.
        await reloadTasks();
        return;
      }

      if (!user || !assigneeChanged || !name) return;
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
          taskTitle: saved.title,
          taskLocalRef: saved.id,
        });
      } catch {
        /* non-blocking */
      }
    })();
  };

  const deleteTask = () => {
    if (!editing) return;
    const id = editing.id;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setDialogOpen(false);
    setEditing(null);
    void tasksApi.remove(id).catch(() => reloadTasks());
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
        ? "Notifications and activity"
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

  const isInboxView = viewFilter === "inbox";

  const showViewEmptyHint = SIDEBAR_TASK_VIEWS.has(viewFilter) && displayTasks.length === 0 && !isInboxView;
  const viewEmptyHintText = showViewEmptyHint ? emptySidebarViewHint(viewFilter, user) : "";

  const dialogTitle = editing?.title?.trim() ? editing.title : "New task";

  const userInitial = (user?.name?.[0] || user?.email?.[0] || "?").toUpperCase();

  // Theme-aware colours so the board follows light/dark mode (was hardcoded light).
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const cPageBg = theme.palette.background.default;
  const cSurface = theme.palette.background.paper;
  const cColumnBg = isDark ? "rgba(255,248,232,0.045)" : "#f1f2f4";
  const cBorder = theme.palette.divider;
  const cTextMain = theme.palette.text.primary;
  const cTextMuted = theme.palette.text.secondary;
  const cDashed = isDark ? "rgba(255,248,232,0.22)" : "#cbd5e1";

  return (
    <Box sx={{ bgcolor: cPageBg, minHeight: "100%", ml: { md: -3 }, mr: { md: -3 }, mt: { md: -3 }, mb: { md: -3 }, p: { xs: 2, md: 2.5 } }}>
      <Box sx={{ maxWidth: "100%" }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700, color: cTextMain, letterSpacing: "-0.02em" }}>
              {isInboxView ? "Inbox" : "All Tasks"}
            </Typography>
            {!isInboxView && filterCaption ? (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                {filterCaption}
              </Typography>
            ) : isInboxView ? (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                Notifications and activity
              </Typography>
            ) : null}
          </Box>
          {!isInboxView ? (
            <Button variant="contained" size="small" startIcon={<Add />} onClick={() => openCreate("TO DO")} sx={{ textTransform: "none", fontWeight: 600 }}>
              New task
            </Button>
          ) : null}
        </Stack>

        {isInboxView ? (
          <NotificationInbox />
        ) : (
          <>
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
              "& .Mui-selected": { color: `${cTextMain} !important` },
              "& .MuiTabs-indicator": { bgcolor: theme.palette.primary.main, height: 3, borderRadius: 1 },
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
              startIcon={<AutoAwesome sx={{ fontSize: 18, color: cTextMuted }} />}
              sx={{ textTransform: "none", fontWeight: 600, color: cTextMuted, border: "1px solid", borderColor: "divider", bgcolor: cSurface, px: 1.5 }}
            >
              Ask AI
            </Button>
            <IconButton size="small" sx={{ color: cTextMuted }} aria-label="Search tasks" onClick={scrollToFiltersAndSearch}>
              <Search fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              sx={{ color: cTextMuted }}
              aria-label="Open filters"
              onClick={() => filtersStripRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
            >
              <FilterList fontSize="small" />
            </IconButton>
            <IconButton size="small" disabled title="Board settings — coming soon" aria-label="Board settings (coming soon)" sx={{ color: cTextMuted }}>
              <Settings fontSize="small" />
            </IconButton>
            <Avatar sx={{ width: 28, height: 28, fontSize: "0.7rem", bgcolor: theme.palette.primary.main }}>{userInitial}</Avatar>
          </Stack>
        </Stack>

        <Paper
          ref={filtersStripRef}
          elevation={0}
          sx={{
            border: `1px solid ${cBorder}`,
            borderRadius: 2,
            px: 1.5,
            py: 1,
            mb: 1.5,
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1,
            bgcolor: cSurface,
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

        {loadError ? (
          <Alert severity="warning" sx={{ mb: 1.5 }} action={<Button color="inherit" size="small" onClick={() => reloadTasks()}>Retry</Button>}>
            Couldn’t load tasks from the server. Check your connection or sign in again.
          </Alert>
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
                    bgcolor: cColumnBg,
                    borderRadius: 2,
                    border: `1px solid ${cBorder}`,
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
                    sx={{ textTransform: "none", mb: 1, color: cTextMuted, border: `1px dashed ${cDashed}`, py: 0.5 }}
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
                            bgcolor: cSurface,
                            border: `1px solid ${cBorder}`,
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
                                border: "1px solid", borderColor: "divider",
                              }}
                            />
                          ) : null}
                          <Typography variant="body2" sx={{ fontWeight: 600, color: cTextMain, lineHeight: 1.35, mb: 1 }}>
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
                              <Stack direction="row" alignItems="center" spacing={0.25} sx={{ color: cTextMuted }}>
                                <ChatBubbleOutline sx={{ fontSize: 14 }} />
                                <Typography variant="caption">{task.comments}</Typography>
                              </Stack>
                            ) : null}
                            {dueLabel ? (
                              <Stack direction="row" alignItems="center" spacing={0.25} sx={{ color: cTextMuted }}>
                                <CalendarMonth sx={{ fontSize: 14 }} />
                                <Typography variant="caption">{dueLabel}</Typography>
                              </Stack>
                            ) : null}
                            {task.attachments > 0 ? (
                              <Stack direction="row" alignItems="center" spacing={0.25} sx={{ color: cTextMuted }}>
                                <AttachFile sx={{ fontSize: 14 }} />
                                <Typography variant="caption">{task.attachments}</Typography>
                              </Stack>
                            ) : null}
                            {task.tags.length > 0 ? <LabelOutlined sx={{ fontSize: 14, color: cTextMuted }} /> : null}
                            {task.priority === "low" || task.priority === "normal" ? (
                              <Flag sx={{ fontSize: 14, color: "#cbd5e1" }} />
                            ) : null}
                          </Stack>
                          {task.subtasks > 0 ? (
                            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mt: 1, color: cTextMuted }}>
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
          <Paper sx={{ border: `1px solid ${cBorder}`, overflow: "auto" }}>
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
          <Paper sx={{ p: 2, border: `1px solid ${cBorder}` }}>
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
                      sx={{ p: 1.25, cursor: "pointer", borderColor: cBorder }}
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
                            sx={{ p: 1, cursor: "pointer", borderColor: cBorder }}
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
          </>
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

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  Subtasks{subtasks.length > 0 ? ` (${subtasks.filter((s) => s.done).length}/${subtasks.length})` : ""}
                </Typography>
                {tasks.some((t) => t.id === editing.id) ? (
                  <>
                    <Stack spacing={0.25} sx={{ mb: 1 }}>
                      {subtasks.map((s) => (
                        <Stack key={s.id} direction="row" alignItems="center" spacing={0.5}>
                          <Checkbox size="small" checked={s.done} onChange={() => toggleSubtask(s)} sx={{ p: 0.5 }} />
                          <Typography
                            variant="body2"
                            sx={{
                              flex: 1,
                              textDecoration: s.done ? "line-through" : "none",
                              color: s.done ? "text.secondary" : "text.primary",
                              wordBreak: "break-word",
                            }}
                          >
                            {s.title}
                          </Typography>
                          <IconButton size="small" onClick={() => deleteSubtask(s)} aria-label="Delete subtask">
                            <Close sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Stack>
                      ))}
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <TextField
                        size="small"
                        fullWidth
                        placeholder="Add a subtask…"
                        value={subtaskDraft}
                        onChange={(e) => setSubtaskDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addSubtask();
                          }
                        }}
                      />
                      <Button variant="outlined" size="small" onClick={addSubtask} disabled={!subtaskDraft.trim()} sx={{ textTransform: "none" }}>
                        Add
                      </Button>
                    </Stack>
                  </>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Save the task first to add subtasks.
                  </Typography>
                )}
              </Box>

              <Divider />

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  Comments{comments.length > 0 ? ` (${comments.length})` : ""}
                </Typography>
                {tasks.some((t) => t.id === editing.id) ? (
                  <>
                    {commentsLoading ? (
                      <Typography variant="body2" color="text.secondary">
                        Loading…
                      </Typography>
                    ) : comments.length === 0 ? (
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        No comments yet. Start the discussion below.
                      </Typography>
                    ) : (
                      <Stack spacing={1} sx={{ mb: 1, maxHeight: 220, overflowY: "auto" }}>
                        {comments.map((c) => (
                          <Box key={c.id} sx={{ display: "flex", gap: 1 }}>
                            <Avatar sx={{ width: 26, height: 26, fontSize: "0.65rem", bgcolor: colorForName(c.authorName || c.id) }}>
                              {initialsFromName(c.authorName || "?")}
                            </Avatar>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Stack direction="row" spacing={0.75} alignItems="baseline">
                                <Typography variant="caption" sx={{ fontWeight: 700, color: cTextMain }}>
                                  {c.authorName || "Someone"}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {new Date(c.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                                </Typography>
                              </Stack>
                              <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                                {c.body}
                              </Typography>
                            </Box>
                          </Box>
                        ))}
                      </Stack>
                    )}
                    <Stack direction="row" spacing={1} alignItems="flex-start">
                      <TextField
                        size="small"
                        fullWidth
                        multiline
                        maxRows={4}
                        placeholder="Write a comment…"
                        value={commentDraft}
                        onChange={(e) => setCommentDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                            e.preventDefault();
                            submitComment();
                          }
                        }}
                      />
                      <Button
                        variant="contained"
                        size="small"
                        onClick={submitComment}
                        disabled={!commentDraft.trim() || postingComment}
                        sx={{ textTransform: "none", mt: 0.25 }}
                      >
                        {postingComment ? "…" : "Send"}
                      </Button>
                    </Stack>
                  </>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Save the task first to start a discussion.
                  </Typography>
                )}
              </Box>

              <Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  Attachments{attachments.length > 0 ? ` (${attachments.length})` : ""}
                </Typography>
                {tasks.some((t) => t.id === editing.id) ? (
                  <>
                    <Stack spacing={0.5} sx={{ mb: 1 }}>
                      {attachments.map((a) => (
                        <Stack key={a.id} direction="row" alignItems="center" spacing={0.75}>
                          <AttachFile sx={{ fontSize: 16, color: "text.secondary" }} />
                          <Typography
                            variant="body2"
                            component="a"
                            href="#"
                            onClick={async (e) => {
                              e.preventDefault();
                              // downloadUrl now fetches a short-lived token (async); open after it resolves.
                              const win = window.open("", "_blank", "noopener,noreferrer");
                              const url = await taskAttachmentsApi.downloadUrl(a.id);
                              if (!url) { win?.close(); return; }
                              if (win) win.location.href = url;
                              else window.open(url, "_blank", "noopener,noreferrer");
                            }}
                            sx={{
                              flex: 1,
                              color: "primary.main",
                              textDecoration: "none",
                              wordBreak: "break-all",
                              cursor: "pointer",
                              "&:hover": { textDecoration: "underline" },
                            }}
                          >
                            {a.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {formatBytes(a.sizeBytes)}
                          </Typography>
                          <IconButton size="small" onClick={() => deleteAttachment(a)} aria-label="Delete attachment">
                            <Close sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Stack>
                      ))}
                    </Stack>
                    <input ref={fileInputRef} type="file" hidden onChange={onPickFile} />
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<AttachFile />}
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      sx={{ textTransform: "none" }}
                    >
                      {uploading ? "Uploading…" : "Attach file"}
                    </Button>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                      Up to 10 MB — images, PDF, Office docs, text, or ZIP.
                    </Typography>
                  </>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Save the task first to attach files.
                  </Typography>
                )}
              </Box>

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
