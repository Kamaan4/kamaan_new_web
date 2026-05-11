-- Billing System Schema for Supabase
-- Run this in Supabase SQL Editor

-- =====================
-- ENUM TYPES
-- =====================

CREATE TYPE "BillableCategory" AS ENUM (
    'RETAINER',
    'EXTRA_WORK',
    'EXPENSE'
);

CREATE TYPE "BillableStatus" AS ENUM (
    'UNBILLED',
    'ADDED_TO_INVOICE',
    'BILLED'
);

CREATE TYPE "BillingFrequency" AS ENUM (
    'ONE_TIME',
    'MONTHLY',
    'WEEKLY',
    'YEARLY'
);

CREATE TYPE "BillingPlanType" AS ENUM (
    'RETAINER',
    'PROJECT',
    'HOURLY',
    'PASS_THROUGH'
);

CREATE TYPE "InvoiceStatus" AS ENUM (
    'DRAFT',
    'SENT',
    'PAID',
    'OVERDUE',
    'CANCELLED'
);

CREATE TYPE "PaymentMethod" AS ENUM (
    'BANK_TRANSFER',
    'CASH',
    'STRIPE',
    'PAYPAL',
    'OTHER'
);

CREATE TYPE "PaymentTerms" AS ENUM (
    'NET_7',
    'NET_15',
    'NET_30'
);

CREATE TYPE "UserRole" AS ENUM (
    'OWNER',
    'ADMIN',
    'USER'
);

-- =====================
-- TABLES
-- =====================

-- Plan (must be created first - Company references it)
CREATE TABLE "Plan" (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    "monthlyPriceCents" INTEGER NOT NULL,
    "maxInvoicesPerMonth" INTEGER,
    "maxClients" INTEGER,
    "maxUsers" INTEGER,
    "featuresJson" JSONB
);

-- Company
CREATE TABLE "Company" (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    "logoUrl" TEXT,
    "taxId" TEXT,
    address TEXT,
    currency TEXT DEFAULT 'USD' NOT NULL,
    timezone TEXT DEFAULT 'UTC' NOT NULL,
    "planId" TEXT NOT NULL REFERENCES "Plan"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "contactPersonName" TEXT,
    "contactPersonPosition" TEXT,
    email TEXT,
    phone TEXT,
    "signatureUrl" TEXT
);

