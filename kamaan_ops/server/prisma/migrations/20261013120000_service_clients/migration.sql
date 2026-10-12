-- Client services mode: clients whose marketing accounts Kamaan manages.
-- Separate from "Client" (billing) and the CRM on purpose.
CREATE TABLE IF NOT EXISTS "ServiceClient" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "website" TEXT,
  "industry" TEXT,
  "notes" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ServiceClient_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ServiceClient_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ServiceClient_companyId_idx" ON "ServiceClient"("companyId");

CREATE TABLE IF NOT EXISTS "ServiceClientConnection" (
  "id" TEXT NOT NULL,
  "serviceClientId" TEXT NOT NULL,
  "service" TEXT NOT NULL,
  "externalId" TEXT NOT NULL,
  "label" TEXT,
  "status" TEXT NOT NULL DEFAULT 'LINKED',
  "lastSyncedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ServiceClientConnection_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ServiceClientConnection_serviceClientId_fkey" FOREIGN KEY ("serviceClientId") REFERENCES "ServiceClient"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ServiceClientConnection_serviceClientId_service_externalId_key" ON "ServiceClientConnection"("serviceClientId", "service", "externalId");
CREATE INDEX IF NOT EXISTS "ServiceClientConnection_serviceClientId_idx" ON "ServiceClientConnection"("serviceClientId");

CREATE TABLE IF NOT EXISTS "ServiceClientInfoItem" (
  "id" TEXT NOT NULL,
  "serviceClientId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "value" TEXT NOT NULL DEFAULT '',
  "expiresOn" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ServiceClientInfoItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ServiceClientInfoItem_serviceClientId_fkey" FOREIGN KEY ("serviceClientId") REFERENCES "ServiceClient"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ServiceClientInfoItem_serviceClientId_idx" ON "ServiceClientInfoItem"("serviceClientId");

-- Match the rest of the database: RLS on, no policies (the API connects directly).
ALTER TABLE "ServiceClient" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ServiceClientConnection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ServiceClientInfoItem" ENABLE ROW LEVEL SECURITY;
