-- Custom company roles + permission checklist for USER accounts

CREATE TABLE "CompanyCustomRole" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyCustomRole_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompanyCustomRolePermission" (
    "id" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "permissionKey" TEXT NOT NULL,

    CONSTRAINT "CompanyCustomRolePermission_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "User" ADD COLUMN "companyCustomRoleId" TEXT;

CREATE UNIQUE INDEX "CompanyCustomRole_companyId_name_key" ON "CompanyCustomRole"("companyId", "name");

CREATE INDEX "CompanyCustomRole_companyId_idx" ON "CompanyCustomRole"("companyId");

CREATE UNIQUE INDEX "CompanyCustomRolePermission_roleId_permissionKey_key" ON "CompanyCustomRolePermission"("roleId", "permissionKey");

CREATE INDEX "CompanyCustomRolePermission_roleId_idx" ON "CompanyCustomRolePermission"("roleId");

ALTER TABLE "CompanyCustomRole" ADD CONSTRAINT "CompanyCustomRole_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CompanyCustomRolePermission" ADD CONSTRAINT "CompanyCustomRolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "CompanyCustomRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "User" ADD CONSTRAINT "User_companyCustomRoleId_fkey" FOREIGN KEY ("companyCustomRoleId") REFERENCES "CompanyCustomRole"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "User_companyCustomRoleId_idx" ON "User"("companyCustomRoleId");
