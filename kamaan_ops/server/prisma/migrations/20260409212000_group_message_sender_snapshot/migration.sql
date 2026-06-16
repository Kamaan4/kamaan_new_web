-- AlterTable
ALTER TABLE "GroupMessage"
ADD COLUMN "senderName" TEXT NOT NULL DEFAULT 'User',
ADD COLUMN "senderDisplayId" TEXT NOT NULL DEFAULT '';

-- Backfill from existing linked users
UPDATE "GroupMessage" gm
SET
  "senderName" = COALESCE(u."name", u."email", 'User'),
  "senderDisplayId" = 'USR-' || UPPER(LPAD(RIGHT(REGEXP_REPLACE(u."id", '[^a-zA-Z0-9]', '', 'g'), 6), 6, '0'))
FROM "User" u
WHERE gm."userId" = u."id";

