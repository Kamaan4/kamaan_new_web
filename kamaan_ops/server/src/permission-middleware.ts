import { Response, NextFunction } from "express";
import type { AuthRequest } from "./auth";
import { resolvePermissionKeysForUser } from "./resolve-permissions";

export async function attachPermissions(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const u = req.user;
    if (!u?.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const permissions = await resolvePermissionKeysForUser(u.id);
    (req as AuthRequest & { permissions?: string[] }).permissions = permissions;
    next();
  } catch (e) {
    next(e);
  }
}

/** Require every listed permission (AND). */
export function requirePermission(...requiredKeys: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const perms = (req as AuthRequest & { permissions?: string[] }).permissions ?? [];
    const ok = requiredKeys.every((k) => perms.includes(k));
    if (!ok) {
      return res.status(403).json({
        message: "You do not have permission for this action",
        code: "PERMISSION_DENIED",
      });
    }
    next();
  };
}
