-- Pipeline persistence: store CRM Pipeline deal cards in the database instead of
-- the browser. A Deal is a lead that lives only in CRM until it is converted to a
-- real Client (then "clientId" is set). This migration is additive — it only
-- creates a new table and touches no existing data.

CREATE TABLE "Deal" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "boardKey" TEXT NOT NULL,
    "clientName" TEXT NOT NULL DEFAULT '',
    "stage" TEXT NOT NULL DEFAULT 'Lead',
    "dealValue" INTEGER NOT NULL DEFAULT 0,
    "contactName" TEXT NOT NULL DEFAULT '',
    "daysInStage" INTEGER NOT NULL DEFAULT 0,
    "assignedUser" TEXT NOT NULL DEFAULT '',
    "tag" TEXT NOT NULL DEFAULT '',
    "dealDate" TEXT NOT NULL DEFAULT '',
    "clientId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Deal_companyId_boardKey_idx" ON "Deal"("companyId", "boardKey");
CREATE INDEX "Deal_clientId_idx" ON "Deal"("clientId");

ALTER TABLE "Deal" ADD CONSTRAINT "Deal_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;
