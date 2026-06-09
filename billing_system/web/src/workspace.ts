/** Product / workspace areas — extend paths and labels here as you add features. */

export type WorkspaceId = "task" | "billing" | "crm" | "ems" | "marketing";

const STORAGE_KEY = "billing_active_workspace";

function normalizeStoredWorkspace(v: string | null): WorkspaceId | null {
  if (v === "task" || v === "billing" || v === "crm" || v === "ems" || v === "marketing") return v;
  if (v === "task_billing") return "task";
  return null;
}

export function persistWorkspace(id: WorkspaceId) {
  try {
    sessionStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}

export function readStoredWorkspace(): WorkspaceId | null {
  try {
    const v = sessionStorage.getItem(STORAGE_KEY);
    return normalizeStoredWorkspace(v);
  } catch {
    /* ignore */
  }
  return null;
}

export const WORKSPACE_LABELS: Record<WorkspaceId, { title: string; subtitle: string }> = {
  task: {
    title: "Task",
    subtitle: "All tasks, Kanban, and collaboration",
  },
  billing: {
    title: "Billing",
    subtitle: "Overview, quotes, invoices, products, and payments",
  },
  crm: {
    title: "CRM",
    subtitle: "Customer relationships",
  },
  ems: {
    title: "EMS",
    subtitle: "Enterprise management",
  },
  marketing: {
    title: "Marketing",
    subtitle: "Your growth — SEO, Meta & Google ads",
  },
};

export function workspaceFromPathname(pathname: string): WorkspaceId {
  if (pathname.startsWith("/app/tasks")) return "task";
  if (pathname.startsWith("/app/marketing")) return "marketing";
  if (pathname.startsWith("/app/crm")) return "crm";
  if (pathname.startsWith("/app/ems")) return "ems";
  if (pathname.startsWith("/app/team")) return "ems";
  if (pathname.startsWith("/app/settings")) {
    const stored = readStoredWorkspace();
    if (stored) return stored;
  }
  if (
    pathname.startsWith("/app/dashboard") ||
    pathname.startsWith("/app/quotes") ||
    pathname.startsWith("/app/drafts") ||
    pathname.startsWith("/app/invoices") ||
    pathname.startsWith("/app/products") ||
    pathname.startsWith("/app/bank-accounts")
  ) {
    return "billing";
  }
  if (pathname.startsWith("/app/sales/") || pathname.startsWith("/app/space/")) {
    return "task";
  }
  if (pathname.startsWith("/app/clients")) {
    const s = readStoredWorkspace();
    if (s === "crm") return "crm";
    return "task";
  }
  return "task";
}

export function defaultPathForWorkspace(id: WorkspaceId): string {
  switch (id) {
    case "crm":
      return "/app/crm";
    case "ems":
      return "/app/ems";
    case "billing":
      return "/app/dashboard";
    case "marketing":
      return "/app/marketing/seo";
    case "task":
      return "/app/tasks/all-tasks";
  }
}

/** CRM → Task → Overview and related task hub routes */
export const CRM_TASK_PATHS = {
  overview: "/app/tasks/all-tasks",
  allTasks: "/app/tasks/all-tasks",
  group: "/app/tasks/group",
  /** 1:1 chat: `/app/tasks/dm/:peerUserId` */
  directMessage: (peerUserId: string) => `/app/tasks/dm/${encodeURIComponent(peerUserId)}`,
} as const;

/** Order shown in the product switcher menu */
export const WORKSPACE_MENU_ORDER: WorkspaceId[] = ["task", "billing", "ems", "crm", "marketing"];
