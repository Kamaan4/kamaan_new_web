/** Per-space sharing (localStorage) — who can access a Home sidebar space. */

export type SpaceSharePermission = "full-edit" | "edit" | "comment" | "view";

export const SPACE_SHARE_PERMISSION_LABELS: Record<SpaceSharePermission, string> = {
  "full-edit": "Full edit",
  edit: "Edit",
  comment: "Comment",
  view: "View only",
};

export type SpaceUserShare = {
  enabled: boolean;
  permission: SpaceSharePermission;
};

export type SpaceSharingConfig = {
  workspaceEnabled: boolean;
  defaultPermission: SpaceSharePermission;
  /** userId → access */
  users: Record<string, SpaceUserShare>;
  pendingInvites: string[];
};

const STORAGE_KEY = "home-sidebar-space-sharing:v1";

export function defaultSpaceSharingConfig(): SpaceSharingConfig {
  return {
    workspaceEnabled: true,
    defaultPermission: "full-edit",
    users: {},
    pendingInvites: [],
  };
}

function readAll(): Record<string, SpaceSharingConfig> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, SpaceSharingConfig>;
  } catch {
    return {};
  }
}

export function loadSpaceSharing(spaceId: string): SpaceSharingConfig {
  const all = readAll();
  const row = all[spaceId];
  if (!row) return defaultSpaceSharingConfig();
  return {
    workspaceEnabled: row.workspaceEnabled !== false,
    defaultPermission: row.defaultPermission || "full-edit",
    users: row.users && typeof row.users === "object" ? row.users : {},
    pendingInvites: Array.isArray(row.pendingInvites) ? row.pendingInvites : [],
  };
}

export function saveSpaceSharing(spaceId: string, config: SpaceSharingConfig): void {
  const all = readAll();
  all[spaceId] = config;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function listSpaceSharingSummary(): Array<{ spaceId: string; sharedUserCount: number; workspaceEnabled: boolean }> {
  const all = readAll();
  return Object.entries(all).map(([spaceId, cfg]) => ({
    spaceId,
    workspaceEnabled: cfg.workspaceEnabled !== false,
    sharedUserCount: Object.values(cfg.users || {}).filter((u) => u.enabled).length,
  }));
}

const CUSTOM_SPACES_KEY = "home-sidebar-custom-spaces:v1";

export type SpaceLabelRow = { id: string; name: string };

/** Spaces that can be shared (custom + built-in labels for permissions UI). */
export function loadSpacesForPermissionsUi(): SpaceLabelRow[] {
  const rows: SpaceLabelRow[] = [{ id: "builtin:all-tasks", name: "All Tasks" }];
  try {
    const raw = localStorage.getItem(CUSTOM_SPACES_KEY);
    if (!raw) return rows;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return rows;
    for (const item of parsed) {
      if (item && typeof item === "object" && typeof (item as { id?: string }).id === "string") {
        const s = item as { id: string; name?: string };
        rows.push({ id: s.id, name: typeof s.name === "string" ? s.name : "Space" });
      }
    }
  } catch {
    /* ignore */
  }
  return rows;
}

export function avatarColorForId(id: string): string {
  const palette = ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#14b8a6", "#3b82f6", "#ef4444"];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

export function initialsForUser(name?: string | null, email?: string): string {
  const n = (name || "").trim();
  if (n) {
    const parts = n.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return n.slice(0, 2).toUpperCase();
  }
  return (email || "?").slice(0, 2).toUpperCase();
}
