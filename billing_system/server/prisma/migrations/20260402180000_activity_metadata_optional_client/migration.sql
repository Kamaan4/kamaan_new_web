-- AlterTable
ALTER TABLE "ClientActivityLog" ADD COLUMN IF NOT EXISTS "metadata" JSONB;

-- Allow company-scoped events without a client (e.g. invoice with no client)
ALTER TABLE "ClientActivityLog" ALTER COLUMN "clientId" DROP NOT NULL;

CREATE INDEX IF NOT EXISTS "ClientActivityLog_companyId_createdAt_idx" ON "ClientActivityLog"("companyId", "createdAt");
