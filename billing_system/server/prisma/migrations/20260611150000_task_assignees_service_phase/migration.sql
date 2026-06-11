-- Multi-assignee, service line, and phase on tasks (the "one task, three views" model).

ALTER TABLE "Task" ADD COLUMN "serviceType" TEXT;
ALTER TABLE "Task" ADD COLUMN "phase" TEXT;

CREATE TABLE "TaskAssignee" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaskAssignee_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TaskAssignee_taskId_userId_key" ON "TaskAssignee"("taskId", "userId");
CREATE INDEX "TaskAssignee_companyId_idx" ON "TaskAssignee"("companyId");
CREATE INDEX "TaskAssignee_userId_idx" ON "TaskAssignee"("userId");

ALTER TABLE "TaskAssignee" ADD CONSTRAINT "TaskAssignee_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskAssignee" ADD CONSTRAINT "TaskAssignee_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskAssignee" ADD CONSTRAINT "TaskAssignee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: every existing single assignee becomes a multi-assignee row.
INSERT INTO "TaskAssignee" ("id", "companyId", "taskId", "userId", "createdAt")
SELECT gen_random_uuid()::text, "companyId", "id", "assigneeUserId", CURRENT_TIMESTAMP
FROM "Task"
WHERE "assigneeUserId" IS NOT NULL;
