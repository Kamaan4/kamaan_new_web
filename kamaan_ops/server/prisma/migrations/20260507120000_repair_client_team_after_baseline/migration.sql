-- Repair DBs baselined without running migration SQL (P2022/P2021 on Client.displayName, Team, etc.).
-- Idempotent: safe if objects already exist. Supabase / PG 15+.

-- === Enums (20260402120000_client_and_contacts) ===
DO $$
BEGIN
  CREATE TYPE "ClientType" AS ENUM ('COMPANY', 'INDIVIDUAL');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

DO $$
BEGIN
  CREATE TYPE "ClientStatus" AS ENUM ('PROSPECT', 'ACTIVE', 'INACTIVE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

ALTER TYPE "PaymentTerms" ADD VALUE IF NOT EXISTS 'NET_60';
ALTER TYPE "PaymentTerms" ADD VALUE IF NOT EXISTS 'DUE_ON_RECEIPT';

-- === Client: columns from 20260402120000 + later patches ===
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "displayName" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "clientType" "ClientType" NOT NULL DEFAULT 'COMPANY';
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "status" "ClientStatus" NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "billingStreet" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "billingCity" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "billingCountry" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "billingPostalCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "defaultCurrency" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "taxNumber" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "defaultTaxRate" DOUBLE PRECISION;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "website" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "industry" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "internalNotes" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "clientSince" TIMESTAMP(3);
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "tags" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "internalNotesUpdatedAt" TIMESTAMP(3);
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "internalNotesUpdatedByUserId" TEXT;

-- Backfill from legacy columns when still present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Client' AND column_name = 'currency'
  ) THEN
    UPDATE "Client" SET "defaultCurrency" = "currency" WHERE "defaultCurrency" IS NULL AND "currency" IS NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Client' AND column_name = 'notes'
  ) THEN
    UPDATE "Client" SET "internalNotes" = "notes" WHERE "internalNotes" IS NULL AND "notes" IS NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Client' AND column_name = 'location'
  ) THEN
    UPDATE "Client" SET "billingCity" = COALESCE(NULLIF(TRIM("location"), ''), '')
    WHERE TRIM(COALESCE("billingCity", '')) = '';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Client' AND column_name = 'name'
  ) THEN
    UPDATE "Client" SET
      "displayName" = COALESCE(NULLIF(TRIM("companyName"), ''), NULLIF(TRIM("name"), ''), 'Client')
    WHERE "displayName" IS NULL OR TRIM("displayName") = '';
  ELSE
    UPDATE "Client" SET "displayName" = 'Client' WHERE "displayName" IS NULL OR TRIM("displayName") = '';
  END IF;
END
$$;

ALTER TABLE "Client" ALTER COLUMN "displayName" SET NOT NULL;

-- === Contact (20260402120000) ===
CREATE TABLE IF NOT EXISTS "Contact" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "mobile" TEXT,
    "jobTitle" TEXT,
    "isPrimaryContact" BOOLEAN NOT NULL DEFAULT false,
    "isBillingContact" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Contact_clientId_idx" ON "Contact"("clientId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Contact_clientId_fkey') THEN
    ALTER TABLE "Contact" ADD CONSTRAINT "Contact_clientId_fkey"
      FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

-- Build INSERT so we only reference legacy columns that still exist (parse-safe on already-migrated DBs).
DO $$
DECLARE
  has_email boolean;
  has_phone boolean;
  has_designation boolean;
  email_sql text;
  phone_sql text;
  job_sql text;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Client' AND column_name = 'email'
  ) INTO has_email;
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Client' AND column_name = 'phone'
  ) INTO has_phone;
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Client' AND column_name = 'designation'
  ) INTO has_designation;

  email_sql := CASE WHEN has_email
    THEN $e$coalesce(nullif(trim(c."email"), ''), 'pending@client.local')$e$
    ELSE $e$'pending@client.local'$e$ END;
  phone_sql := CASE WHEN has_phone THEN $e$c."phone"$e$ ELSE $e$NULL::text$e$ END;
  job_sql := CASE WHEN has_designation THEN $e$c."designation"$e$ ELSE $e$NULL::text$e$ END;

  EXECUTE format(
    $q$
    INSERT INTO "Contact" ("id", "clientId", "firstName", "lastName", "email", "phone", "mobile", "jobTitle", "isPrimaryContact", "isBillingContact", "createdAt", "updatedAt")
    SELECT
      concat('c', replace(gen_random_uuid()::text, '-', '')),
      c."id",
      CASE WHEN position(' ' IN trim(coalesce(c."displayName", ''))) > 0 THEN split_part(trim(c."displayName"), ' ', 1)
           ELSE coalesce(nullif(trim(c."displayName"), ''), 'Contact') END,
      CASE WHEN position(' ' IN trim(coalesce(c."displayName", ''))) > 0 THEN trim(substring(trim(c."displayName") from position(' ' IN trim(c."displayName")) + 1))
           ELSE '' END,
      %s,
      %s,
      NULL,
      %s,
      true,
      true,
      c."createdAt",
      c."updatedAt"
    FROM "Client" c
    WHERE NOT EXISTS (SELECT 1 FROM "Contact" x WHERE x."clientId" = c."id")
    $q$,
    email_sql,
    phone_sql,
    job_sql
  );
END
$$;

-- Drop legacy Client columns if still present (matches 20260402120000)
ALTER TABLE "Client" DROP COLUMN IF EXISTS "name";
ALTER TABLE "Client" DROP COLUMN IF EXISTS "phone";
ALTER TABLE "Client" DROP COLUMN IF EXISTS "email";
ALTER TABLE "Client" DROP COLUMN IF EXISTS "designation";
ALTER TABLE "Client" DROP COLUMN IF EXISTS "companyName";
ALTER TABLE "Client" DROP COLUMN IF EXISTS "location";
ALTER TABLE "Client" DROP COLUMN IF EXISTS "billingEmail";
ALTER TABLE "Client" DROP COLUMN IF EXISTS "currency";
ALTER TABLE "Client" DROP COLUMN IF EXISTS "notes";

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Client_internalNotesUpdatedByUserId_fkey') THEN
    ALTER TABLE "Client" ADD CONSTRAINT "Client_internalNotesUpdatedByUserId_fkey"
      FOREIGN KEY ("internalNotesUpdatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;

-- === Team / TeamMember (20260409170000 + 20260409193000) ===
CREATE TABLE IF NOT EXISTS "Team" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "companyId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "TeamMember" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TeamMember_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "TeamMember" ADD COLUMN IF NOT EXISTS "role" TEXT NOT NULL DEFAULT 'USER';

CREATE UNIQUE INDEX IF NOT EXISTS "Team_companyId_name_key" ON "Team"("companyId", "name");
CREATE INDEX IF NOT EXISTS "Team_companyId_idx" ON "Team"("companyId");
CREATE UNIQUE INDEX IF NOT EXISTS "TeamMember_teamId_userId_key" ON "TeamMember"("teamId", "userId");
CREATE INDEX IF NOT EXISTS "TeamMember_teamId_idx" ON "TeamMember"("teamId");
CREATE INDEX IF NOT EXISTS "TeamMember_userId_idx" ON "TeamMember"("userId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Team_companyId_fkey') THEN
    ALTER TABLE "Team" ADD CONSTRAINT "Team_companyId_fkey"
      FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Team_createdByUserId_fkey') THEN
    ALTER TABLE "Team" ADD CONSTRAINT "Team_createdByUserId_fkey"
      FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TeamMember_teamId_fkey') THEN
    ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_teamId_fkey"
      FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TeamMember_userId_fkey') THEN
    ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;
