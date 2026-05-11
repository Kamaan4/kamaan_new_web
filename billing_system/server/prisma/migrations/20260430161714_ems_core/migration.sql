-- CreateEnum
CREATE TYPE "EmsEmploymentStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'TERMINATED');

-- CreateEnum
CREATE TYPE "EmsRequisitionStatus" AS ENUM ('OPEN', 'ON_HOLD', 'CLOSED');

-- CreateEnum
CREATE TYPE "EmsCandidateStage" AS ENUM ('APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED');

-- CreateTable
CREATE TABLE "EmsEmployeeProfile" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobTitle" TEXT,
    "department" TEXT,
    "employeeNumber" TEXT,
    "employmentStatus" "EmsEmploymentStatus" NOT NULL DEFAULT 'ACTIVE',
    "hireDate" TIMESTAMP(3),
    "managerUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmsEmployeeProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsShiftAssignment" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmsShiftAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsJobRequisition" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "department" TEXT,
    "headcount" INTEGER NOT NULL DEFAULT 1,
    "status" "EmsRequisitionStatus" NOT NULL DEFAULT 'OPEN',
    "hiringManagerUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmsJobRequisition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmsCandidate" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "requisitionId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "stage" "EmsCandidateStage" NOT NULL DEFAULT 'APPLIED',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmsCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmsEmployeeProfile_userId_key" ON "EmsEmployeeProfile"("userId");

-- CreateIndex
CREATE INDEX "EmsEmployeeProfile_companyId_idx" ON "EmsEmployeeProfile"("companyId");

-- CreateIndex
CREATE INDEX "EmsEmployeeProfile_managerUserId_idx" ON "EmsEmployeeProfile"("managerUserId");

-- CreateIndex
CREATE INDEX "EmsShiftAssignment_companyId_startsAt_idx" ON "EmsShiftAssignment"("companyId", "startsAt");

-- CreateIndex
CREATE INDEX "EmsShiftAssignment_userId_startsAt_idx" ON "EmsShiftAssignment"("userId", "startsAt");

-- CreateIndex
CREATE INDEX "EmsJobRequisition_companyId_status_idx" ON "EmsJobRequisition"("companyId", "status");

-- CreateIndex
CREATE INDEX "EmsCandidate_companyId_requisitionId_idx" ON "EmsCandidate"("companyId", "requisitionId");

-- CreateIndex
CREATE INDEX "EmsCandidate_companyId_stage_idx" ON "EmsCandidate"("companyId", "stage");

-- AddForeignKey
ALTER TABLE "EmsEmployeeProfile" ADD CONSTRAINT "EmsEmployeeProfile_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsEmployeeProfile" ADD CONSTRAINT "EmsEmployeeProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsEmployeeProfile" ADD CONSTRAINT "EmsEmployeeProfile_managerUserId_fkey" FOREIGN KEY ("managerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsShiftAssignment" ADD CONSTRAINT "EmsShiftAssignment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsShiftAssignment" ADD CONSTRAINT "EmsShiftAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsJobRequisition" ADD CONSTRAINT "EmsJobRequisition_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsCandidate" ADD CONSTRAINT "EmsCandidate_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmsCandidate" ADD CONSTRAINT "EmsCandidate_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES "EmsJobRequisition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
