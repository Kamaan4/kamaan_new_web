/**
 * Shared task workflow vocabulary for the Project keystone.
 *
 * Status strings are kept identical to the existing "All Tasks" board columns
 * (see web/src/pages/AllTasksBoard.tsx) so project tasks render there with no
 * new columns. The request -> approve lifecycle maps onto these columns:
 *
 *   REQUESTS -> TO DO -> IN PROGRESS -> MANAGER REVIEW -> SENT TO CLIENT -> CLOSED
 *
 * A client "request changes" sends the task back to IN PROGRESS and records the
 * decision on the task (clientDecision = CHANGES_REQUESTED).
 */

export const TaskStatus = {
  REQUEST: "REQUESTS",
  TODO: "TO DO",
  IN_PROGRESS: "IN PROGRESS",
  ON_HOLD: "ON HOLD",
  INTERNAL_REVIEW: "MANAGER REVIEW",
  CLIENT_REVIEW: "SENT TO CLIENT",
  DONE: "CLOSED",
} as const;

export type TaskStatusValue = (typeof TaskStatus)[keyof typeof TaskStatus];

export const ALL_TASK_STATUSES: string[] = Object.values(TaskStatus);

export const TaskType = {
  TASK: "TASK",
  REQUEST: "REQUEST",
  DELIVERABLE: "DELIVERABLE",
} as const;

export const ClientDecision = {
  APPROVED: "APPROVED",
  CHANGES_REQUESTED: "CHANGES_REQUESTED",
} as const;

/** Parse an ISO/date string to a Date, or null when empty/invalid. */
export function parseDateOrNull(v: unknown): Date | null {
  if (typeof v !== "string" || !v.trim()) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Derived counts come from real rows, never stored numbers. */
export const TASK_COUNT_INCLUDE = {
  _count: { select: { commentThread: true, subtaskItems: true, attachmentItems: true } },
} as const;

/** Project completion = done tasks / total tasks, as a 0–100 integer. */
export function computeProgress(statuses: string[]): number {
  if (!statuses.length) return 0;
  const done = statuses.filter((st) => st === TaskStatus.DONE).length;
  return Math.round((done / statuses.length) * 100);
}

type AnyTask = {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority?: string;
  type?: string;
  clientVisible?: boolean;
  assigneeName?: string;
  assigneeUserId?: string | null;
  projectId?: string | null;
  project?: { name?: string } | null;
  startAt?: Date | null;
  dueAt?: Date | null;
  startDate?: string;
  dueDate?: string;
  tags?: string[];
  clientDecision?: string | null;
  clientDecisionAt?: Date | null;
  clientDecisionNote?: string | null;
  serviceType?: string | null;
  phase?: string | null;
  assignees?: { userId: string; user?: { name?: string | null; email?: string } | null }[];
  hasCover?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  _count?: { commentThread?: number; subtaskItems?: number; attachmentItems?: number };
};

/** Rich task JSON used by the project, request and client-portal routes. */
export function serializeTask(t: AnyTask) {
  return {
    id: t.id,
    title: t.title,
    description: t.description ?? "",
    status: t.status,
    priority: t.priority ?? "",
    type: t.type ?? "TASK",
    clientVisible: !!t.clientVisible,
    assigneeName: t.assigneeName ?? "",
    assigneeUserId: t.assigneeUserId ?? null,
    projectId: t.projectId ?? null,
    projectName: t.project?.name ?? null,
    startAt: t.startAt ? t.startAt.toISOString() : null,
    dueAt: t.dueAt ? t.dueAt.toISOString() : null,
    startDate: t.startDate ?? "",
    dueDate: t.dueDate ?? "",
    tags: t.tags ?? [],
    clientDecision: t.clientDecision ?? null,
    clientDecisionAt: t.clientDecisionAt ? t.clientDecisionAt.toISOString() : null,
    clientDecisionNote: t.clientDecisionNote ?? null,
    serviceType: t.serviceType ?? null,
    phase: t.phase ?? null,
    assignees: (t.assignees ?? []).map((a) => ({
      userId: a.userId,
      name: a.user?.name?.trim() || a.user?.email || "",
    })),
    subtasks: t._count?.subtaskItems ?? 0,
    comments: t._count?.commentThread ?? 0,
    attachments: t._count?.attachmentItems ?? 0,
    hasCover: !!t.hasCover,
    createdAt: t.createdAt ? t.createdAt.toISOString() : null,
    updatedAt: t.updatedAt ? t.updatedAt.toISOString() : null,
  };
}
