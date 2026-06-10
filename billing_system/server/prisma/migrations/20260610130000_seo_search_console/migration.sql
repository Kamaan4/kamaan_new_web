-- CreateTable: per-company Google Search Console connection + cached summary
CREATE TABLE "SeoConnection" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "propertyUrl" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "lastError" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "cacheJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeoConnection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SeoConnection_companyId_key" ON "SeoConnection"("companyId");

-- AddForeignKey
ALTER TABLE "SeoConnection" ADD CONSTRAINT "SeoConnection_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable: live metrics cached onto each tracked keyword (filled in on sync)
ALTER TABLE "SeoKeyword" ADD COLUMN "position" DOUBLE PRECISION;
ALTER TABLE "SeoKeyword" ADD COLUMN "clicks" INTEGER;
ALTER TABLE "SeoKeyword" ADD COLUMN "impressions" INTEGER;
ALTER TABLE "SeoKeyword" ADD COLUMN "dataUpdatedAt" TIMESTAMP(3);
