-- Add wire-transfer fields so BankAccount can represent non-UK accounts
-- (US ABA/SWIFT wires, per-account beneficiary name/type, bank address).
ALTER TABLE "BankAccount" ADD COLUMN IF NOT EXISTS "bankAddress" TEXT;
ALTER TABLE "BankAccount" ADD COLUMN IF NOT EXISTS "accountType" TEXT;
ALTER TABLE "BankAccount" ADD COLUMN IF NOT EXISTS "routingNumber" TEXT;
ALTER TABLE "BankAccount" ADD COLUMN IF NOT EXISTS "swiftCode" TEXT;
ALTER TABLE "BankAccount" ADD COLUMN IF NOT EXISTS "transferType" TEXT;
ALTER TABLE "BankAccount" ADD COLUMN IF NOT EXISTS "beneficiaryName" TEXT;
