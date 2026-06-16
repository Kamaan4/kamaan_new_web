-- CreateTable
CREATE TABLE "HomeSpace" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "spaceKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "workspaceEnabled" BOOLEAN NOT NULL DEFAULT true,
    "defaultPermission" TEXT NOT NULL DEFAULT 'full-edit',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomeSpace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomeSpaceMember" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "permission" TEXT NOT NULL DEFAULT 'full-edit',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HomeSpaceMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HomeSpace_companyId_ownerUserId_spaceKey_key" ON "HomeSpace"("companyId", "ownerUserId", "spaceKey");

-- CreateIndex
CREATE INDEX "HomeSpace_companyId_idx" ON "HomeSpace"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "HomeSpaceMember_spaceId_userId_key" ON "HomeSpaceMember"("spaceId", "userId");

-- CreateIndex
CREATE INDEX "HomeSpaceMember_userId_idx" ON "HomeSpaceMember"("userId");

-- AddForeignKey
ALTER TABLE "HomeSpace" ADD CONSTRAINT "HomeSpace_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeSpace" ADD CONSTRAINT "HomeSpace_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeSpaceMember" ADD CONSTRAINT "HomeSpaceMember_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "HomeSpace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HomeSpaceMember" ADD CONSTRAINT "HomeSpaceMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
