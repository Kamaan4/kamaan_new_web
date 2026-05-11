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
} from "@mui/material";
import {
  MailOutline,
  TaskAlt,
  ViewKanban,
  Tag,
  FolderOutlined,
  Add,
  InsertDriveFileOutlined,
  Reply,
  ChatBubbleOutline,
  PersonOutline,
  MoreHoriz,
  StarBorder,
  Search,
  Tune,
  ChevronLeft,
  ExpandMore,
  FormatListBulleted,
  LockOutlined,
  Receipt,
  DashboardOutlined,
  CalendarMonth,
} from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import { clientsApi, teamsApi, usersApi, type ColleagueRow } from "../utils/api";
import { readAllTasksCount, subscribeAllTasksCount } from "../utils/homeTaskStorage";
import {
  buildAllTasksItemUrl,
  spaceViewMatchesLocation,
  type CustomSpaceV2 as CustomSpace,
  type SpaceFile,
  type SpaceView,
  type TaskLayoutTab,
} from "../utils/homeSpaceItems";
import { CRM_TASK_PATHS } from "../workspace";

export type HomeSidebarPaths = {
  allTasks: string;
  group: string;
};

const FAVORITES_KEY = "home-sidebar-favorites:v1";
const FAVORITES_SEED_FLAG = "home-sidebar-favorites-did-seed";
const CUSTOM_SPACES_KEY = "home-sidebar-custom-spaces:v1";

type FavoriteEntry = { label: string; path: string };

const TASK_FILTER_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "All tasks (no filter)" },
  { value: "my", label: "Assigned to me" },
  { value: "inbox", label: "Inbox (unassigned)" },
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

function loadFavorites(): FavoriteEntry[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is FavoriteEntry => x && typeof x === "object" && typeof (x as FavoriteEntry).label === "string" && typeof (x as FavoriteEntry).path === "string")
      .map((x) => ({ label: x.label.trim(), path: x.path.trim() }))
      .filter((x) => x.label && x.path);
  } catch {
    return [];
  }
}

function saveFavorites(rows: FavoriteEntry[]) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(rows));
  } catch {
    /* ignore */
  }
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
          return { id, name, files, spaceViews };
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
              const book = b as FavoriteEntry;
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

        return { id, name, files, spaceViews: [] };
      })
      .filter((x): x is CustomSpace => x != null);
  } catch {
    return [];
  }
}

