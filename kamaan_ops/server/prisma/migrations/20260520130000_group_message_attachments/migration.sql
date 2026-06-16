-- AlterTable
ALTER TABLE "GroupMessage" ADD COLUMN "attachmentPath" TEXT;
ALTER TABLE "GroupMessage" ADD COLUMN "attachmentOriginalName" TEXT;
ALTER TABLE "GroupMessage" ADD COLUMN "attachmentMimeType" TEXT;
ALTER TABLE "GroupMessage" ADD COLUMN "attachmentSizeBytes" INTEGER;

ALTER TABLE "GroupMessage" ALTER COLUMN "text" SET DEFAULT '';
