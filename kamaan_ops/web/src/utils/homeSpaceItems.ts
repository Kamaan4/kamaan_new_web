/** Space → Files → Views hierarchy for the Home sidebar (localStorage). */

export type TaskLayoutTab = "board" | "list" | "due";

/** A board, list, or due-date view (under a space or inside a file). */
export type SpaceView = {
  id: string;
  label: string;
  layout: TaskLayoutTab;
  taskView?: string;
  href?: string;
};

/** A file under a space; holds one or more views. */
export type SpaceFile = {
  id: string;
  name: string;
  views: SpaceView[];
};

export const SPACE_COLOR_PRESETS = [
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
  "#6366f1",
  "#3b82f6",
  "#14b8a6",
  "#22c55e",
  "#64748b",
] as const;

export type CustomSpaceV2 = {
  id: string;
  name: string;
  /** Board/list/due shortcuts on the space (no file wrapper) */
  spaceViews: SpaceView[];
  files: SpaceFile[];
  favorite?: boolean;
  hidden?: boolean;
  archived?: boolean;
  color?: string;
  /** Single character shown on the space icon */
  icon?: string;
  description?: string;
  /** Set when this space is shared from another user (not persisted to localStorage). */
  sharedFromUserId?: string;
};

export type BuiltinSpaceId = "builtin:all-tasks";

export function buildSpaceDeepLink(spaceId: string, allTasksPath = "/app/tasks/all-tasks"): string {
  if (spaceId === "builtin:all-tasks") return allTasksPath;
  const q = new URLSearchParams();
  q.set("space", spaceId);
  return `${allTasksPath}?${q.toString()}`;
}

export function cloneSpace(space: CustomSpaceV2): CustomSpaceV2 {
  const suffix = Date.now();
  return {
    ...space,
    id: `sp-${suffix}`,
    name: `${space.name} (copy)`,
    favorite: false,
    hidden: false,
    archived: false,
    spaceViews: (space.spaceViews ?? []).map((v) => ({ ...v, id: `v-${suffix}-${Math.random().toString(36).slice(2, 7)}` })),
    files: space.files.map((f) => ({
      ...f,
      id: `f-${suffix}-${Math.random().toString(36).slice(2, 7)}`,
      views: f.views.map((v) => ({ ...v, id: `v-${suffix}-${Math.random().toString(36).slice(2, 7)}` })),
    })),
  };
}

export function buildAllTasksItemUrl(allTasksPath: string, view: Pick<SpaceView, "layout" | "taskView" | "href">): string {
  const h = view.href?.trim();
  if (h) return h;
  const q = new URLSearchParams();
  q.set("tab", view.layout);
  const tv = view.taskView?.trim();
  if (tv) q.set("view", tv);
  const s = q.toString();
  return s ? `${allTasksPath}?${s}` : allTasksPath;
}

export function spaceViewMatchesLocation(
  pathname: string,
  search: string,
  allTasksPath: string,
  view: SpaceView
): boolean {
  const target = buildAllTasksItemUrl(allTasksPath, view);
  try {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost";
    const u = new URL(target, origin);
    if (pathname !== u.pathname) return false;
    const wantRaw = u.search.startsWith("?") ? u.search.slice(1) : u.search;
    const want = new URLSearchParams(wantRaw);
    const have = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    for (const key of Array.from(want.keys())) {
      if (want.get(key) !== have.get(key)) return false;
    }
    return true;
  } catch {
    return false;
  }
}
