/** Per-space sharing — synced to server so other company users see shared spaces. */

import { homeSpacesApi, type HomeSpaceApiRow, type HomeSpaceSharingDto } from "./api";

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

function parseSpaceSharePermission(value: string | undefined): SpaceSharePermission {
  if (value === "full-edit" || value === "edit" || value === "comment" || value === "view") return value;
  return "full-edit";
}

export function sharingDtoToConfig(dto: HomeSpaceSharingDto): SpaceSharingConfig {
  const users: Record<string, SpaceUserShare> = {};
  for (const [userId, row] of Object.entries(dto.users || {})) {
    users[userId] = {
      enabled: row.enabled !== false,
      permission: parseSpaceSharePermission(row.permission),
    };
  }
  return {
    workspaceEnabled: dto.workspaceEnabled !== false,
    defaultPermission: parseSpaceSharePermission(dto.defaultPermission),
    users,
    pendingInvites: Array.isArray(dto.pendingInvites) ? dto.pendingInvites : [],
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

/** Load sharing from API (falls back to local cache). */
export async function fetchSpaceSharing(spaceKey: string): Promise<SpaceSharingConfig> {
  try {
    const remote = sharingDtoToConfig(await homeSpacesApi.getSharing(spaceKey));
    saveSpaceSharing(spaceKey, remote);
    return remote;
  } catch {
    return loadSpaceSharing(spaceKey);
  }
}

/** Persist sharing + space payload so invited users receive the space on their sidebar. */
export async function persistSpaceSharing(
  spaceKey: string,
  config: SpaceSharingConfig,
  opts: { name: string; payload?: unknown }
): Promise<void> {
  saveSpaceSharing(spaceKey, config);
  await homeSpacesApi.saveSharing(spaceKey, {
    workspaceEnabled: config.workspaceEnabled,
    defaultPermission: config.defaultPermission,
    users: config.users,
    name: opts.name,
    payload: opts.payload ?? {},
  });
}

export type SharedSpaceMeta = {
  /** Set on spaces shared by someone else — never persist these to localStorage. */
  sharedFromUserId?: string;
};

/** Rebuild sidebar spaces: owned (local) + currently shared from server (replaces stale shared rows). */
export function buildSidebarCustomSpaces<T extends { id: string } & SharedSpaceMeta>(
  localSpaces: T[],
  serverRows: HomeSpaceApiRow[],
  currentUserId: string
): T[] {
  const remoteShared = serverRows.filter(
    (r) => r.ownerUserId !== currentUserId && r.spaceKey !== "builtin:all-tasks"
  );
  const remoteSharedKeys = new Set(remoteShared.map((r) => r.spaceKey));

  const owned = localSpaces.filter((s) => {
    if (s.sharedFromUserId) return false;
    if (remoteSharedKeys.has(s.id)) return false;
    const row = serverRows.find((r) => r.spaceKey === s.id);
    if (row && row.ownerUserId !== currentUserId) return false;
    return true;
  });

  const shared: T[] = [];
  for (const row of remoteShared) {
    const p = row.payload;
    if (!p || typeof p !== "object") continue;
    shared.push({
      ...(p as object),
      id: row.spaceKey,
      name: row.name,
      sharedFromUserId: row.ownerUserId,
    } as unknown as T);
  }

  return [...owned, ...shared];
}

/** @deprecated Use buildSidebarCustomSpaces */
export function mergeSharedSpacesFromServer<T extends { id: string } & SharedSpaceMeta>(
  localSpaces: T[],
  serverRows: HomeSpaceApiRow[],
  currentUserId: string
): T[] {
  return buildSidebarCustomSpaces(localSpaces, serverRows, currentUserId);
}

/** Only the current user's spaces belong in localStorage. */
export function filterOwnedSpacesForStorage<T extends { sharedFromUserId?: string }>(rows: T[]): T[] {
  return rows.filter((s) => !s.sharedFromUserId);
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
