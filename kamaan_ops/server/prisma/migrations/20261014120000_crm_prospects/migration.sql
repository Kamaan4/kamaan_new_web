-- CRM › Prospects: imported prospect lists, grouped by the source they came from.
-- Separate from "Contact" on purpose so bulk imports never clutter the address book.
CREATE TABLE IF NOT EXISTS "LeadSource" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT '',
  "color" TEXT NOT NULL DEFAULT '',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LeadSource_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LeadSource_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "LeadSource_companyId_name_key" ON "LeadSource"("companyId", "name");

CREATE TABLE IF NOT EXISTS "Prospect" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "externalKey" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "businessName" TEXT NOT NULL DEFAULT '',
  "businessType" TEXT NOT NULL DEFAULT '',
  "website" TEXT NOT NULL DEFAULT '',
  "location" TEXT NOT NULL DEFAULT '',
  "kind" TEXT NOT NULL DEFAULT 'UNKNOWN',
  "status" TEXT NOT NULL DEFAULT 'NEW',
  "score" INTEGER NOT NULL DEFAULT 0,
  "interest" TEXT NOT NULL DEFAULT '',
  "summary" TEXT,
  "ownerNote" TEXT,
  "myNotes" TEXT,
  "firstSeen" TEXT NOT NULL DEFAULT '',
  "lastSeen" TEXT NOT NULL DEFAULT '',
  "opener" TEXT,
  "watchOut" TEXT,
  "bestTime" TEXT NOT NULL DEFAULT '',
  "why" JSONB,
  "needs" JSONB,
  "presence" JSONB,
  "followUpAt" TEXT NOT NULL DEFAULT '',
  "details" JSONB,
  "contactId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Prospect_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Prospect_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Prospect_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "LeadSource"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Prospect_sourceId_externalKey_key" ON "Prospect"("sourceId", "externalKey");
CREATE INDEX IF NOT EXISTS "Prospect_companyId_sourceId_idx" ON "Prospect"("companyId", "sourceId");
CREATE INDEX IF NOT EXISTS "Prospect_companyId_status_idx" ON "Prospect"("companyId", "status");

CREATE TABLE IF NOT EXISTS "ProspectActivity" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "prospectId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "outcome" TEXT NOT NULL DEFAULT '',
  "text" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProspectActivity_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProspectActivity_prospectId_fkey" FOREIGN KEY ("prospectId") REFERENCES "Prospect"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ProspectActivity_companyId_createdAt_idx" ON "ProspectActivity"("companyId", "createdAt");
CREATE INDEX IF NOT EXISTS "ProspectActivity_prospectId_createdAt_idx" ON "ProspectActivity"("prospectId", "createdAt");

-- Match the rest of the database: RLS on, no policies (the API connects directly).
ALTER TABLE "LeadSource" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Prospect" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProspectActivity" ENABLE ROW LEVEL SECURITY;
