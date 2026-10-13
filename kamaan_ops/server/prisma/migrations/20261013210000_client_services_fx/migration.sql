-- Exchange rates for Client services (per-client currency, USD roll-up on the board).
ALTER TABLE "ClientServicesSettings" ADD COLUMN IF NOT EXISTS "fxJson" JSONB;
