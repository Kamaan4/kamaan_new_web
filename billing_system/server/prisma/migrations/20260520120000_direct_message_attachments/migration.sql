-- AlterTable
ALTER TABLE "DirectMessage" ADD COLUMN "attachmentPath" TEXT;
ALTER TABLE "DirectMessage" ADD COLUMN "attachmentOriginalName" TEXT;
ALTER TABLE "DirectMessage" ADD COLUMN "attachmentMimeType" TEXT;
ALTER TABLE "DirectMessage" ADD COLUMN "attachmentSizeBytes" INTEGER;

ALTER TABLE "DirectMessage" ALTER COLUMN "text" SET DEFAULT '';
