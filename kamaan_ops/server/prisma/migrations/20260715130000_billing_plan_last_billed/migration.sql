-- Track last billed date for retainer renewals (B1).
ALTER TABLE "ClientBillingPlan" ADD COLUMN IF NOT EXISTS "lastBilledAt" TIMESTAMP(3);
