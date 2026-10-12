-- A service client can point at the agency (billing) client it belongs to, so the
-- client's invoices and quotes can be shown, read-only, in Client services.
ALTER TABLE "ServiceClient" ADD COLUMN IF NOT EXISTS "linkedClientId" TEXT;
CREATE INDEX IF NOT EXISTS "ServiceClient_linkedClientId_idx" ON "ServiceClient"("linkedClientId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ServiceClient_linkedClientId_fkey') THEN
    ALTER TABLE "ServiceClient"
      ADD CONSTRAINT "ServiceClient_linkedClientId_fkey"
      FOREIGN KEY ("linkedClientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
