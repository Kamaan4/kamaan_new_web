import type { ClientStatus } from "@prisma/client";

export function isInactiveStatus(status: ClientStatus): boolean {
  return status === "INACTIVE";
}

export function isProspectStatus(status: ClientStatus): boolean {
  return status === "PROSPECT";
}