-- User
CREATE TABLE "User" (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    name TEXT,
    role "UserRole" DEFAULT 'USER' NOT NULL,
    "companyId" TEXT NOT NULL REFERENCES "Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

-- Client
CREATE TABLE "Client" (
    id TEXT PRIMARY KEY,
    "companyId" TEXT NOT NULL REFERENCES "Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    designation TEXT,
    "companyName" TEXT,
    "billingEmail" TEXT,
    currency TEXT,
    "paymentTerms" "PaymentTerms" DEFAULT 'NET_30' NOT NULL,
    "chargeTax" BOOLEAN DEFAULT TRUE NOT NULL,
    notes TEXT,
    "outstandingBalanceCents" INTEGER DEFAULT 0 NOT NULL,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    location TEXT,
    tags TEXT
);

-- ClientBillingPlan
CREATE TABLE "ClientBillingPlan" (
    id TEXT PRIMARY KEY,
    "companyId" TEXT NOT NULL REFERENCES "Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    "clientId" TEXT NOT NULL REFERENCES "Client"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    type "BillingPlanType" NOT NULL,
    "amountCents" INTEGER,
    "rateCents" INTEGER,
    "startDate" TIMESTAMP(3) NOT NULL,
    frequency "BillingFrequency" NOT NULL,
    "scopeText" TEXT,
    "overageRules" TEXT,
    "isActive" BOOLEAN DEFAULT TRUE NOT NULL,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

-- BankAccount
CREATE TABLE "BankAccount" (
    id TEXT PRIMARY KEY,
    "companyId" TEXT NOT NULL REFERENCES "Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    name TEXT NOT NULL,
    "bankName" TEXT,
    "accountNumber" TEXT,
    "sortCode" TEXT,
    iban TEXT,
    "isDefault" BOOLEAN DEFAULT FALSE NOT NULL,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

-- Invoice
CREATE TABLE "Invoice" (
    id TEXT PRIMARY KEY,
    "companyId" TEXT NOT NULL REFERENCES "Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    "clientId" TEXT REFERENCES "Client"(id) ON UPDATE CASCADE ON DELETE SET NULL,
    "invoiceNumber" TEXT NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3),
    status "InvoiceStatus" DEFAULT 'DRAFT' NOT NULL,
    currency TEXT NOT NULL,
    "subtotalCents" INTEGER NOT NULL,
    "taxCents" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "amountPaidCents" INTEGER DEFAULT 0 NOT NULL,
    "sentAt" TIMESTAMP(3),
    "viewedAt" TIMESTAMP(3),
    "lastReminderAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "bankAccountId" TEXT REFERENCES "BankAccount"(id) ON UPDATE CASCADE ON DELETE SET NULL,
    "internalNotes" TEXT,
    tags TEXT
);

-- InvoiceItem
CREATE TABLE "InvoiceItem" (
    id TEXT PRIMARY KEY,
    "invoiceId" TEXT NOT NULL REFERENCES "Invoice"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    description TEXT NOT NULL,
    quantity DOUBLE PRECISION DEFAULT 1 NOT NULL,
    "unitPriceCents" INTEGER NOT NULL,
    "taxRate" DOUBLE PRECISION DEFAULT 0 NOT NULL,
    "lineTotalCents" INTEGER NOT NULL,
    "sortOrder" INTEGER DEFAULT 0 NOT NULL
);

-- BillableItem
CREATE TABLE "BillableItem" (
    id TEXT PRIMARY KEY,
    "companyId" TEXT NOT NULL REFERENCES "Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    "clientId" TEXT NOT NULL REFERENCES "Client"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    date TIMESTAMP(3) NOT NULL,
    description TEXT NOT NULL,
    quantity DOUBLE PRECISION DEFAULT 1 NOT NULL,
    "rateCents" INTEGER NOT NULL,
    category "BillableCategory" NOT NULL,
    billable BOOLEAN DEFAULT TRUE NOT NULL,
    status "BillableStatus" DEFAULT 'UNBILLED' NOT NULL,
    "invoiceId" TEXT REFERENCES "Invoice"(id) ON UPDATE CASCADE ON DELETE SET NULL,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

-- Payment
CREATE TABLE "Payment" (
    id TEXT PRIMARY KEY,
    "invoiceId" TEXT NOT NULL REFERENCES "Invoice"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    "amountCents" INTEGER NOT NULL,
    method "PaymentMethod" NOT NULL,
    reference TEXT,
    "paidAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Product
CREATE TABLE "Product" (
    id TEXT PRIMARY KEY,
    "companyId" TEXT NOT NULL REFERENCES "Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    name TEXT NOT NULL,
    description TEXT,
    "rateCents" INTEGER NOT NULL,
    category "BillableCategory" NOT NULL,
    "isActive" BOOLEAN DEFAULT TRUE NOT NULL,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

-- Prisma migrations table (Prisma needs this)
CREATE TABLE _prisma_migrations (
    id VARCHAR(36) PRIMARY KEY,
    checksum VARCHAR(64) NOT NULL,
    finished_at TIMESTAMPTZ,
    migration_name VARCHAR(255) NOT NULL,
    logs TEXT,
    rolled_back_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    applied_steps_count INTEGER DEFAULT 0 NOT NULL
);

-- =====================
-- INDEXES
-- =====================

CREATE UNIQUE INDEX "User_email_key" ON "User"(email);
CREATE UNIQUE INDEX "Invoice_companyId_invoiceNumber_key" ON "Invoice"("companyId", "invoiceNumber");

CREATE INDEX "BankAccount_companyId_idx" ON "BankAccount"("companyId");
CREATE INDEX "ClientBillingPlan_companyId_clientId_idx" ON "ClientBillingPlan"("companyId", "clientId");
CREATE INDEX "BillableItem_companyId_clientId_status_date_idx" ON "BillableItem"("companyId", "clientId", status, date);
CREATE INDEX "Invoice_companyId_clientId_status_idx" ON "Invoice"("companyId", "clientId", status);
CREATE INDEX "Payment_invoiceId_idx" ON "Payment"("invoiceId");
CREATE INDEX "Product_companyId_isActive_idx" ON "Product"("companyId", "isActive");

-- =====================
-- SEED DATA: Default Plan
-- =====================

INSERT INTO "Plan" (id, name, "monthlyPriceCents", "maxInvoicesPerMonth", "maxClients", "maxUsers")
VALUES ('free', 'Free', 0, 100, 50, 3);
