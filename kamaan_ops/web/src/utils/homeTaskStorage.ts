/**
 * Lightweight cache of the shared task count, used only to show the badge next to
 * "All Tasks" in the Home sidebar. The tasks themselves live on the server (see
 * `tasksApi` in `utils/api.ts` and `AllTasksBoard.tsx`); this just lets the board
 * tell the sidebar how many there are without the sidebar making its own request.
 */
const ALL_TASKS_COUNT_KEY = "home:allTasks:count:v1";

export const ALL_TASKS_UPDATED_EVENT = "home-all-tasks-updated";

export function dispatchAllTasksUpdated(): void {
  window.dispatchEvent(new Event(ALL_TASKS_UPDATED_EVENT));
}

/** Board calls this whenever it loads or changes tasks so the sidebar badge updates. */
export function writeAllTasksCount(count: number): void {
  try {
    localStorage.setItem(ALL_TASKS_COUNT_KEY, String(Math.max(0, Math.floor(count))));
  } catch {
    /* ignore */
  }
  dispatchAllTasksUpdated();
}

export function readAllTasksCount(): number {
  try {
    const raw = localStorage.getItem(ALL_TASKS_COUNT_KEY);
    if (!raw) return 0;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function subscribeAllTasksCount(cb: () => void): () => void {
  const handler = () => cb();
  window.addEventListener(ALL_TASKS_UPDATED_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(ALL_TASKS_UPDATED_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
