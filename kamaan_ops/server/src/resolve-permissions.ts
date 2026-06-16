import prisma from "./prisma";
import { ALL_PERMISSION_KEYS, LEGACY_USER_DEFAULT_PERMISSION_KEYS } from "./permission-catalog";

export async function resolvePermissionKeysForUser(userId: string): Promise<string[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      companyCustomRoleId: true,
      companyCustomRole: {
        select: {
          permissions: { select: { permissionKey: true } },
        },
      },
    },
  });

  if (!user) return [];

  if (user.role === "OWNER" || user.role === "ADMIN") {
    return [...ALL_PERMISSION_KEYS];
  }

  if (user.companyCustomRoleId && user.companyCustomRole) {
    return user.companyCustomRole.permissions.map((p) => p.permissionKey);
  }

  return [...LEGACY_USER_DEFAULT_PERMISSION_KEYS];
}
