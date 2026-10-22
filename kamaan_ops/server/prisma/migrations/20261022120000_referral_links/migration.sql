-- Marketing › Referral links: tracking links placed on other websites
-- (kamaansolutions.com/ref/<code>) and the visits that come through them.
CREATE TABLE IF NOT EXISTS "ReferralLink" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "placedOn" TEXT NOT NULL DEFAULT '',
  "destination" TEXT NOT NULL DEFAULT '/',
  "notes" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ReferralLink_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReferralLink_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ReferralLink_code_key" ON "ReferralLink"("code");
CREATE INDEX IF NOT EXISTS "ReferralLink_companyId_idx" ON "ReferralLink"("companyId");

CREATE TABLE IF NOT EXISTS "ReferralClick" (
  "id" TEXT NOT NULL,
  "linkId" TEXT NOT NULL,
  "country" TEXT NOT NULL DEFAULT '',
  "city" TEXT NOT NULL DEFAULT '',
  "referrerHost" TEXT NOT NULL DEFAULT '',
  "device" TEXT NOT NULL DEFAULT '',
  "userAgent" TEXT NOT NULL DEFAULT '',
  "visitorHash" TEXT NOT NULL DEFAULT '',
  "isBot" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReferralClick_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReferralClick_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "ReferralLink"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ReferralClick_linkId_createdAt_idx" ON "ReferralClick"("linkId", "createdAt");

-- Supabase: every table has RLS on; the apps connect directly and bypass it.
ALTER TABLE "ReferralLink" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReferralClick" ENABLE ROW LEVEL SECURITY;
