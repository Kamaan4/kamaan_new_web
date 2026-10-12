-- CreateTable: per-company Google Ads manager (MCC) connection. *Enc columns are encrypted.
CREATE TABLE "GoogleAdsConnection" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "managerCustomerId" TEXT NOT NULL,
    "developerTokenEnc" TEXT NOT NULL,
    "oauthClientId" TEXT NOT NULL,
    "oauthClientSecretEnc" TEXT NOT NULL,
    "refreshTokenEnc" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "lastError" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleAdsConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable: client ad accounts under the manager account
CREATE TABLE "GoogleAdsAccount" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currencyCode" TEXT,
    "timeZone" TEXT,
    "isManager" BOOLEAN NOT NULL DEFAULT false,
    "isTestAccount" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT,
    "clientId" TEXT,
    "metricsJson" JSONB,
    "metricsError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GoogleAdsAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GoogleAdsConnection_companyId_key" ON "GoogleAdsConnection"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "GoogleAdsAccount_companyId_customerId_key" ON "GoogleAdsAccount"("companyId", "customerId");

-- CreateIndex
CREATE INDEX "GoogleAdsAccount_clientId_idx" ON "GoogleAdsAccount"("clientId");

-- AddForeignKey
ALTER TABLE "GoogleAdsConnection" ADD CONSTRAINT "GoogleAdsConnection_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleAdsAccount" ADD CONSTRAINT "GoogleAdsAccount_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoogleAdsAccount" ADD CONSTRAINT "GoogleAdsAccount_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Supabase exposes the public schema over its REST API; lock these tables down like
-- the rest (the server connects as the table owner, which bypasses RLS).
ALTER TABLE "GoogleAdsConnection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GoogleAdsAccount" ENABLE ROW LEVEL SECURITY;
