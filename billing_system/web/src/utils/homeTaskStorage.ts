/** Shared with All Tasks board (`AllTasksBoard.tsx`) — keep key in sync. */
export const ALL_TASKS_STORAGE_KEY = "home:allTasks:kanban:v2";

export const ALL_TASKS_UPDATED_EVENT = "home-all-tasks-updated";

export function dispatchAllTasksUpdated(): void {
  window.dispatchEvent(new Event(ALL_TASKS_UPDATED_EVENT));
}

export function readAllTasksCount(): number {
  try {
    const raw = localStorage.getItem(ALL_TASKS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.length : 0;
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
