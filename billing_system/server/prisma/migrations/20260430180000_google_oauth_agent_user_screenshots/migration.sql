-- AlterTable: User — optional password, Google subject
ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "googleSub" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_googleSub_key" ON "User"("googleSub") WHERE "googleSub" IS NOT NULL;

-- AlterTable: TrackedDevice — link to employee user
ALTER TABLE "TrackedDevice" ADD COLUMN IF NOT EXISTS "userId" TEXT;

CREATE INDEX IF NOT EXISTS "TrackedDevice_companyId_userId_idx" ON "TrackedDevice"("companyId", "userId");

ALTER TABLE "TrackedDevice" ADD CONSTRAINT "TrackedDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable: AgentScreenshot
CREATE TABLE IF NOT EXISTS "AgentScreenshot" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL,
    "filePath" TEXT NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentScreenshot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AgentScreenshot_companyId_createdAt_idx" ON "AgentScreenshot"("companyId", "createdAt");

CREATE INDEX IF NOT EXISTS "AgentScreenshot_deviceId_createdAt_idx" ON "AgentScreenshot"("deviceId", "createdAt");

ALTER TABLE "AgentScreenshot" ADD CONSTRAINT "AgentScreenshot_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AgentScreenshot" ADD CONSTRAINT "AgentScreenshot_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "TrackedDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
