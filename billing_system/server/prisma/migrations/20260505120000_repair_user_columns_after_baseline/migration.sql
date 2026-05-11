-- Repair DBs that were "baselined" (migrations marked applied) without running SQL:
-- Prisma expects User.googleSub, User.createdByUserId, optional passwordHash (see schema.prisma).
-- Safe on fresh DBs: IF NOT EXISTS / duplicate_object guards.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "googleSub" TEXT;

CREATE INDEX IF NOT EXISTS "User_createdByUserId_idx" ON "User"("createdByUserId");
CREATE UNIQUE INDEX IF NOT EXISTS "User_googleSub_key" ON "User"("googleSub") WHERE "googleSub" IS NOT NULL;

-- Match migration 20260430180000: Google sign-in users have no password.
ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'User_createdByUserId_fkey'
  ) THEN
    ALTER TABLE "User"
      ADD CONSTRAINT "User_createdByUserId_fkey"
      FOREIGN KEY ("createdByUserId") REFERENCES "User"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;
