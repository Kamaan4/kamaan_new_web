-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "location" TEXT,
ADD COLUMN     "tags" TEXT;

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "tags" TEXT;
