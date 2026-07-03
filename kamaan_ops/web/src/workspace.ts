/** Product / workspace areas — extend paths and labels here as you add features. */

export type WorkspaceId = "task" | "billing" | "crm" | "monitoring" | "hr" | "marketing";

const STORAGE_KEY = "billing_active_workspace";

function normalizeStoredWorkspace(v: string | null): WorkspaceId | null {
  if (v === "task" || v === "billing" || v === "crm" || v === "monitoring" || v === "hr" || v === "marketing") return v;
  if (v === "task_billing") return "task";
  if (v === "ems") return "hr"; // legacy: the old combined "EMS" workspace is now split → land on HR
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
  hr: {
    title: "HR",
    subtitle: "Workforce, shifts, calendar & hiring",
  },
  monitoring: {
    title: "Monitoring",
    subtitle: "Employee activity & screen monitoring",
  },
  marketing: {
    title: "Marketing",
    subtitle: "Your growth — SEO, Meta & Google ads",
  },
};

export function workspaceFromPathname(pathname: string): WorkspaceId {
  if (pathname.startsWith("/app/tasks")) return "task";
  if (pathname.startsWith("/app/projects")) return "task";
  if (pathname.startsWith("/app/requests")) return "task";
  if (pathname.startsWith("/app/your-work")) return "task";
  if (pathname.startsWith("/app/departments")) return "task";
  if (pathname.startsWith("/app/marketing")) return "marketing";
  if (pathname.startsWith("/app/crm")) return "crm";
  if (pathname.startsWith("/app/ems/supervise")) return "monitoring";
  if (pathname.startsWith("/app/ems")) return "hr";
  if (pathname.startsWith("/app/team")) return "hr";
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
  // Client Detail (billing plans, billable items, financial snapshot) belongs to
  // Billing, not whichever workspace happened to be open last.
  if (pathname.startsWith("/app/clients")) return "billing";
  return "task";
}

export function defaultPathForWorkspace(id: WorkspaceId): string {
  switch (id) {
    case "crm":
      return "/app/crm";
    case "monitoring":
      return "/app/ems/supervise";
    case "hr":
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
export const WORKSPACE_MENU_ORDER: WorkspaceId[] = ["task", "billing", "hr", "monitoring", "crm", "marketing"];
