-- Human-readable client reference numbers (e.g. "CL-0001"), unique per company.
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "clientNumber" TEXT;

-- Backfill existing clients that don't have one yet, oldest-first per company.
DO $$
DECLARE
  co RECORD;
  cl RECORD;
  seq INT;
BEGIN
  FOR co IN SELECT DISTINCT "companyId" FROM "Client" LOOP
    seq := 1;
    FOR cl IN
      SELECT id FROM "Client"
      WHERE "companyId" = co."companyId" AND "clientNumber" IS NULL
      ORDER BY "createdAt", id
    LOOP
      UPDATE "Client" SET "clientNumber" = 'CL-' || LPAD(seq::text, 4, '0') WHERE id = cl.id;
      seq := seq + 1;
    END LOOP;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "Client_companyId_clientNumber_key" ON "Client"("companyId", "clientNumber");
