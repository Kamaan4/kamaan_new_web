-- CreateTable
CREATE TABLE "EmsCalendarReminder" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "dateYmd" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmsCalendarReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmsCalendarReminder_companyId_dateYmd_idx" ON "EmsCalendarReminder"("companyId", "dateYmd");

-- AddForeignKey
ALTER TABLE "EmsCalendarReminder" ADD CONSTRAINT "EmsCalendarReminder_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsCalendarReminder" ADD CONSTRAINT "EmsCalendarReminder_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
