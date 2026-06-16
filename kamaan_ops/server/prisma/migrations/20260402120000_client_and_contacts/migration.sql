-- CreateEnum
CREATE TYPE "ClientType" AS ENUM ('COMPANY', 'INDIVIDUAL');

-- CreateEnum
CREATE TYPE "ClientStatus" AS ENUM ('PROSPECT', 'ACTIVE', 'INACTIVE');

-- AlterEnum (PostgreSQL: new values must be committed before use in some setups; single migration file runs in one transaction — if this fails, split file.)
ALTER TYPE "PaymentTerms" ADD VALUE 'NET_60';
ALTER TYPE "PaymentTerms" ADD VALUE 'DUE_ON_RECEIPT';

-- AlterTable: add new Client columns (keep old columns until backfill)
ALTER TABLE "Client" ADD COLUMN "displayName" TEXT,
ADD COLUMN "clientType" "ClientType" NOT NULL DEFAULT 'COMPANY',
ADD COLUMN "status" "ClientStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "billingStreet" TEXT NOT NULL DEFAULT '',
ADD COLUMN "billingCity" TEXT NOT NULL DEFAULT '',
ADD COLUMN "billingCountry" TEXT NOT NULL DEFAULT '',
ADD COLUMN "billingPostalCode" TEXT NOT NULL DEFAULT '',
ADD COLUMN "defaultCurrency" TEXT,
ADD COLUMN "taxNumber" TEXT,
ADD COLUMN "defaultTaxRate" DOUBLE PRECISION,
ADD COLUMN "website" TEXT,
ADD COLUMN "industry" TEXT,
ADD COLUMN "internalNotes" TEXT,
ADD COLUMN "clientSince" TIMESTAMP(3);

UPDATE "Client" SET
  "displayName" = COALESCE(NULLIF(TRIM("companyName"), ''), NULLIF(TRIM("name"), ''), 'Client'),
  "defaultCurrency" = "currency",
  "internalNotes" = "notes",
  "billingCity" = COALESCE(NULLIF(TRIM("location"), ''), '');

UPDATE "Client" SET "displayName" = 'Client' WHERE "displayName" IS NULL OR TRIM("displayName") = '';

ALTER TABLE "Client" ALTER COLUMN "displayName" SET NOT NULL;

-- CreateTable Contact
CREATE TABLE "Contact" (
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

CREATE INDEX "Contact_clientId_idx" ON "Contact"("clientId");

ALTER TABLE "Contact" ADD CONSTRAINT "Contact_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed one contact per existing client from legacy name / email / phone
INSERT INTO "Contact" ("id", "clientId", "firstName", "lastName", "email", "phone", "mobile", "jobTitle", "isPrimaryContact", "isBillingContact", "createdAt", "updatedAt")
SELECT
  concat('c', replace(gen_random_uuid()::text, '-', '')),
  c."id",
  CASE
    WHEN position(' ' IN trim(coalesce(c."name", ''))) > 0 THEN split_part(trim(c."name"), ' ', 1)
    ELSE coalesce(nullif(trim(c."name"), ''), 'Contact')
  END,
  CASE
    WHEN position(' ' IN trim(coalesce(c."name", ''))) > 0 THEN trim(substring(trim(c."name") from position(' ' IN trim(c."name")) + 1))
    ELSE ''
  END,
  coalesce(nullif(trim(c."email"), ''), 'pending@client.local'),
  c."phone",
  NULL,
  c."designation",
  true,
  true,
  c."createdAt",
  c."updatedAt"
FROM "Client" c;

-- Drop legacy columns
ALTER TABLE "Client" DROP COLUMN "name",
DROP COLUMN "phone",
DROP COLUMN "email",
DROP COLUMN "designation",
DROP COLUMN "companyName",
DROP COLUMN "location",
DROP COLUMN "billingEmail",
DROP COLUMN "currency",
DROP COLUMN "notes";
