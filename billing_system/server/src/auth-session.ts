import prisma from "./prisma";
import { getUserDisplayId } from "./user-display-id";
import { resolvePermissionKeysForUser } from "./resolve-permissions";

export async function buildAuthSessionForUserId(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      company: true,
      companyCustomRole: { select: { id: true, name: true } },
    },
  });
  if (!user?.company) return null;

  const permissions = await resolvePermissionKeysForUser(user.id);

  return {
    user: {
      id: user.id,
      displayId: getUserDisplayId(user.id),
      email: user.email,
      name: user.name ?? undefined,
      role: user.role,
      permissions,
      companyCustomRoleId: user.companyCustomRoleId,
      companyCustomRole: user.companyCustomRole,
    },
    company: user.company,
  };
}