function saveCustomSpaces(rows: CustomSpace[]) {
  try {
    localStorage.setItem(CUSTOM_SPACES_KEY, JSON.stringify(rows));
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

function favoriteIsActive(pathname: string, search: string, href: string): boolean {
  const clean = href.trim();
  if (!clean.startsWith("/")) return false;
  const qIdx = clean.indexOf("?");
  const p = qIdx >= 0 ? clean.slice(0, qIdx) : clean;
  const q = qIdx >= 0 ? clean.slice(qIdx + 1) : "";
  if (pathname !== p) return false;
  const want = new URLSearchParams(q);
  const have = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  for (const key of Array.from(want.keys())) {
    if (want.get(key) !== have.get(key)) return false;
  }
  return true;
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

  const [favoritesOpen, setFavoritesOpen] = React.useState(true);
  const [favorites, setFavorites] = React.useState<FavoriteEntry[]>(() => loadFavorites());
  const [allTasksCount, setAllTasksCount] = React.useState(() => readAllTasksCount());
  const [teams, setTeams] = React.useState<Array<{ id: string; name: string }>>([]);
  const [clients, setClients] = React.useState<Array<{ id: string; displayName?: string; name?: string }>>([]);
  const [colleagues, setColleagues] = React.useState<ColleagueRow[]>([]);
  const [colleaguesLoadFailed, setColleaguesLoadFailed] = React.useState(false);
  const [customSpaces, setCustomSpaces] = React.useState<CustomSpace[]>(() => loadCustomSpaces());
  const [expandedFiles, setExpandedFiles] = React.useState<Record<string, boolean>>({});
  const [spaceActionsMenu, setSpaceActionsMenu] = React.useState<null | { spaceId: string; anchor: HTMLElement }>(null);
  const [spaceFileDialog, setSpaceFileDialog] = React.useState<null | { spaceId: string }>(null);
  const [newFileName, setNewFileName] = React.useState("");
  const [spaceViewDialog, setSpaceViewDialog] = React.useState<null | { spaceId: string; fileId?: string; fileName?: string }>(null);
  const [svLabel, setSvLabel] = React.useState("");
  const [svLayout, setSvLayout] = React.useState<TaskLayoutTab>("board");
  const [svTaskView, setSvTaskView] = React.useState("");
  const [svHref, setSvHref] = React.useState("");
  const [taskSearchOpen, setTaskSearchOpen] = React.useState(false);
  const [taskSearchDraft, setTaskSearchDraft] = React.useState("");
  const [moreAnchor, setMoreAnchor] = React.useState<null | HTMLElement>(null);

  const close = () => onCloseMobile?.();

  React.useEffect(() => subscribeAllTasksCount(() => setAllTasksCount(readAllTasksCount())), []);

  const loadSidebarData = React.useCallback(async () => {
    setColleaguesLoadFailed(false);
    const results = await Promise.allSettled([teamsApi.list(), clientsApi.list(), usersApi.colleagues()]);
    const [tr, cr, colr] = results;

    if (tr.status === "fulfilled" && Array.isArray(tr.value)) {
      const teamRows = tr.value
        .map((row: { id?: string; name?: string }) => ({ id: String(row.id || ""), name: String(row.name || "Team") }))
        .filter((row) => row.id);
      setTeams(teamRows);
    } else {
      setTeams([]);
    }

    if (cr.status === "fulfilled" && Array.isArray(cr.value)) {
      setClients(cr.value);
    } else {
      setClients([]);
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

  React.useEffect(() => {
    try {
      if (localStorage.getItem(FAVORITES_SEED_FLAG) === "1") return;
      if (loadFavorites().length > 0) {
        localStorage.setItem(FAVORITES_SEED_FLAG, "1");
        return;
      }
      const defaults: FavoriteEntry[] = [
        { label: "Task overview", path: CRM_TASK_PATHS.overview },
        { label: "All Tasks", path: paths.allTasks },
        { label: "Group chat", path: paths.group },
        { label: "Clients", path: "/app/clients" },
      ];
      saveFavorites(defaults);
      setFavorites(defaults);
      localStorage.setItem(FAVORITES_SEED_FLAG, "1");
    } catch {
      /* ignore */
    }
  }, [paths.allTasks, paths.group]);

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

  const addFavorite = () => {
    const label = window.prompt("Favorite label");
    if (!label?.trim()) return;
    const pathInput = window.prompt("Path (e.g. /app/tasks/all-tasks?view=my)", "/app/tasks/overview");
    if (!pathInput?.trim()) return;
    const next = [...favorites, { label: label.trim(), path: pathInput.trim() }];
    setFavorites(next);
    saveFavorites(next);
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

  const clientLabel = (c: { displayName?: string; name?: string }) => (c.displayName || c.name || "Client").trim();

  const subtle = "rgba(95, 99, 104, 0.9)";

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
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", bgcolor: "#f5f5f7" }}>
      <Box sx={{ px: 1.25, py: 1, display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #e8eaed" }}>
        <Typography sx={{ fontWeight: 700, fontSize: "1rem", color: "#202124" }}>Home</Typography>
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
            sx={{ color: subtle, bgcolor: "#e8eaed", borderRadius: 1 }}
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
              <Typography variant="caption" sx={{ fontWeight: 600, color: "#5f6368", display: "block", mb: 0.75 }}>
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
          <ListItemButton
            onClick={(e) => setMoreAnchor(e.currentTarget)}
            sx={{ borderRadius: 1, mb: 0.125, color: mutedColor, py: 0.5 }}
          >
            <ListItemIcon sx={{ minWidth: 32, color: "inherit" }}>
              <MoreHoriz sx={{ fontSize: 18 }} />
            </ListItemIcon>
            <ListItemText primary="More" primaryTypographyProps={{ fontSize: "0.8125rem", fontWeight: 500 }} />
          </ListItemButton>
          <Menu anchorEl={moreAnchor} open={Boolean(moreAnchor)} onClose={() => setMoreAnchor(null)}>
            <MenuItem
              onClick={() => {
                setMoreAnchor(null);
                navigate(CRM_TASK_PATHS.overview);
                close();
              }}
            >
              <ListItemIcon>
                <DashboardOutlined fontSize="small" />
              </ListItemIcon>
              <ListItemText primaryTypographyProps={{ fontSize: "0.875rem" }}>Task overview</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMoreAnchor(null);
                navigateTasks();
              }}
            >
              <ListItemIcon>
                <ViewKanban fontSize="small" />
              </ListItemIcon>
              <ListItemText primaryTypographyProps={{ fontSize: "0.875rem" }}>All Tasks (board)</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMoreAnchor(null);
                navigate("/app/clients");
                close();
              }}
            >
              <ListItemIcon>
                <FolderOutlined fontSize="small" />
              </ListItemIcon>
              <ListItemText primaryTypographyProps={{ fontSize: "0.875rem" }}>Clients</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMoreAnchor(null);
                navigate("/app/invoices");
                close();
              }}
            >
              <ListItemIcon>
                <Receipt fontSize="small" />
              </ListItemIcon>
              <ListItemText primaryTypographyProps={{ fontSize: "0.875rem" }}>Invoices</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMoreAnchor(null);
                navigate("/app/settings");
                close();
              }}
            >
              <ListItemIcon>
                <Tune fontSize="small" />
              </ListItemIcon>
              <ListItemText primaryTypographyProps={{ fontSize: "0.875rem" }}>Settings</ListItemText>
            </MenuItem>
          </Menu>
        </List>

        <Divider sx={{ my: 1, borderColor: "#e8eaed" }} />

        <Box sx={{ px: 1.25, py: 0.5, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <ListItemButton
            dense
            onClick={() => setFavoritesOpen((v) => !v)}
            sx={{ borderRadius: 1, flex: 1, py: 0.25, minHeight: 32, color: "#202124" }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: "0.02em", flex: 1 }}>
              Favorites
            </Typography>
            <ExpandMore sx={{ fontSize: 18, transform: favoritesOpen ? "rotate(180deg)" : "none", transition: "0.2s" }} />
          </ListItemButton>
          <IconButton size="small" sx={{ color: subtle }} aria-label="Add favorite" onClick={addFavorite}>
            <Add fontSize="small" />
          </IconButton>
        </Box>
        <Collapse in={favoritesOpen}>
          {favorites.length === 0 ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", px: 2, py: 0.75 }}>
              Pin pages with the + button.
            </Typography>
          ) : (
            <List dense sx={{ py: 0, px: 0.5 }}>
              {favorites.map((f) => (
                <ListItemButton
                  key={`${f.path}-${f.label}`}
                  selected={favoriteIsActive(location.pathname, location.search, f.path)}
                  onClick={() => {
                    navigate(f.path);
                    close();
                  }}
                  sx={{
                    borderRadius: 1,
                    mx: 1,
                    mb: 0.25,
                    color: mutedColor,
                    py: 0.65,
                    "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <StarBorder sx={{ fontSize: 18, color: "#9aa0a6" }} />
                  </ListItemIcon>
                  <ListItemText primary={f.label} primaryTypographyProps={{ fontSize: "0.75rem", noWrap: true }} />
                </ListItemButton>
              ))}
            </List>
          )}
        </Collapse>

        <Typography variant="caption" sx={{ display: "block", px: 1.5, pt: 1.25, pb: 0.5, fontWeight: 700, color: "#202124" }}>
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

        <Typography variant="caption" sx={{ display: "block", px: 1.5, pt: 1.25, pb: 0.5, fontWeight: 700, color: "#202124" }}>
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
          <Typography variant="caption" sx={{ fontWeight: 700, color: "#202124" }}>
            Direct Messages
          </Typography>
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
                  color: mutedColor,
                  ...(isYou ? { bgcolor: "rgba(0,0,0,0.04)" } : {}),
                  "&.Mui-selected": { bgcolor: activeBg, color: activeColor },
                }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <Avatar sx={{ width: 28, height: 28, fontSize: "0.75rem", bgcolor: colorForKey(c.id), color: "#fff" }}>
                    {colleagueInitial(c)}
                  </Avatar>
                </ListItemIcon>
                <ListItemText primary={primary} primaryTypographyProps={{ fontSize: "0.8125rem", noWrap: true }} />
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

        <Divider sx={{ my: 1, borderColor: "#e8eaed" }} />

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
          <Box sx={{ mb: 0.25 }}>
            <ListItemButton
              onClick={() => navigateTasks()}
              sx={{ borderRadius: 1, color: mutedColor, pl: 2, py: 0.45 }}
            >
              <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                <FolderOutlined sx={{ fontSize: 16 }} />
              </ListItemIcon>
              <ListItemText primary="All Tasks" primaryTypographyProps={{ fontSize: "0.8125rem" }} />
            </ListItemButton>
          </Box>
          <Box sx={{ mb: 0.25 }}>
            <Box sx={{ display: "flex", alignItems: "center", pr: 0.5 }}>
              <ListItemButton onClick={() => navigate("/app/clients")} sx={{ borderRadius: 1, color: mutedColor, pl: 2, minWidth: 0, flex: 1, py: 0.45 }}>
                <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                  <FolderOutlined sx={{ fontSize: 16 }} />
                </ListItemIcon>
                <ListItemText primary="Clients" primaryTypographyProps={{ fontSize: "0.8125rem" }} />
              </ListItemButton>
              <IconButton size="small" onClick={() => navigate("/app/clients")} sx={{ color: subtle, ml: 0.25 }} title="Open clients" aria-label="Open clients">
                <Add fontSize="small" />
              </IconButton>
            </Box>
            {clients.slice(0, 40).map((c) => (
              <ListItemButton
                key={c.id}
                onClick={() => {
                  navigate(`/app/clients/${c.id}`);
                  close();
                }}
                sx={{ borderRadius: 1, mb: 0.125, color: mutedColor, pl: 4.25, py: 0.35 }}
              >
                <ListItemIcon sx={{ minWidth: 24, color: "inherit" }}>
                  <InsertDriveFileOutlined sx={{ fontSize: 15 }} />
                </ListItemIcon>
                <ListItemText primary={clientLabel(c)} primaryTypographyProps={{ fontSize: "0.78rem", noWrap: true }} />
              </ListItemButton>
            ))}
            {clients.length > 40 ? (
              <Typography variant="caption" color="text.secondary" sx={{ pl: 4.25, py: 0.5, display: "block" }}>
                +{clients.length - 40} more in Clients
              </Typography>
            ) : null}
          </Box>
          {customSpaces.map((space) => (
            <Box key={space.id} sx={{ mb: 0.25 }}>
              <Box sx={{ display: "flex", alignItems: "center", pr: 0.5 }}>
                <ListItemButton sx={{ borderRadius: 1, color: mutedColor, pl: 2, minWidth: 0, flex: 1, py: 0.45 }}>
                  <ListItemIcon sx={{ minWidth: 28, color: "inherit" }}>
                    <FolderOutlined sx={{ fontSize: 16 }} />
                  </ListItemIcon>
                  <ListItemText primary={space.name} primaryTypographyProps={{ fontSize: "0.8125rem", noWrap: true }} />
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
      </List>
      </Box>
    </Box>
  );
}
