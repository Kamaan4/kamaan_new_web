-- DropIndex
DROP INDEX "ClientActivityLog_companyId_idx";

-- DropIndex
DROP INDEX "User_createdByUserId_idx";

-- AlterTable
ALTER TABLE "ClientActivityLog" ALTER COLUMN "kind" SET DEFAULT 'CLIENT_STATUS_CHANGED';

-- AlterTable
ALTER TABLE "GroupMessage" ALTER COLUMN "senderName" DROP DEFAULT,
ALTER COLUMN "senderDisplayId" DROP DEFAULT;

-- CreateTable
CREATE TABLE "PairingCode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "usedByDeviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PairingCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrackedDevice" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "label" TEXT,
    "machineName" TEXT,
    "platform" TEXT,
    "appVersion" TEXT,
    "externalDeviceId" TEXT,
    "authTokenHash" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrackedDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeActivity" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PairingCode_code_key" ON "PairingCode"("code");

-- CreateIndex
CREATE INDEX "PairingCode_companyId_expiresAt_idx" ON "PairingCode"("companyId", "expiresAt");

-- CreateIndex
CREATE INDEX "TrackedDevice_companyId_lastSeenAt_idx" ON "TrackedDevice"("companyId", "lastSeenAt");

-- CreateIndex
CREATE INDEX "TrackedDevice_externalDeviceId_idx" ON "TrackedDevice"("externalDeviceId");

-- CreateIndex
CREATE INDEX "EmployeeActivity_companyId_createdAt_idx" ON "EmployeeActivity"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "EmployeeActivity_deviceId_createdAt_idx" ON "EmployeeActivity"("deviceId", "createdAt");

-- AddForeignKey
ALTER TABLE "PairingCode" ADD CONSTRAINT "PairingCode_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PairingCode" ADD CONSTRAINT "PairingCode_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PairingCode" ADD CONSTRAINT "PairingCode_usedByDeviceId_fkey" FOREIGN KEY ("usedByDeviceId") REFERENCES "TrackedDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrackedDevice" ADD CONSTRAINT "TrackedDevice_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeActivity" ADD CONSTRAINT "EmployeeActivity_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeActivity" ADD CONSTRAINT "EmployeeActivity_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "TrackedDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
