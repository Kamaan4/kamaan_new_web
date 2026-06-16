import type { ClientStatus, Prisma } from "@prisma/client";

export type ContactInputLike = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  mobile?: string | null;
  jobTitle?: string | null;
  isPrimaryContact: boolean;
  isBillingContact: boolean;
};

type DbContact = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  mobile: string | null;
  jobTitle: string | null;
  isPrimaryContact: boolean;
  isBillingContact: boolean;
};

function normEmail(e: string) {
  return e.trim().toLowerCase();
}

function contactFieldsEqual(oc: DbContact, nc: ContactInputLike) {
  return (
    oc.firstName === nc.firstName &&
    oc.lastName === nc.lastName &&
    normEmail(oc.email) === normEmail(nc.email) &&
    (oc.phone ?? "") === (nc.phone ?? "") &&
    (oc.mobile ?? "") === (nc.mobile ?? "") &&
    (oc.jobTitle ?? "") === (nc.jobTitle ?? "") &&
    oc.isPrimaryContact === nc.isPrimaryContact &&
    oc.isBillingContact === nc.isBillingContact
  );
}

/** Diff for full client PUT (contacts replaced by email identity). */
export function contactDiffLogs(oldContacts: DbContact[], newContacts: ContactInputLike[]): Array<{ kind: string; summary: string }> {
  const oldByEmail = new Map(oldContacts.map((c) => [normEmail(c.email), c]));
  const newByEmail = new Map(newContacts.map((c) => [normEmail(c.email), c]));
  const logs: Array<{ kind: string; summary: string }> = [];

  for (const oc of oldContacts) {
    const k = normEmail(oc.email);
    if (!newByEmail.has(k)) {
      logs.push({
        kind: "CONTACT_REMOVED",
        summary: `Contact removed: ${oc.firstName} ${oc.lastName}`,
      });
    }
  }
  for (const nc of newContacts) {
    const k = normEmail(nc.email);
    const oc = oldByEmail.get(k);
    if (!oc) {
      logs.push({
        kind: "CONTACT_ADDED",
        summary: `Contact added: ${nc.firstName} ${nc.lastName}`,
      });
    } else if (!contactFieldsEqual(oc, nc)) {
      logs.push({
        kind: "CONTACT_EDITED",
        summary: `Contact edited: ${nc.firstName} ${nc.lastName}`,
      });
    }
  }
  return logs;
}

type LogInput = {
  clientId?: string | null;
  companyId: string;
  userId?: string | null;
  userEmail?: string | null;
  kind: string;
  fromStatus?: ClientStatus | null;
  toStatus?: ClientStatus | null;
  summary?: string | null;
  invoiceId?: string | null;
  quoteId?: string | null;
  metadata?: Prisma.InputJsonValue | null;
};

/** Scalar-only create payload for ClientActivityLog (works inside transactions). */
export function activityLogData(input: LogInput): Prisma.ClientActivityLogUncheckedCreateInput {
  const row = {
    clientId: input.clientId ?? null,
    companyId: input.companyId,
    userId: input.userId ?? null,
    userEmail: input.userEmail ?? null,
    kind: input.kind,
    fromStatus: input.fromStatus ?? null,
    toStatus: input.toStatus ?? null,
    summary: input.summary ?? null,
    ...(input.metadata !== undefined && input.metadata !== null ? { metadata: input.metadata } : {}),
    invoiceId: input.invoiceId ?? null,
    quoteId: input.quoteId ?? null,
  };
  // Schema allows null clientId; generated types can lag after optional clientId migration.
  return row as Prisma.ClientActivityLogUncheckedCreateInput;
}

export function valuesEqual(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return a === b;
}
