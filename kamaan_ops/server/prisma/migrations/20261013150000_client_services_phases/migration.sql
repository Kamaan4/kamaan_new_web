-- Client services: files, brand kit, vault, live data, activity and settings.
ALTER TABLE "ServiceClient" ADD COLUMN IF NOT EXISTS "brandKit" JSONB;
ALTER TABLE "ServiceClient" ADD COLUMN IF NOT EXISTS "driveFolderId" TEXT;
ALTER TABLE "ServiceClient" ADD COLUMN IF NOT EXISTS "adSpendCapCents" INTEGER;
ALTER TABLE "ServiceClient" ADD COLUMN IF NOT EXISTS "healthJson" JSONB;
ALTER TABLE "ServiceClient" ADD COLUMN IF NOT EXISTS "healthCheckedAt" TIMESTAMP(3);
ALTER TABLE "ServiceClientConnection" ADD COLUMN IF NOT EXISTS "cacheJson" JSONB;

CREATE TABLE IF NOT EXISTS "ClientServicesSettings" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "defaultAdSpendCapCents" INTEGER NOT NULL DEFAULT 100000,
  "adChangesEnabled" BOOLEAN NOT NULL DEFAULT false,
  "googleRefreshTokenEnc" TEXT,
  "googleEmail" TEXT,
  "googleLastError" TEXT,
  "driveRootFolderId" TEXT,
  "metaTokenEnc" TEXT,
  "metaLastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ClientServicesSettings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ClientServicesSettings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ClientServicesSettings_companyId_key" ON "ClientServicesSettings"("companyId");

CREATE TABLE IF NOT EXISTS "ServiceClientVaultEntry" (
  "id" TEXT NOT NULL,
  "serviceClientId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "username" TEXT NOT NULL DEFAULT '',
  "secretEnc" TEXT NOT NULL,
  "url" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ServiceClientVaultEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ServiceClientVaultEntry_serviceClientId_fkey" FOREIGN KEY ("serviceClientId") REFERENCES "ServiceClient"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ServiceClientVaultEntry_serviceClientId_idx" ON "ServiceClientVaultEntry"("serviceClientId");

CREATE TABLE IF NOT EXISTS "ServiceClientVaultLog" (
  "id" TEXT NOT NULL,
  "serviceClientId" TEXT NOT NULL,
  "entryName" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "userEmail" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceClientVaultLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ServiceClientVaultLog_serviceClientId_fkey" FOREIGN KEY ("serviceClientId") REFERENCES "ServiceClient"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ServiceClientVaultLog_serviceClientId_createdAt_idx" ON "ServiceClientVaultLog"("serviceClientId", "createdAt");

CREATE TABLE IF NOT EXISTS "ServiceClientActivity" (
  "id" TEXT NOT NULL,
  "serviceClientId" TEXT NOT NULL,
  "actor" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "detail" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceClientActivity_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ServiceClientActivity_serviceClientId_fkey" FOREIGN KEY ("serviceClientId") REFERENCES "ServiceClient"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ServiceClientActivity_serviceClientId_createdAt_idx" ON "ServiceClientActivity"("serviceClientId", "createdAt");

CREATE TABLE IF NOT EXISTS "ServiceClientMetric" (
  "id" TEXT NOT NULL,
  "serviceClientId" TEXT NOT NULL,
  "service" TEXT NOT NULL,
  "day" TIMESTAMP(3) NOT NULL,
  "data" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceClientMetric_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ServiceClientMetric_serviceClientId_fkey" FOREIGN KEY ("serviceClientId") REFERENCES "ServiceClient"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ServiceClientMetric_serviceClientId_service_day_key" ON "ServiceClientMetric"("serviceClientId", "service", "day");
CREATE INDEX IF NOT EXISTS "ServiceClientMetric_serviceClientId_day_idx" ON "ServiceClientMetric"("serviceClientId", "day");

ALTER TABLE "ClientServicesSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ServiceClientVaultEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ServiceClientVaultLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ServiceClientActivity" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ServiceClientMetric" ENABLE ROW LEVEL SECURITY;
