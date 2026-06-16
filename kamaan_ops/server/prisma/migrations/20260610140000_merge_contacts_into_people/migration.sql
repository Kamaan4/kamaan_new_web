-- Step 2d: merge CRM contacts and client contacts into a single "person" table.
--
-- The canonical table is "Contact". A person belongs to a company and may be
-- attached to a client ("clientId" set) or stand alone as a CRM lead
-- ("clientId" NULL). Existing CRM contacts are copied in. Nothing is deleted or
-- auto-merged, so no people records are lost.

-- 1. Release the old CRM-contact foreign keys (the table is dropped at the end).
ALTER TABLE "CrmContact" DROP CONSTRAINT "CrmContact_companyId_fkey";
ALTER TABLE "CrmContact" DROP CONSTRAINT "CrmContact_clientId_fkey";

-- 2. Add the new columns. "companyId" starts NULLABLE so existing rows survive;
--    "clientId" becomes optional so a person can be a lead with no client.
ALTER TABLE "Contact" ADD COLUMN "companyId" TEXT;
ALTER TABLE "Contact" ADD COLUMN "notes" TEXT;
ALTER TABLE "Contact" ALTER COLUMN "clientId" DROP NOT NULL;

-- 3. Backfill "companyId" on existing client-contacts from their client's company.
UPDATE "Contact" AS c
SET "companyId" = cl."companyId"
FROM "Client" AS cl
WHERE c."clientId" = cl."id";

-- 4. Copy existing CRM contacts in as company-level people (keeping their ids).
INSERT INTO "Contact" (
  "id", "companyId", "clientId", "firstName", "lastName", "email",
  "phone", "mobile", "jobTitle", "notes",
  "isPrimaryContact", "isBillingContact", "createdAt", "updatedAt"
)
SELECT
  "id", "companyId", "clientId", "firstName", "lastName", "email",
  "phone", "mobile", "jobTitle", "notes",
  false, false, "createdAt", "updatedAt"
FROM "CrmContact";

-- 5. Every row now has a company → enforce NOT NULL.
ALTER TABLE "Contact" ALTER COLUMN "companyId" SET NOT NULL;

-- 6. Drop the old table now that its rows live in "Contact".
DROP TABLE "CrmContact";

-- 7. Indexes + foreign key (names match Prisma's expectations).
CREATE INDEX "Contact_companyId_idx" ON "Contact"("companyId");
CREATE INDEX "Contact_companyId_email_idx" ON "Contact"("companyId", "email");
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
