import React from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import {
  Box,
  Typography,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Divider,
  Avatar,
  Collapse,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Snackbar,
  Alert,
  useTheme,
} from "@mui/material";
import {
  MailOutline,
  TaskAlt,
  ViewKanban,
  Tag,
  Add,
  InsertDriveFileOutlined,
  Reply,
  ChatBubbleOutline,
  PersonOutline,
  Search,
  Tune,
  ChevronLeft,
  ExpandMore,
  FormatListBulleted,
  LockOutlined,
  CalendarMonth,
  VisibilityOff,
} from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import {
  dmPeerIdFromNotification,
  dmUnreadCountsByPeer,
  teamsApi,
  usersApi,
  workspaceNotificationsApi,
  type ColleagueRow,
} from "../utils/api";
import { readAllTasksCount, subscribeAllTasksCount } from "../utils/homeTaskStorage";
import {
  buildAllTasksItemUrl,
  buildSpaceDeepLink,
  cloneSpace,
  spaceViewMatchesLocation,
  SPACE_COLOR_PRESETS,
  type CustomSpaceV2 as CustomSpace,
  type SpaceFile,
  type SpaceView,
  type TaskLayoutTab,
} from "../utils/homeSpaceItems";
import { CRM_TASK_PATHS } from "../workspace";
import SpaceContextMenu, { type SpaceContextTarget, type SpaceMenuAction } from "./SpaceContextMenu";
import ShareSpaceDialog, { type ShareSpaceDialogTarget } from "./ShareSpaceDialog";
import { homeSpacesApi } from "../utils/api";
import { buildSidebarCustomSpaces, filterOwnedSpacesForStorage } from "../utils/homeSpaceSharing";

export type HomeSidebarPaths = {
  allTasks: string;
  group: string;
};

const CUSTOM_SPACES_KEY = "home-sidebar-custom-spaces:v1";
const BUILTIN_SPACE_META_KEY = "home-sidebar-builtin-spaces:v1";

type BuiltinSpaceMeta = Record<string, { favorite?: boolean; hidden?: boolean; description?: string }>;

function loadBuiltinSpaceMeta(): BuiltinSpaceMeta {
  try {
    const raw = localStorage.getItem(BUILTIN_SPACE_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as BuiltinSpaceMeta) : {};
  } catch {
    return {};
  }
}

function saveBuiltinSpaceMeta(meta: BuiltinSpaceMeta) {
  try {
    localStorage.setItem(BUILTIN_SPACE_META_KEY, JSON.stringify(meta));
  } catch {
    /* ignore */
  }
}

function parseSpaceMeta(o: Record<string, unknown>) {
  return {
    favorite: !!o.favorite,
    hidden: !!o.hidden,
    archived: !!o.archived,
    color: typeof o.color === "string" ? o.color : undefined,
    icon: typeof o.icon === "string" ? o.icon.trim().slice(0, 2) : undefined,
    description: typeof o.description === "string" ? o.description : undefined,
  };
}

type BookmarkEntry = { label: string; path: string };

const TASK_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "All tasks (no filter)" },
  { value: "my", label: "Assigned to me" },
  { value: "inbox", label: "Inbox" },
  { value: "replies", label: "Replies (has comments)" },
  { value: "assigned", label: "Assigned comments (mine)" },
  { value: "today", label: "Today & overdue" },
];

/** Home rail (Inbox, Replies, …): All Tasks opens in list layout, not kanban board. */
const HOME_RAIL_LIST_VIEWS = new Set(["inbox", "my", "replies", "assigned", "today"]);

const AVATAR_COLORS = ["#6366f1", "#0ea5e9", "#ec4899", "#14b8a6", "#f97316", "#8b5cf6"];

function colorForKey(s: string): string {
  if (!s.trim()) return "#64748b";
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[h]!;
}

function parseLayout(v: unknown): TaskLayoutTab {
  return v === "list" || v === "due" ? v : "board";
}

function parseSpaceViewRow(v: unknown): SpaceView | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const id = typeof o.id === "string" ? o.id : `v-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const label = typeof o.label === "string" ? o.label.trim() : "";
  if (!label) return null;
  const layout = parseLayout(o.layout);
  const taskView = typeof o.taskView === "string" ? o.taskView.trim() : "";
  const href = typeof o.href === "string" ? o.href.trim() : "";
  return {
    id,
    label,
    layout,
    taskView: taskView || undefined,
    href: href || undefined,
  };
}

function parseSpaceFileRow(f: unknown): SpaceFile | null {
  if (!f || typeof f !== "object") return null;
  const o = f as Record<string, unknown>;
  const id = typeof o.id === "string" ? o.id : "";
  const name = typeof o.name === "string" ? o.name.trim() : "";
  if (!id || !name) return null;
  const views = Array.isArray(o.views) ? o.views.map(parseSpaceViewRow).filter((x): x is SpaceView => x != null) : [];
  return { id, name, views };
}

function loadCustomSpaces(): CustomSpace[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SPACES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((x): CustomSpace | null => {
        if (!x || typeof x !== "object") return null;
        const o = x as Record<string, unknown>;
        const id = typeof o.id === "string" ? o.id : "";
        const name = typeof o.name === "string" ? o.name.trim() : "";
        if (!id || !name) return null;

        if (Array.isArray(o.files)) {
          const files = o.files.map(parseSpaceFileRow).filter((f): f is SpaceFile => f != null);
          const spaceViews = Array.isArray(o.spaceViews)
            ? o.spaceViews.map(parseSpaceViewRow).filter((v): v is SpaceView => v != null)
            : [];
          return { id, name, files, spaceViews, ...parseSpaceMeta(o) };
        }

        let files: SpaceFile[] = [];

        if (Array.isArray(o.items)) {
          const flat = o.items
            .map((it): SpaceView | null => {
              if (!it || typeof it !== "object") return null;
              const i = it as Record<string, unknown>;
              const iid = typeof i.id === "string" ? i.id : `it-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
              const label = typeof i.label === "string" ? i.label.trim() : "";
              if (!label) return null;
              const layout = parseLayout(i.layout);
              const taskView = typeof i.taskView === "string" ? i.taskView.trim() : "";
              const href = typeof i.href === "string" ? i.href.trim() : "";
              return {
                id: iid,
                label,
                layout,
                taskView: taskView || undefined,
                href: href || undefined,
              };
            })
            .filter((v): v is SpaceView => v != null);

          files = flat.map((row) => {
            const innerLabel = row.layout === "board" ? "Board" : row.layout === "list" ? "List" : "Due dates";
            return {
              id: `f-${row.id}`,
              name: row.label,
              views: [
                {
                  id: row.id,
                  label: innerLabel,
                  layout: row.layout,
                  taskView: row.taskView,
                  href: row.href,
                },
              ],
            };
          });
        } else if (Array.isArray(o.bookmarks)) {
          files = o.bookmarks
            .map((b, idx): SpaceFile | null => {
              if (!b || typeof b !== "object") return null;
              const book = b as BookmarkEntry;
              if (typeof book.label !== "string" || typeof book.path !== "string") return null;
              const label = book.label.trim();
              const path = book.path.trim();
              if (!label || !path) return null;
              return {
                id: `f-mig-${id}-${idx}`,
                name: label,
                views: [{ id: `v-mig-${id}-${idx}`, label: "Link", layout: "board" as const, href: path }],
              };
            })
            .filter((f): f is SpaceFile => f != null);
        }

        return { id, name, files, spaceViews: [], ...parseSpaceMeta(o) };
      })
      .filter((x): x is CustomSpace => x != null);
  } catch {
    return [];
  }
}

function saveCustomSpaces(rows: CustomSpace[]) {
  try {
    localStorage.setItem(CUSTOM_SPACES_KEY, JSON.stringify(filterOwnedSpacesForStorage(rows)));
  } catch {
    /* ignore */
  }
}

function colleagueLabel(c: ColleagueRow): string {
  const n = (c.name || "").trim();
  return n || c.email;
}

function colleagueInitial(c: ColleagueRow): string {
  const label = colleagueLabel(c);
  const p = label.split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  if (p.length === 1) return p[0]!.slice(0, 2).toUpperCase();
  return `${p[0]![0]}${p[p.length - 1]![0]}`.toUpperCase();
}

type Props = {
  paths: HomeSidebarPaths;
  mutedColor: string;
  activeBg: string;
  activeColor: string;
  onCloseMobile?: () => void;
  /** ClickUp-style: collapse the Home rail */
  onToggleCollapse?: () => void;
};

export default function HomeSidebarPanel({ paths, mutedColor, activeBg, activeColor, onCloseMobile, onToggleCollapse }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, company } = useAuth();

  const taskView = (searchParams.get("view") || "").toLowerCase();
  const isAllTasksPath = location.pathname === paths.allTasks || location.pathname.startsWith(`${paths.allTasks}/`);
  const allTasksSelected = isAllTasksPath && !searchParams.get("view");

  const dmPeerId = React.useMemo(() => {
    const m = location.pathname.match(/^\/app\/tasks\/dm\/([^/]+)\/?$/);
    if (!m?.[1]) return null;
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return m[1];
    }
  }, [location.pathname]);

  const [allTasksCount, setAllTasksCount] = React.useState(() => readAllTasksCount());
  const [teams, setTeams] = React.useState<Array<{ id: string; name: string }>>([]);
  const [colleagues, setColleagues] = React.useState<ColleagueRow[]>([]);
  const [colleaguesLoadFailed, setColleaguesLoadFailed] = React.useState(false);
  const [customSpaces, setCustomSpaces] = React.useState<CustomSpace[]>(() =>
    filterOwnedSpacesForStorage(loadCustomSpaces())
  );
  const [expandedFiles, setExpandedFiles] = React.useState<Record<string, boolean>>({});
  const [builtinSpaceMeta, setBuiltinSpaceMeta] = React.useState<BuiltinSpaceMeta>(() => loadBuiltinSpaceMeta());
  const [spaceContextMenu, setSpaceContextMenu] = React.useState<null | {
    target: SpaceContextTarget;
    position: { top: number; left: number };
  }>(null);
  const [spaceActionsMenu, setSpaceActionsMenu] = React.useState<null | { spaceId: string; anchor: HTMLElement }>(null);
  const [spaceColorDialog, setSpaceColorDialog] = React.useState<null | { spaceId: string }>(null);
  const [spaceColorPick, setSpaceColorPick] = React.useState<string>(SPACE_COLOR_PRESETS[0]);
  const [spaceIconPick, setSpaceIconPick] = React.useState("");
  const [spaceSharingDialog, setSpaceSharingDialog] = React.useState<ShareSpaceDialogTarget | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [hiddenSpacesOpen, setHiddenSpacesOpen] = React.useState(true);
  const [spaceFileDialog, setSpaceFileDialog] = React.useState<null | { spaceId: string }>(null);
  const [newFileName, setNewFileName] = React.useState("");
  const [spaceViewDialog, setSpaceViewDialog] = React.useState<null | { spaceId: string; fileId?: string; fileName?: string }>(null);
  const [svLabel, setSvLabel] = React.useState("");
  const [svLayout, setSvLayout] = React.useState<TaskLayoutTab>("board");
  const [svTaskView, setSvTaskView] = React.useState("");
  const [svHref, setSvHref] = React.useState("");
  const [taskSearchOpen, setTaskSearchOpen] = React.useState(false);
  const [taskSearchDraft, setTaskSearchDraft] = React.useState("");
  const [inboxUnread, setInboxUnread] = React.useState(0);
  const [dmUnreadByPeer, setDmUnreadByPeer] = React.useState<Record<string, number>>({});
  const [dmPopup, setDmPopup] = React.useState<null | { peerUserId: string; senderName: string; preview: string }>(
    null
  );
  const dmNotifInitRef = React.useRef(false);
  const dmNotifSeenIdsRef = React.useRef<Set<string>>(new Set());
  const close = () => onCloseMobile?.();

  const dmUnreadTotal = React.useMemo(
    () => Object.values(dmUnreadByPeer).reduce((sum, n) => sum + n, 0),
    [dmUnreadByPeer]
  );

  const refreshNotifications = React.useCallback(() => {
    if (!user) {
      setInboxUnread(0);
      setDmUnreadByPeer({});
      return;
    }
    workspaceNotificationsApi
      .list()
      .then((rows) => {
        setInboxUnread(rows.filter((n) => !n.readAt).length);
        const dmRows = rows.filter((n) => !n.readAt && n.type === "DIRECT_MESSAGE");
        setDmUnreadByPeer(dmUnreadCountsByPeer(rows));

        if (!dmNotifInitRef.current) {
          dmNotifSeenIdsRef.current = new Set(dmRows.map((n) => n.id));
          dmNotifInitRef.current = true;
          return;
        }

        for (const n of dmRows) {
          if (dmNotifSeenIdsRef.current.has(n.id)) continue;
          dmNotifSeenIdsRef.current.add(n.id);
          const peerId = dmPeerIdFromNotification(n);
          if (!peerId || peerId === dmPeerId) continue;
          const senderName =
            n.actor?.name?.trim() || n.actor?.email?.split("@")[0] || n.title.replace(/ sent you a message/i, "") || "Someone";
          setDmPopup({
            peerUserId: peerId,
            senderName,
            preview: (n.body || "New message").slice(0, 120),
          });
          break;
        }
      })
      .catch(() => {
        setInboxUnread(0);
        setDmUnreadByPeer({});
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, dmPeerId]);

  React.useEffect(() => {
    refreshNotifications();
    const id = window.setInterval(refreshNotifications, 8000);
    const onChanged = () => refreshNotifications();
    window.addEventListener("workspace-notifications-changed", onChanged);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("workspace-notifications-changed", onChanged);
    };
  }, [refreshNotifications]);

  React.useEffect(() => {
    if (dmPeerId) refreshNotifications();
  }, [dmPeerId, refreshNotifications]);

  React.useEffect(() => subscribeAllTasksCount(() => setAllTasksCount(readAllTasksCount())), []);

  const refreshSharedSpaces = React.useCallback(() => {
    if (!user?.id) return;
    homeSpacesApi
      .list()
      .then((rows) => {
        setCustomSpaces(buildSidebarCustomSpaces(loadCustomSpaces(), rows, user.id));
      })
      .catch(() => {
        /* keep local-only spaces */
      });
  }, [user?.id]);

  React.useEffect(() => {
    refreshSharedSpaces();
    const intervalId = window.setInterval(refreshSharedSpaces, 30_000);
    const onFocus = () => refreshSharedSpaces();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshSharedSpaces]);

  const loadSidebarData = React.useCallback(async () => {
    setColleaguesLoadFailed(false);
    const results = await Promise.allSettled([teamsApi.list(), usersApi.colleagues()]);
    const [tr, colr] = results;

    if (tr.status === "fulfilled" && Array.isArray(tr.value)) {
      const teamRows = tr.value
        .map((row: { id?: string; name?: string }) => ({ id: String(row.id || ""), name: String(row.name || "Team") }))
        .filter((row) => row.id);
      setTeams(teamRows);
    } else {
      setTeams([]);
    }

    if (colr.status === "fulfilled" && Array.isArray(colr.value)) {
      setColleagues(colr.value);
      setColleaguesLoadFailed(false);
    } else {
      setColleagues([]);
      setColleaguesLoadFailed(true);
    }
  }, []);

  React.useEffect(() => {
    loadSidebarData();
  }, [loadSidebarData]);

  const navigateTasks = (view?: string) => {
    const q = new URLSearchParams();
    if (view) q.set("view", view);
    if (view && HOME_RAIL_LIST_VIEWS.has(view)) q.set("tab", "list");
    const s = q.toString();
    navigate({ pathname: paths.allTasks, search: s ? `?${s}` : "" });
    close();
  };

  const openBoardSearch = () => {
    setTaskSearchDraft("");
    setTaskSearchOpen(true);
  };

  const submitBoardSearch = () => {
    const t = taskSearchDraft.trim();
    const q = new URLSearchParams();
    if (t) q.set("q", t);
    q.set("focus", "search");
    navigate({ pathname: paths.allTasks, search: `?${q.toString()}` });
    setTaskSearchOpen(false);
    close();
  };

  const openBoardFilters = () => {
    navigate({ pathname: paths.allTasks, search: "?filters=1" });
    close();
  };

  const quickCreateTask = () => {
    navigate({ pathname: paths.allTasks, search: "?new=1" });
    close();
  };

  const navigateGroupCompose = (prefix: string) => {
    const q = new URLSearchParams();
    if (prefix.trim()) q.set("compose", prefix);
    navigate(q.toString() ? `${paths.group}?${q.toString()}` : paths.group);
    close();
  };

  const addCustomSpace = () => {
    const name = window.prompt("Space name");
    if (!name?.trim()) return;
    const row: CustomSpace = { id: `sp-${Date.now()}`, name: name.trim(), files: [], spaceViews: [] };
    const next = [...customSpaces, row];
    setCustomSpaces(next);
    saveCustomSpaces(next);
  };

  const fileExpandKey = (spaceId: string, fileId: string) => `${spaceId}:${fileId}`;
  const isFileExpanded = (spaceId: string, fileId: string) => expandedFiles[fileExpandKey(spaceId, fileId)] !== false;
  const toggleFileExpanded = (spaceId: string, fileId: string) => {
    const k = fileExpandKey(spaceId, fileId);
    setExpandedFiles((p) => {
      const cur = p[k] !== false;
      return { ...p, [k]: !cur };
    });
  };

  const openAddFile = (spaceId: string) => {
    setNewFileName("");
    setSpaceFileDialog({ spaceId });
  };

  const saveNewFile = () => {
    if (!spaceFileDialog || !newFileName.trim()) return;
    const file: SpaceFile = {
      id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: newFileName.trim(),
      views: [],
    };
    const next = customSpaces.map((s) =>
      s.id === spaceFileDialog.spaceId ? { ...s, files: [...s.files, file], spaceViews: s.spaceViews ?? [] } : s
    );
    setCustomSpaces(next);
    saveCustomSpaces(next);
    setSpaceFileDialog(null);
  };

  const openAddViewToSpace = (spaceId: string) => {
    setSvLabel("");
    setSvLayout("board");
    setSvTaskView("");
    setSvHref("");
    setSpaceViewDialog({ spaceId });
  };

  const openAddViewToFile = (spaceId: string, fileId: string, fileName: string) => {
    setSvLabel("");
    setSvLayout("board");
    setSvTaskView("");
    setSvHref("");
    setSpaceViewDialog({ spaceId, fileId, fileName });
  };

  const saveNewView = () => {
    if (!spaceViewDialog || !svLabel.trim()) return;
    const view: SpaceView = {
      id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label: svLabel.trim(),
      layout: svLayout,
      taskView: svTaskView.trim() || undefined,
      href: svHref.trim() || undefined,
    };
    const next = customSpaces.map((s) => {
      if (s.id !== spaceViewDialog.spaceId) return s;
      const fid = spaceViewDialog.fileId;
      if (fid) {
        return {
          ...s,
          spaceViews: s.spaceViews ?? [],
          files: s.files.map((f) => (f.id === fid ? { ...f, views: [...f.views, view] } : f)),
        };
      }
      return {
        ...s,
        spaceViews: [...(s.spaceViews ?? []), view],
        files: s.files,
      };
    });
    setCustomSpaces(next);
    saveCustomSpaces(next);
    setSpaceViewDialog(null);
  };

  const addQuickView = (
    spaceId: string,
    label: string,
    layout: TaskLayoutTab,
    opts?: { fileId?: string; href?: string; taskView?: string }
  ) => {
    const view: SpaceView = {
      id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label,
      layout,
      href: opts?.href,
      taskView: opts?.taskView,
    };
    const next = customSpaces.map((s) => {
      if (s.id !== spaceId) return s;
      if (opts?.fileId) {
        return {
          ...s,
          spaceViews: s.spaceViews ?? [],
          files: s.files.map((f) => (f.id === opts.fileId ? { ...f, views: [...f.views, view] } : f)),
        };
      }
      return { ...s, spaceViews: [...(s.spaceViews ?? []), view], files: s.files };
    });
    setCustomSpaces(next);
    saveCustomSpaces(next);
    setToast(`Added “${label}”`);
  };

  const addQuickFile = (
    spaceId: string,
    name: string,
    withDefaultView?: { label: string; layout: TaskLayoutTab }
  ) => {
    const fileId = `f-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const views: SpaceView[] = withDefaultView
      ? [
          {
            id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            label: withDefaultView.label,
            layout: withDefaultView.layout,
          },
        ]
      : [];
    const file: SpaceFile = { id: fileId, name, views };
    const next = customSpaces.map((s) =>
      s.id === spaceId ? { ...s, files: [...s.files, file], spaceViews: s.spaceViews ?? [] } : s
    );
    setCustomSpaces(next);
    saveCustomSpaces(next);
    setExpandedFiles((p) => ({ ...p, [`${spaceId}:${fileId}`]: true }));
    setToast(`Added “${name}”`);
  };

  const sortSpaceItemsAz = (spaceId: string) => {
    const next = customSpaces.map((s) => {
      if (s.id !== spaceId) return s;
      return {
        ...s,
        files: [...s.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })),
        spaceViews: [...(s.spaceViews ?? [])].sort((a, b) =>
          a.label.localeCompare(b.label, undefined, { sensitivity: "base" })
        ),
      };
    });
    setCustomSpaces(next);
    saveCustomSpaces(next);
    setToast("Sorted items A to Z");
  };

  const applySpaceFromTemplate = (spaceId: string) => {
    const choice = window.prompt('Template: type "project" or "client"', "project");
    if (!choice) return;
    const key = choice.trim().toLowerCase();
    const bundles: Record<string, Array<{ name: string; layout: TaskLayoutTab }>> = {
      project: [
        { name: "Backlog", layout: "list" },
        { name: "Sprint board", layout: "board" },
      ],
      client: [{ name: "Requests", layout: "list" }],
    };
    const files = bundles[key];
    if (!files) {
      setToast('Unknown template — use "project" or "client"');
      return;
    }
    const stamp = Date.now();
    const newFiles: SpaceFile[] = files.map((f, i) => ({
      id: `f-${stamp}-${i}`,
      name: f.name,
      views: [{ id: `v-${stamp}-${i}`, label: f.layout === "list" ? "List" : "Board", layout: f.layout }],
    }));
    const next = customSpaces.map((s) =>
      s.id === spaceId ? { ...s, files: [...s.files, ...newFiles], spaceViews: s.spaceViews ?? [] } : s
    );
    setCustomSpaces(next);
    saveCustomSpaces(next);
    setToast(`Applied ${key} template`);
  };

  const viewRowSecondary = (view: SpaceView): string => {
    const layout = view.layout === "board" ? "Board view" : view.layout === "list" ? "List view" : "Due dates";
    const fv = TASK_FILTER_OPTIONS.find((o) => o.value === (view.taskView || ""));
    const parts = [layout];
    if (fv?.value) parts.push(fv.label);
    if (view.href?.trim()) parts.push("Custom link");
    return parts.join(" · ");
  };

  const viewRowIcon = (view: SpaceView) =>
    view.layout === "list" ? (
      <FormatListBulleted sx={{ fontSize: 15 }} />
    ) : view.layout === "due" ? (
      <CalendarMonth sx={{ fontSize: 15 }} />
    ) : (
      <ViewKanban sx={{ fontSize: 15 }} />
    );

  const updateCustomSpace = (spaceId: string, patch: Partial<CustomSpace>) => {
    const next = customSpaces.map((s) => (s.id === spaceId ? { ...s, ...patch } : s));
    setCustomSpaces(next);
    saveCustomSpaces(next);
  };

  const openSpaceContextMenu = (e: React.MouseEvent, target: SpaceContextTarget) => {
    e.preventDefault();
    e.stopPropagation();
    setSpaceContextMenu({ target, position: { top: e.clientY, left: e.clientX } });
  };

  const handleSpaceMenuAction = (action: SpaceMenuAction, t: SpaceContextTarget) => {
    const link = buildSpaceDeepLink(t.spaceId, paths.allTasks);

    if (t.isBuiltin) {
      const meta = { ...builtinSpaceMeta };
      const row = meta[t.spaceId] ?? {};

      if (action.type === "copy-link") {
        void navigator.clipboard?.writeText(`${window.location.origin}${link}`);
        setToast("Link copied");
        return;
      }
      if (action.type === "hide-space") {
        meta[t.spaceId] = { ...row, hidden: !row.hidden };
        setBuiltinSpaceMeta(meta);
        saveBuiltinSpaceMeta(meta);
        setToast(!row.hidden ? "Space hidden from sidebar" : "Space shown in sidebar");
        return;
      }
      if (action.type === "more" && action.item === "space-settings") {
        const desc = window.prompt("Space description", row.description ?? "");
        if (desc === null) return;
        meta[t.spaceId] = { ...row, description: desc.trim() };
        setBuiltinSpaceMeta(meta);
        saveBuiltinSpaceMeta(meta);
        setToast("Space settings saved");
        return;
      }
      if (action.type === "import" || action.type === "template" || action.type === "create-new") {
        setToast("Create and import options apply to custom spaces only");
        return;
      }
      if (action.type === "more") {
        setToast("Not available for this space");
        return;
      }
      if (action.type === "sharing") {
        setSpaceSharingDialog({ spaceId: t.spaceId, spaceName: t.spaceName });
        return;
      }
      setToast("Not available for this space");
      return;
    }

    const space = customSpaces.find((s) => s.id === t.spaceId);
    if (!space) return;

    switch (action.type) {
      case "rename": {
        const name = window.prompt("Rename space", space.name);
        if (!name?.trim()) return;
        updateCustomSpace(t.spaceId, { name: name.trim() });
        setToast("Space renamed");
        break;
      }
      case "copy-link": {
        void navigator.clipboard?.writeText(`${window.location.origin}${link}`);
        setToast("Link copied");
        break;
      }
      case "create-new":
        switch (action.item) {
          case "list":
            addQuickView(t.spaceId, "List", "list");
            break;
          case "doc":
            addQuickFile(t.spaceId, "Doc", { label: "Doc", layout: "list" });
            break;
          case "form":
            addQuickFile(t.spaceId, "Form", { label: "Form", layout: "list" });
            break;
          case "dashboard":
            addQuickView(t.spaceId, "Dashboard", "board", { href: "/app/dashboard" });
            break;
          case "whiteboard":
            addQuickFile(t.spaceId, "Whiteboard", { label: "Board", layout: "board" });
            break;
          case "folder":
            addQuickFile(t.spaceId, "New Folder");
            break;
          case "from-template":
            applySpaceFromTemplate(t.spaceId);
            break;
          case "import":
            setToast("Import — CSV and integrations coming soon");
            break;
        }
        break;
      case "import":
        setToast(`Import from ${action.item} — coming soon`);
        break;
      case "template":
        if (action.item === "browse") {
          applySpaceFromTemplate(t.spaceId);
        } else {
          setToast("Save as template — coming soon");
        }
        break;
      case "more":
        switch (action.item) {
          case "space-settings": {
            const desc = window.prompt("Space description", space.description ?? "");
            if (desc !== null) updateCustomSpace(t.spaceId, { description: desc.trim() });
            setSpaceColorPick(space.color || colorForKey(space.id));
            setSpaceIconPick((space.icon || space.name.slice(0, 1)).toUpperCase());
            setSpaceColorDialog({ spaceId: t.spaceId });
            break;
          }
          case "task-ids":
            setToast("Customize Task IDs — coming soon");
            break;
          case "billable-tracking":
            setToast("Billable time tracking enabled for this space");
            break;
          case "billable-settings":
            setToast("Billable tracking settings — coming soon");
            break;
          case "sort-a-z":
            sortSpaceItemsAz(t.spaceId);
            break;
        }
        break;
      case "color-icon":
        setSpaceColorPick(space.color || colorForKey(space.id));
        setSpaceIconPick((space.icon || space.name.slice(0, 1)).toUpperCase());
        setSpaceColorDialog({ spaceId: t.spaceId });
        break;
      case "automations":
        setToast("Automations — connect triggers in a future update");
        break;
      case "custom-fields":
        navigate({ pathname: paths.allTasks, search: "?panel=fields" });
        close();
        break;
      case "task-statuses":
        navigate({ pathname: paths.allTasks, search: "?panel=statuses" });
        close();
        break;
      case "hide-space": {
        updateCustomSpace(t.spaceId, { hidden: !space.hidden });
        setToast(!space.hidden ? "Space hidden from sidebar" : "Space shown in sidebar");
        break;
      }
      case "duplicate": {
        const copy = cloneSpace(space);
        const next = [...customSpaces, copy];
        setCustomSpaces(next);
        saveCustomSpaces(next);
        setToast(`Duplicated as “${copy.name}”`);
        break;
      }
      case "archive": {
        updateCustomSpace(t.spaceId, { archived: !space.archived });
        setToast(space.archived ? "Space restored" : "Space archived");
        break;
      }
      case "delete": {
        if (!window.confirm(`Delete space “${space.name}”? Files and views inside it will be removed.`)) return;
        const next = customSpaces.filter((s) => s.id !== t.spaceId);
        setCustomSpaces(next);
        saveCustomSpaces(next);
        setToast("Space deleted");
        break;
      }
      case "sharing":
        setSpaceSharingDialog({ spaceId: t.spaceId, spaceName: t.spaceName });
        break;
      default:
        break;
    }
  };

  const saveSpaceColorIcon = () => {
    if (!spaceColorDialog) return;
    updateCustomSpace(spaceColorDialog.spaceId, {
      color: spaceColorPick,
      icon: spaceIconPick.trim().slice(0, 2) || undefined,
    });
    setSpaceColorDialog(null);
    setToast("Color & icon updated");
  };

  const spaceIconBadge = (name: string, color?: string, icon?: string) => (
    <Box
      sx={{
        width: 18,
        height: 18,
        borderRadius: 0.75,
        bgcolor: color || colorForKey(name),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "0.62rem",
        fontWeight: 800,
        color: "#fff",
        flexShrink: 0,
      }}
    >
      {(icon || name.slice(0, 1)).toUpperCase()}
    </Box>
  );

  const visibleCustomSpaces = customSpaces.filter((s) => !s.hidden && !s.archived);
  const hiddenCustomSpaces = customSpaces.filter((s) => s.hidden && !s.archived);
  const allTasksHidden = !!builtinSpaceMeta["builtin:all-tasks"]?.hidden;
  const hiddenSpaceCount = hiddenCustomSpaces.length + (allTasksHidden ? 1 : 0);

  const unhideBuiltinSpace = (spaceId: string) => {
    const meta = { ...builtinSpaceMeta };
    const row = meta[spaceId] ?? {};
    meta[spaceId] = { ...row, hidden: false };
    setBuiltinSpaceMeta(meta);
    saveBuiltinSpaceMeta(meta);
    setToast("Space shown in sidebar");
  };

  const theme = useTheme();
  const subtle = theme.palette.text.secondary;

  const navSelected = (view: string) => isAllTasksPath && taskView === view;

  const sortedColleagues = React.useMemo(() => {
    const list = [...colleagues];
    list.sort((a, b) => {
      const ay = a.id === user?.id ? 1 : 0;
      const by = b.id === user?.id ? 1 : 0;
      if (ay !== by) return ay - by;
      return colleagueLabel(a).localeCompare(colleagueLabel(b), undefined, { sensitivity: "base" });
    });
    return list;
  }, [colleagues, user?.id]);

  const colleaguesForList = React.useMemo((): ColleagueRow[] => {
    if (sortedColleagues.length > 0) return sortedColleagues;
    if (colleaguesLoadFailed && user) {
      return [
        {
          id: user.id,
          name: user.name ?? null,
          email: user.email,
          displayId: user.displayId ?? "",
        },
      ];
    }
    return [];
  }, [sortedColleagues, colleaguesLoadFailed, user]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", bgcolor: "background.paper" }}>
      <Box sx={{ px: 1.25, py: 1, display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid", borderBottomColor: "divider" }}>
        <Typography sx={{ fontWeight: 700, fontSize: "1rem", color: "text.primary" }}>Home</Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
          <IconButton size="small" sx={{ color: subtle }} aria-label="Search tasks" onClick={openBoardSearch} title="Search tasks">
            <Search fontSize="small" />
          </IconButton>
          <IconButton size="small" sx={{ color: subtle }} aria-label="Filters" onClick={openBoardFilters} title="Status & filters on board">
            <Tune fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            sx={{ color: subtle }}
            aria-label={onToggleCollapse ? "Collapse sidebar" : "Back"}
            onClick={() => (onToggleCollapse ? onToggleCollapse() : navigate(-1))}
            title={onToggleCollapse ? "Collapse sidebar" : "Back"}
          >
            <ChevronLeft fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            sx={{ color: subtle, bgcolor: "action.selected", borderRadius: 1 }}
            aria-label="Quick create task"
            onClick={quickCreateTask}
            title="New task"
          >
            <Add fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      <Dialog open={taskSearchOpen} onClose={() => setTaskSearchOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>Search tasks</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            size="small"
            margin="dense"
            placeholder="Task title, assignee, tag…"
            value={taskSearchDraft}
            onChange={(e) => setTaskSearchDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submitBoardSearch();
              }
            }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setTaskSearchOpen(false)} sx={{ textTransform: "none" }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={submitBoardSearch} sx={{ textTransform: "none" }}>
            Go
          </Button>
        </DialogActions>
      </Dialog>

      <SpaceContextMenu
        anchorPosition={spaceContextMenu?.position ?? null}
        target={spaceContextMenu?.target ?? null}
        onClose={() => setSpaceContextMenu(null)}
        onAction={handleSpaceMenuAction}
      />

      <Menu
        anchorEl={spaceActionsMenu?.anchor ?? null}
        open={Boolean(spaceActionsMenu)}
        onClose={() => setSpaceActionsMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <MenuItem
          onClick={() => {
            const id = spaceActionsMenu?.spaceId;
            setSpaceActionsMenu(null);
            if (id) openAddFile(id);
          }}
        >
          New file…
        </MenuItem>
        <MenuItem
          onClick={() => {
            const id = spaceActionsMenu?.spaceId;
            setSpaceActionsMenu(null);
            if (id) openAddViewToSpace(id);
          }}
        >
          Add board or list…
        </MenuItem>
      </Menu>

      <Dialog open={Boolean(spaceColorDialog)} onClose={() => setSpaceColorDialog(null)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>Color &amp; icon</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Icon (1–2 characters)"
              size="small"
              fullWidth
              value={spaceIconPick}
              onChange={(e) => setSpaceIconPick(e.target.value)}
              inputProps={{ maxLength: 2 }}
            />
            <Typography variant="caption" color="text.secondary">
              Color
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {SPACE_COLOR_PRESETS.map((c) => (
                <IconButton
                  key={c}
                  size="small"
                  onClick={() => setSpaceColorPick(c)}
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: 1,
                    bgcolor: c,
                    border: spaceColorPick === c ? "2px solid" : "2px solid transparent",
                    borderColor: spaceColorPick === c ? "primary.main" : "transparent",
                  }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setSpaceColorDialog(null)} sx={{ textTransform: "none" }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveSpaceColorIcon} sx={{ textTransform: "none" }}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <ShareSpaceDialog
        open={Boolean(spaceSharingDialog)}
        target={spaceSharingDialog}
        onClose={() => {
          setSpaceSharingDialog(null);
          if (!user?.id) return;
          refreshSharedSpaces();
        }}
        allTasksPath={paths.allTasks}
        getSpacePayload={(spaceKey) => {
          if (spaceKey === "builtin:all-tasks") return {};
          const hit = customSpaces.find((s) => s.id === spaceKey);
          return hit ?? null;
        }}
      />

      <Snackbar open={Boolean(toast)} autoHideDuration={3200} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        <Alert severity="success" onClose={() => setToast(null)} sx={{ width: "100%" }}>
          {toast}
        </Alert>
      </Snackbar>

      <Snackbar
        open={Boolean(dmPopup)}
        autoHideDuration={8000}
        onClose={() => setDmPopup(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        sx={{ mt: 7 }}
      >
        <Alert
          severity="info"
          variant="filled"
          onClose={() => setDmPopup(null)}
          onClick={() => {
            if (!dmPopup) return;
            navigate(CRM_TASK_PATHS.directMessage(dmPopup.peerUserId));
            setDmPopup(null);
            close();
          }}
          sx={{
            width: "100%",
            maxWidth: 360,
            cursor: "pointer",
            bgcolor: "#4f46e5",
            boxShadow: "0 8px 24px rgba(99,102,241,0.45)",
            "& .MuiAlert-message": { width: "100%" },
          }}
        >
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.25 }}>
            {dmPopup?.senderName}
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.95 }}>
            {dmPopup?.preview}
          </Typography>
        </Alert>
      </Snackbar>

      <Dialog open={Boolean(spaceFileDialog)} onClose={() => setSpaceFileDialog(null)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>New file</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            size="small"
            margin="dense"
            label="File name"
            placeholder="e.g. Client project, Internal sprint"
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            helperText="A file can hold several board or list views. Add views with + on the file."
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                saveNewFile();
              }
            }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setSpaceFileDialog(null)} sx={{ textTransform: "none" }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveNewFile} disabled={!newFileName.trim()} sx={{ textTransform: "none" }}>
            Create file
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(spaceViewDialog)} onClose={() => setSpaceViewDialog(null)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>
          {spaceViewDialog?.fileId && spaceViewDialog.fileName
            ? `Add view in “${spaceViewDialog.fileName}”`
            : spaceViewDialog
              ? `Add view to “${customSpaces.find((s) => s.id === spaceViewDialog.spaceId)?.name ?? "space"}”`
              : ""}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="View name"
              fullWidth
              size="small"
              placeholder="e.g. Sprint board, Bug list"
              value={svLabel}
              onChange={(e) => setSvLabel(e.target.value)}
              autoFocus
            />
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 600, color: "text.secondary", display: "block", mb: 0.75 }}>
                View type
              </Typography>
              <ToggleButtonGroup
                exclusive
                value={svLayout}
                onChange={(_, v: TaskLayoutTab | null) => v != null && setSvLayout(v)}
                size="small"
                fullWidth
                sx={{ "& .MuiToggleButton-root": { textTransform: "none", fontWeight: 600 } }}
              >
                <ToggleButton value="board">Board</ToggleButton>
                <ToggleButton value="list">List</ToggleButton>
                <ToggleButton value="due">Due dates</ToggleButton>
              </ToggleButtonGroup>
            </Box>
            <FormControl fullWidth size="small">
              <InputLabel id="sv-filter-label">Task filter (optional)</InputLabel>
              <Select labelId="sv-filter-label" label="Task filter (optional)" value={svTaskView} onChange={(e) => setSvTaskView(e.target.value)}>
                {TASK_FILTER_OPTIONS.map((o) => (
                  <MenuItem key={o.value === "" ? "_all" : o.value} value={o.value}>
                    {o.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Different page instead (optional)"
              fullWidth
              size="small"
              placeholder="Leave empty for All Tasks"
              value={svHref}
              onChange={(e) => setSvHref(e.target.value)}
              helperText="Only if this view should open a page other than All Tasks."
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setSpaceViewDialog(null)} sx={{ textTransform: "none" }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={saveNewView} disabled={!svLabel.trim()} sx={{ textTransform: "none" }}>
            Add view
          </Button>
        </DialogActions>
      </Dialog>

      <Box sx={{ flex: 1, overflowY: "auto", py: 0.5 }}>
        <List dense sx={{ py: 0, px: 0.5 }}>
          <ListItemButton
            selected={navSelected("inbox")}
            onClick={() => navigateTasks("inbox")}
            sx={{
              borderRadius: 1,
              mb: 0.125,
              color: mutedColor,
              py: 0.5,
              "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
            }}
          >
            <ListItemIcon sx={{ minWidth: 32, color: "inherit" }}>
              <MailOutline sx={{ fontSize: 18 }} />
            </ListItemIcon>
            <ListItemText primary="Inbox" primaryTypographyProps={{ fontSize: "0.8125rem", fontWeight: 500 }} />
            {inboxUnread > 0 ? (
              <Typography
                component="span"
                sx={{
                  ml: 0.5,
                  minWidth: 20,
                  height: 20,
                  px: 0.75,
                  borderRadius: 10,
                  bgcolor: "primary.main",
                  color: "#fff",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {inboxUnread > 99 ? "99+" : inboxUnread}
              </Typography>
            ) : null}
          </ListItemButton>
          <ListItemButton
            selected={navSelected("replies")}
            onClick={() => navigateTasks("replies")}
            sx={{
              borderRadius: 1,
              mb: 0.125,
              color: mutedColor,
              py: 0.5,
              "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
            }}
          >
            <ListItemIcon sx={{ minWidth: 32, color: "inherit" }}>
              <Reply sx={{ fontSize: 18 }} />
            </ListItemIcon>
            <ListItemText primary="Replies" primaryTypographyProps={{ fontSize: "0.8125rem", fontWeight: 500 }} />
          </ListItemButton>
          <ListItemButton
            selected={navSelected("assigned")}
            onClick={() => navigateTasks("assigned")}
            sx={{
              borderRadius: 1,
              mb: 0.125,
              color: mutedColor,
              py: 0.5,
              "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
            }}
          >
            <ListItemIcon sx={{ minWidth: 32, color: "inherit" }}>
              <ChatBubbleOutline sx={{ fontSize: 18 }} />
            </ListItemIcon>
            <ListItemText primary="Assigned Comments" primaryTypographyProps={{ fontSize: "0.8125rem", fontWeight: 500 }} />
          </ListItemButton>
          <ListItemButton
            selected={navSelected("my")}
            onClick={() => navigateTasks("my")}
            sx={{
              borderRadius: 1,
              mb: 0.125,
              color: mutedColor,
              py: 0.5,
              "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
            }}
          >
            <ListItemIcon sx={{ minWidth: 32, color: "inherit" }}>
              <PersonOutline sx={{ fontSize: 18 }} />
            </ListItemIcon>
            <ListItemText primary="My Tasks" primaryTypographyProps={{ fontSize: "0.8125rem", fontWeight: 500 }} />
          </ListItemButton>
        </List>

        <Divider sx={{ my: 1, borderColor: "divider" }} />

        <Typography variant="caption" sx={{ display: "block", px: 1.5, pt: 1.25, pb: 0.5, fontWeight: 700, color: "text.primary" }}>
          Shared with Me
        </Typography>
        <List dense sx={{ py: 0, px: 0.5 }}>
          <ListItemButton
            selected={allTasksSelected}
            onClick={() => navigateTasks()}
            sx={{
              borderRadius: 1,
              mb: 0.125,
              py: 0.45,
              color: mutedColor,
              "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", minWidth: 0, flex: 1 }}>
              <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                <TaskAlt sx={{ fontSize: 17 }} />
              </ListItemIcon>
              <ListItemText
                primary={`All Tasks · ${company?.name?.trim() || "Company"}`}
                primaryTypographyProps={{ fontSize: "0.8125rem", noWrap: true }}
              />
            </Box>
            <Typography variant="caption" sx={{ color: subtle, fontWeight: 600, flexShrink: 0, ml: 0.5 }}>
              {allTasksCount}
            </Typography>
          </ListItemButton>
          {teams.map((team) => (
            <ListItemButton
              key={team.id}
              onClick={() => {
                navigate("/app/team");
                close();
              }}
              sx={{ borderRadius: 1, mb: 0.125, py: 0.45, color: mutedColor, justifyContent: "space-between" }}
            >
              <Box sx={{ display: "flex", alignItems: "center", minWidth: 0, flex: 1 }}>
                <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                  <FormatListBulleted sx={{ fontSize: 17 }} />
                </ListItemIcon>
                <ListItemText primary={team.name} primaryTypographyProps={{ fontSize: "0.8125rem", noWrap: true }} />
              </Box>
            </ListItemButton>
          ))}
        </List>

        <Typography variant="caption" sx={{ display: "block", px: 1.5, pt: 1.25, pb: 0.5, fontWeight: 700, color: "text.primary" }}>
          Channels
        </Typography>
        <List dense sx={{ py: 0, px: 0.5 }}>
          <ListItemButton
            selected={location.pathname === paths.group}
            onClick={() => {
              navigate(paths.group);
              close();
            }}
            sx={{
              borderRadius: 1,
              mb: 0.125,
              py: 0.45,
              color: mutedColor,
              "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
            }}
          >
            <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
              <Typography sx={{ fontWeight: 700, fontSize: "0.85rem" }}>#</Typography>
            </ListItemIcon>
            <ListItemText primary="General" primaryTypographyProps={{ fontSize: "0.8125rem" }} />
            <LockOutlined sx={{ fontSize: 14, color: subtle, ml: 0.5 }} />
          </ListItemButton>
        </List>

        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 1.5, pt: 1.25, pb: 0.25 }}>
          <Stack direction="row" alignItems="center" spacing={0.75}>
            <Typography
              variant="caption"
              sx={{
                fontWeight: 700,
                color: dmUnreadTotal > 0 ? "#4f46e5" : "#202124",
              }}
            >
              Direct Messages
            </Typography>
            {dmUnreadTotal > 0 ? (
              <Box
                sx={{
                  minWidth: 18,
                  height: 18,
                  px: 0.5,
                  borderRadius: 9,
                  bgcolor: "#6366f1",
                  color: "#fff",
                  fontSize: "0.65rem",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {dmUnreadTotal > 99 ? "99+" : dmUnreadTotal}
              </Box>
            ) : null}
          </Stack>
          <IconButton
            size="small"
            onClick={() => navigateGroupCompose("")}
            sx={{ color: subtle }}
            aria-label="Open group chat"
            title="New message in #General (team channel)"
          >
            <Add fontSize="small" />
          </IconButton>
        </Box>
        <List dense sx={{ py: 0, px: 0.5 }}>
          {colleaguesForList.map((c) => {
            const label = colleagueLabel(c);
            const isYou = c.id === user?.id;
            const primary = isYou ? `${label} — You` : label;
            const unread = dmUnreadByPeer[c.id] ?? 0;
            const hasUnread = unread > 0 && dmPeerId !== c.id;
            return (
              <ListItemButton
                key={c.id}
                selected={dmPeerId === c.id}
                onClick={() => {
                  navigate(CRM_TASK_PATHS.directMessage(c.id));
                  close();
                }}
                sx={{
                  borderRadius: 1,
                  mb: 0.125,
                  py: 0.5,
                  color: hasUnread ? "#4f46e5" : mutedColor,
                  ...(isYou && !hasUnread ? { bgcolor: "action.hover" } : {}),
                  ...(hasUnread
                    ? {
                        bgcolor: "rgba(99, 102, 241, 0.14)",
                        border: "1px solid rgba(99, 102, 241, 0.35)",
                        "&:hover": { bgcolor: "rgba(99, 102, 241, 0.2)" },
                      }
                    : {}),
                  "&.Mui-selected": { bgcolor: activeBg, color: activeColor, border: "none" },
                }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <Avatar sx={{ width: 28, height: 28, fontSize: "0.75rem", bgcolor: colorForKey(c.id), color: "#fff" }}>
                    {colleagueInitial(c)}
                  </Avatar>
                </ListItemIcon>
                <ListItemText
                  primary={primary}
                  primaryTypographyProps={{ fontSize: "0.8125rem", noWrap: true, fontWeight: hasUnread ? 700 : 500 }}
                />
                {hasUnread ? (
                  <Box
                    sx={{
                      minWidth: 8,
                      height: 8,
                      borderRadius: "50%",
                      bgcolor: "#6366f1",
                      flexShrink: 0,
                      ml: 0.5,
                    }}
                  />
                ) : null}
              </ListItemButton>
            );
          })}
          {colleaguesForList.length === 0 ? (
            <Box sx={{ px: 2, py: 0.5 }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                No people in this workspace yet.
              </Typography>
              <Button size="small" onClick={() => loadSidebarData()} sx={{ textTransform: "none", mt: 0.5, p: 0, minWidth: 0 }}>
                Refresh
              </Button>
            </Box>
          ) : null}
          {colleaguesLoadFailed ? (
            <Typography variant="caption" color="warning.main" sx={{ display: "block", px: 2, py: 0.5 }}>
              Could not load directory — check API or sign in again.
              <Button size="small" onClick={() => loadSidebarData()} sx={{ textTransform: "none", ml: 0.5, p: 0, minWidth: 0 }}>
                Retry
              </Button>
            </Typography>
          ) : null}
          <ListItemButton
            onClick={() => {
              navigate(paths.group);
              close();
            }}
            sx={{ borderRadius: 1, color: activeColor, py: 0.5, mt: 0.25 }}
          >
            <ListItemIcon sx={{ minWidth: 28 }}>
              <Add sx={{ fontSize: 16 }} />
            </ListItemIcon>
            <ListItemText
              primary="# General (team)"
              primaryTypographyProps={{ fontSize: "0.8125rem", fontWeight: 600 }}
            />
          </ListItemButton>
        </List>

        <Divider sx={{ my: 1, borderColor: "divider" }} />

        <Typography variant="caption" sx={{ color: mutedColor, px: 1.5, mt: 0.5, mb: 0.5, display: "block", letterSpacing: "0.04em" }}>
          MY TASK
        </Typography>
        <List dense sx={{ py: 0, px: 0.5 }}>
          <ListItemButton
            selected={navSelected("my")}
            onClick={() => navigateTasks("my")}
            sx={{
              borderRadius: 1,
              mb: 0.125,
              color: mutedColor,
              pl: 2,
              py: 0.45,
              "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
            }}
          >
            <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
              <TaskAlt sx={{ fontSize: 16 }} />
          </ListItemIcon>
          <ListItemText primary="Assigned to me" primaryTypographyProps={{ fontSize: "0.8125rem" }} />
        </ListItemButton>
          <ListItemButton
            selected={navSelected("today")}
            onClick={() => navigateTasks("today")}
            sx={{
              borderRadius: 1,
              mb: 0.125,
              color: mutedColor,
              pl: 2,
              py: 0.45,
              "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
            }}
          >
            <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
              <TaskAlt sx={{ fontSize: 16 }} />
          </ListItemIcon>
          <ListItemText primary="Today & Overdue" primaryTypographyProps={{ fontSize: "0.8125rem" }} />
        </ListItemButton>
        <ListItemButton
            selected={allTasksSelected}
            onClick={() => navigateTasks()}
          sx={{
              borderRadius: 1,
              mb: 0.125,
            color: mutedColor,
            pl: 2,
              py: 0.45,
            "& .MuiListItemIcon-root": { color: "inherit" },
            "&.Mui-selected": { bgcolor: activeBg, color: activeColor, "& .MuiListItemIcon-root": { color: activeColor } },
          }}
        >
            <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
              <ViewKanban sx={{ fontSize: 16 }} />
          </ListItemIcon>
          <ListItemText primary="All Tasks" primaryTypographyProps={{ fontSize: "0.8125rem", fontWeight: 600 }} />
        </ListItemButton>
        </List>

        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 1.5, mt: 1, mb: 0.5 }}>
          <Typography variant="caption" sx={{ color: mutedColor, letterSpacing: "0.04em" }}>
            GROUP SECTION
          </Typography>
        </Box>
        <List dense sx={{ py: 0, px: 0.5 }}>
          <ListItemButton
            selected={location.pathname === paths.group}
            onClick={() => {
              navigate(paths.group);
              close();
            }}
            sx={{
              borderRadius: 1,
              mb: 0.125,
              color: mutedColor,
              pl: 2,
              py: 0.45,
              "& .MuiListItemIcon-root": { color: "inherit" },
              "&.Mui-selected": { bgcolor: activeBg, color: activeColor, "& .MuiListItemIcon-root": { color: activeColor } },
            }}
          >
            <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
              <Tag sx={{ fontSize: 16 }} />
            </ListItemIcon>
            <ListItemText primary="# Group Section" primaryTypographyProps={{ fontSize: "0.8125rem" }} />
          </ListItemButton>
        </List>

        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 1.5, mt: 1, mb: 0.5 }}>
          <Typography variant="caption" sx={{ color: mutedColor, letterSpacing: "0.04em" }}>
            SPACES
          </Typography>
          <IconButton size="small" onClick={addCustomSpace} sx={{ color: subtle }} aria-label="Add space">
            <Add fontSize="small" />
          </IconButton>
        </Box>
        <List dense sx={{ py: 0, px: 0.5, pb: 2 }}>
          {!allTasksHidden ? (
            <Box sx={{ mb: 0.25 }}>
              <ListItemButton
                onClick={() => navigateTasks()}
                onContextMenu={(e) =>
                  openSpaceContextMenu(e, {
                    spaceId: "builtin:all-tasks",
                    spaceName: "All Tasks",
                    isBuiltin: true,
                    hidden: !!builtinSpaceMeta["builtin:all-tasks"]?.hidden,
                  })
                }
                sx={{ borderRadius: 1, color: mutedColor, pl: 2, py: 0.45 }}
              >
                <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                  {spaceIconBadge("All Tasks", "#6366f1", "A")}
                </ListItemIcon>
                <ListItemText primary="All Tasks" primaryTypographyProps={{ fontSize: "0.8125rem" }} />
              </ListItemButton>
            </Box>
          ) : null}
          {visibleCustomSpaces.map((space) => (
            <Box key={space.id} sx={{ mb: 0.25 }}>
              <Box sx={{ display: "flex", alignItems: "center", pr: 0.5 }}>
                <ListItemButton
                  onContextMenu={(e) =>
                    openSpaceContextMenu(e, {
                      spaceId: space.id,
                      spaceName: space.name,
                      hidden: !!space.hidden,
                      archived: !!space.archived,
                    })
                  }
                  sx={{ borderRadius: 1, color: mutedColor, pl: 2, minWidth: 0, flex: 1, py: 0.45 }}
                >
                  <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                    {spaceIconBadge(space.name, space.color, space.icon)}
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                        {space.name}
                      </Box>
                    }
                    primaryTypographyProps={{ fontSize: "0.8125rem", noWrap: true }}
                  />
                </ListItemButton>
                <IconButton
                  size="small"
                  onClick={(e) => setSpaceActionsMenu({ spaceId: space.id, anchor: e.currentTarget })}
                  sx={{ color: subtle, ml: 0.25 }}
                  title={`Add file or view to ${space.name}`}
                  aria-label={`Add to ${space.name}`}
                >
                  <Add fontSize="small" />
                </IconButton>
              </Box>
              {(space.spaceViews ?? []).map((view) => (
                <ListItemButton
                  key={`${space.id}-sv-${view.id}`}
                  selected={spaceViewMatchesLocation(location.pathname, location.search, paths.allTasks, view)}
                  onClick={() => {
                    navigate(buildAllTasksItemUrl(paths.allTasks, view));
                    close();
                  }}
                  sx={{
                    borderRadius: 1,
                    mb: 0.125,
                    color: mutedColor,
                    pl: 3,
                    py: 0.35,
                    "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 24, color: "inherit" }}>{viewRowIcon(view)}</ListItemIcon>
                  <ListItemText
                    primary={view.label}
                    secondary={viewRowSecondary(view)}
                    primaryTypographyProps={{ fontSize: "0.78rem", noWrap: true }}
                    secondaryTypographyProps={{ fontSize: "0.65rem", noWrap: true }}
                  />
                </ListItemButton>
              ))}
              {space.files.map((file) => (
                <Box key={`${space.id}-${file.id}`} sx={{ mb: 0.125 }}>
                  <Box sx={{ display: "flex", alignItems: "center", pr: 0.5 }}>
                    <ListItemButton
                      onClick={() => toggleFileExpanded(space.id, file.id)}
                      sx={{ borderRadius: 1, color: mutedColor, pl: 3, minWidth: 0, flex: 1, py: 0.4 }}
                    >
                      <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                        <ExpandMore
                          sx={{
                            fontSize: 20,
                            color: subtle,
                            transform: isFileExpanded(space.id, file.id) ? "rotate(180deg)" : "rotate(0deg)",
                            transition: "transform 0.2s",
                          }}
                        />
                      </ListItemIcon>
                      <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                        <InsertDriveFileOutlined sx={{ fontSize: 16 }} />
                      </ListItemIcon>
                      <ListItemText
                        primary={file.name}
                        secondary={
                          file.views.length === 0
                            ? "Empty — use + to add a board or list"
                            : `${file.views.length} view${file.views.length !== 1 ? "s" : ""}`
                        }
                        primaryTypographyProps={{ fontSize: "0.8125rem", noWrap: true }}
                        secondaryTypographyProps={{ fontSize: "0.65rem", noWrap: true }}
                      />
                    </ListItemButton>
                    <IconButton
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                        openAddViewToFile(space.id, file.id, file.name);
                      }}
                      sx={{ color: subtle, flexShrink: 0 }}
                      title={`Add board or list in ${file.name}`}
                      aria-label={`Add view to ${file.name}`}
                    >
                      <Add fontSize="small" />
                    </IconButton>
                  </Box>
                  <Collapse in={isFileExpanded(space.id, file.id)}>
                    <List dense disablePadding sx={{ pl: 0 }}>
                      {file.views.map((view) => (
                        <ListItemButton
                          key={`${space.id}-${file.id}-${view.id}`}
                          selected={spaceViewMatchesLocation(location.pathname, location.search, paths.allTasks, view)}
                          onClick={() => {
                            navigate(buildAllTasksItemUrl(paths.allTasks, view));
                            close();
                          }}
                          sx={{
                            borderRadius: 1,
                            mb: 0.125,
                            color: mutedColor,
                            pl: 5.5,
                            py: 0.35,
                            "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
                          }}
                        >
                          <ListItemIcon sx={{ minWidth: 24, color: "inherit" }}>{viewRowIcon(view)}</ListItemIcon>
                          <ListItemText
                            primary={view.label}
                            secondary={viewRowSecondary(view)}
                            primaryTypographyProps={{ fontSize: "0.78rem", noWrap: true }}
                            secondaryTypographyProps={{ fontSize: "0.65rem", noWrap: true }}
                          />
                        </ListItemButton>
                      ))}
                    </List>
                  </Collapse>
                </Box>
              ))}
            </Box>
          ))}

          {hiddenSpaceCount > 0 ? (
            <>
              <Divider sx={{ my: 0.75, mx: 1 }} />
              <ListItemButton
                onClick={() => setHiddenSpacesOpen((o) => !o)}
                sx={{ borderRadius: 1, py: 0.5, color: mutedColor }}
              >
                <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                  <VisibilityOff sx={{ fontSize: 16 }} />
                </ListItemIcon>
                <ListItemText
                  primary={`Hidden spaces (${hiddenSpaceCount})`}
                  primaryTypographyProps={{ fontSize: "0.75rem", fontWeight: 600 }}
                />
                <ExpandMore
                  sx={{
                    fontSize: 18,
                    color: subtle,
                    transform: hiddenSpacesOpen ? "rotate(180deg)" : "none",
                    transition: "0.2s",
                  }}
                />
              </ListItemButton>
              <Collapse in={hiddenSpacesOpen}>
                {allTasksHidden ? (
                  <ListItemButton
                    sx={{ borderRadius: 1, color: mutedColor, pl: 2, py: 0.4, opacity: 0.85 }}
                    onContextMenu={(e) =>
                      openSpaceContextMenu(e, {
                        spaceId: "builtin:all-tasks",
                        spaceName: "All Tasks",
                        isBuiltin: true,
                        hidden: true,
                      })
                    }
                  >
                    <ListItemIcon sx={{ minWidth: 28 }}>{spaceIconBadge("All Tasks", "#6366f1", "A")}</ListItemIcon>
                    <ListItemText primary="All Tasks" primaryTypographyProps={{ fontSize: "0.8125rem" }} />
                    <Button
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                        unhideBuiltinSpace("builtin:all-tasks");
                      }}
                      sx={{ textTransform: "none", minWidth: 0, fontSize: "0.75rem" }}
                    >
                      Show
                    </Button>
                  </ListItemButton>
                ) : null}
                {hiddenCustomSpaces.map((space) => (
                  <ListItemButton
                    key={`hidden-${space.id}`}
                    sx={{ borderRadius: 1, color: mutedColor, pl: 2, py: 0.4, opacity: 0.85 }}
                    onContextMenu={(e) =>
                      openSpaceContextMenu(e, {
                        spaceId: space.id,
                        spaceName: space.name,
                        hidden: true,
                        archived: !!space.archived,
                      })
                    }
                  >
                    <ListItemIcon sx={{ minWidth: 28 }}>{spaceIconBadge(space.name, space.color, space.icon)}</ListItemIcon>
                    <ListItemText primary={space.name} primaryTypographyProps={{ fontSize: "0.8125rem", noWrap: true }} />
                    <Button
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateCustomSpace(space.id, { hidden: false });
                        setToast("Space shown in sidebar");
                      }}
                      sx={{ textTransform: "none", minWidth: 0, fontSize: "0.75rem" }}
                    >
                      Show
                    </Button>
                  </ListItemButton>
                ))}
              </Collapse>
            </>
          ) : null}
      </List>
      </Box>
    </Box>
  );
}
