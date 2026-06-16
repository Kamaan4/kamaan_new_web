--
-- PostgreSQL database dump
--

\restrict C3tzrneBHLh1cd6dRjzoe0weMWKGfvFx3aGFjhPCaUID3jxQoG9LIwQmNXrpwaP

-- Dumped from database version 18.3
-- Dumped by pg_dump version 18.2

-- Started on 2026-05-05 00:46:36

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 893 (class 1247 OID 18440)
-- Name: BillableCategory; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."BillableCategory" AS ENUM (
    'RETAINER',
    'EXTRA_WORK',
    'EXPENSE'
);


ALTER TYPE public."BillableCategory" OWNER TO postgres;

--
-- TOC entry 896 (class 1247 OID 18448)
-- Name: BillableStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."BillableStatus" AS ENUM (
    'UNBILLED',
    'ADDED_TO_INVOICE',
    'BILLED'
);


ALTER TYPE public."BillableStatus" OWNER TO postgres;

--
-- TOC entry 890 (class 1247 OID 18430)
-- Name: BillingFrequency; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."BillingFrequency" AS ENUM (
    'ONE_TIME',
    'MONTHLY',
    'WEEKLY',
    'YEARLY'
);


ALTER TYPE public."BillingFrequency" OWNER TO postgres;

--
-- TOC entry 887 (class 1247 OID 18420)
-- Name: BillingPlanType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."BillingPlanType" AS ENUM (
    'RETAINER',
    'PROJECT',
    'HOURLY',
    'PASS_THROUGH'
);


ALTER TYPE public."BillingPlanType" OWNER TO postgres;

--
-- TOC entry 941 (class 1247 OID 18764)
-- Name: ClientStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ClientStatus" AS ENUM (
    'PROSPECT',
    'ACTIVE',
    'INACTIVE'
);


ALTER TYPE public."ClientStatus" OWNER TO postgres;

--
-- TOC entry 938 (class 1247 OID 18759)
-- Name: ClientType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ClientType" AS ENUM (
    'COMPANY',
    'INDIVIDUAL'
);


ALTER TYPE public."ClientType" OWNER TO postgres;

--
-- TOC entry 983 (class 1247 OID 24394)
-- Name: EmsCandidateStage; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."EmsCandidateStage" AS ENUM (
    'APPLIED',
    'SCREENING',
    'INTERVIEW',
    'OFFER',
    'HIRED',
    'REJECTED'
);


ALTER TYPE public."EmsCandidateStage" OWNER TO postgres;

--
-- TOC entry 977 (class 1247 OID 24378)
-- Name: EmsEmploymentStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."EmsEmploymentStatus" AS ENUM (
    'ACTIVE',
    'ON_LEAVE',
    'TERMINATED'
);


ALTER TYPE public."EmsEmploymentStatus" OWNER TO postgres;

--
-- TOC entry 980 (class 1247 OID 24386)
-- Name: EmsRequisitionStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."EmsRequisitionStatus" AS ENUM (
    'OPEN',
    'ON_HOLD',
    'CLOSED'
);


ALTER TYPE public."EmsRequisitionStatus" OWNER TO postgres;

--
-- TOC entry 899 (class 1247 OID 18456)
-- Name: InvoiceStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."InvoiceStatus" AS ENUM (
    'DRAFT',
    'SENT',
    'PAID',
    'OVERDUE',
    'CANCELLED'
);


ALTER TYPE public."InvoiceStatus" OWNER TO postgres;

--
-- TOC entry 902 (class 1247 OID 18468)
-- Name: PaymentMethod; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PaymentMethod" AS ENUM (
    'BANK_TRANSFER',
    'CASH',
    'STRIPE',
    'PAYPAL',
    'OTHER'
);


ALTER TYPE public."PaymentMethod" OWNER TO postgres;

--
-- TOC entry 884 (class 1247 OID 18412)
-- Name: PaymentTerms; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PaymentTerms" AS ENUM (
    'NET_7',
    'NET_15',
    'NET_30',
    'NET_60',
    'DUE_ON_RECEIPT'
);


ALTER TYPE public."PaymentTerms" OWNER TO postgres;

--
-- TOC entry 950 (class 1247 OID 18846)
-- Name: QuoteStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."QuoteStatus" AS ENUM (
    'DRAFT',
    'SENT',
    'ACCEPTED',
    'DECLINED',
    'EXPIRED'
);


ALTER TYPE public."QuoteStatus" OWNER TO postgres;

--
-- TOC entry 881 (class 1247 OID 18404)
-- Name: UserRole; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."UserRole" AS ENUM (
    'OWNER',
    'ADMIN',
    'USER'
);


ALTER TYPE public."UserRole" OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 245 (class 1259 OID 24529)
-- Name: AgentScreenshot; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."AgentScreenshot" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "deviceId" text NOT NULL,
    "capturedAt" timestamp(3) without time zone NOT NULL,
    "filePath" text NOT NULL,
    width integer,
    height integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."AgentScreenshot" OWNER TO postgres;

--
-- TOC entry 230 (class 1259 OID 18727)
-- Name: BankAccount; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."BankAccount" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    name text NOT NULL,
    "bankName" text,
    "accountNumber" text,
    "sortCode" text,
    iban text,
    "isDefault" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."BankAccount" OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 18559)
-- Name: BillableItem; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."BillableItem" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "clientId" text NOT NULL,
    date timestamp(3) without time zone NOT NULL,
    description text NOT NULL,
    quantity double precision DEFAULT 1 NOT NULL,
    "rateCents" integer NOT NULL,
    category public."BillableCategory" NOT NULL,
    billable boolean DEFAULT true NOT NULL,
    status public."BillableStatus" DEFAULT 'UNBILLED'::public."BillableStatus" NOT NULL,
    "invoiceId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."BillableItem" OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 18522)
-- Name: Client; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Client" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "paymentTerms" public."PaymentTerms" DEFAULT 'NET_30'::public."PaymentTerms" NOT NULL,
    "chargeTax" boolean DEFAULT true NOT NULL,
    "outstandingBalanceCents" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    tags text,
    "displayName" text NOT NULL,
    "clientType" public."ClientType" DEFAULT 'COMPANY'::public."ClientType" NOT NULL,
    status public."ClientStatus" DEFAULT 'ACTIVE'::public."ClientStatus" NOT NULL,
    "billingStreet" text DEFAULT ''::text NOT NULL,
    "billingCity" text DEFAULT ''::text NOT NULL,
    "billingCountry" text DEFAULT ''::text NOT NULL,
    "billingPostalCode" text DEFAULT ''::text NOT NULL,
    "defaultCurrency" text,
    "taxNumber" text,
    "defaultTaxRate" double precision,
    website text,
    industry text,
    "internalNotes" text,
    "clientSince" timestamp(3) without time zone,
    "internalNotesUpdatedAt" timestamp(3) without time zone,
    "internalNotesUpdatedByUserId" text
);


ALTER TABLE public."Client" OWNER TO postgres;

--
-- TOC entry 232 (class 1259 OID 18813)
-- Name: ClientActivityLog; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ClientActivityLog" (
    id text NOT NULL,
    "clientId" text,
    "companyId" text NOT NULL,
    "userId" text,
    "userEmail" text,
    kind text DEFAULT 'CLIENT_STATUS_CHANGED'::text NOT NULL,
    "fromStatus" public."ClientStatus",
    "toStatus" public."ClientStatus",
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "invoiceId" text,
    "quoteId" text,
    summary text,
    metadata jsonb
);


ALTER TABLE public."ClientActivityLog" OWNER TO postgres;

--
-- TOC entry 224 (class 1259 OID 18541)
-- Name: ClientBillingPlan; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ClientBillingPlan" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "clientId" text NOT NULL,
    type public."BillingPlanType" NOT NULL,
    "amountCents" integer,
    "rateCents" integer,
    "startDate" timestamp(3) without time zone NOT NULL,
    frequency public."BillingFrequency" NOT NULL,
    "scopeText" text,
    "overageRules" text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."ClientBillingPlan" OWNER TO postgres;

--
-- TOC entry 220 (class 1259 OID 18479)
-- Name: Company; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Company" (
    id text NOT NULL,
    name text NOT NULL,
    "logoUrl" text,
    "taxId" text,
    address text,
    currency text DEFAULT 'USD'::text NOT NULL,
    timezone text DEFAULT 'UTC'::text NOT NULL,
    "planId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "contactPersonName" text,
    "contactPersonPosition" text,
    email text,
    phone text,
    "signatureUrl" text
);


ALTER TABLE public."Company" OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 18788)
-- Name: Contact; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Contact" (
    id text NOT NULL,
    "clientId" text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    email text NOT NULL,
    phone text,
    mobile text,
    "jobTitle" text,
    "isPrimaryContact" boolean DEFAULT false NOT NULL,
    "isBillingContact" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Contact" OWNER TO postgres;

--
-- TOC entry 240 (class 1259 OID 22954)
-- Name: CrmContact; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."CrmContact" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    email text NOT NULL,
    phone text,
    mobile text,
    "jobTitle" text,
    notes text,
    "clientId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."CrmContact" OWNER TO postgres;

--
-- TOC entry 239 (class 1259 OID 20217)
-- Name: EmployeeActivity; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."EmployeeActivity" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "deviceId" text NOT NULL,
    type text NOT NULL,
    "startedAt" timestamp(3) without time zone,
    "endedAt" timestamp(3) without time zone,
    payload jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."EmployeeActivity" OWNER TO postgres;

--
-- TOC entry 244 (class 1259 OID 24456)
-- Name: EmsCandidate; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."EmsCandidate" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "requisitionId" text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    email text NOT NULL,
    phone text,
    stage public."EmsCandidateStage" DEFAULT 'APPLIED'::public."EmsCandidateStage" NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."EmsCandidate" OWNER TO postgres;

--
-- TOC entry 241 (class 1259 OID 24407)
-- Name: EmsEmployeeProfile; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."EmsEmployeeProfile" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "userId" text NOT NULL,
    "jobTitle" text,
    department text,
    "employeeNumber" text,
    "employmentStatus" public."EmsEmploymentStatus" DEFAULT 'ACTIVE'::public."EmsEmploymentStatus" NOT NULL,
    "hireDate" timestamp(3) without time zone,
    "managerUserId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."EmsEmployeeProfile" OWNER TO postgres;

--
-- TOC entry 243 (class 1259 OID 24439)
-- Name: EmsJobRequisition; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."EmsJobRequisition" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    title text NOT NULL,
    department text,
    headcount integer DEFAULT 1 NOT NULL,
    status public."EmsRequisitionStatus" DEFAULT 'OPEN'::public."EmsRequisitionStatus" NOT NULL,
    "hiringManagerUserId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."EmsJobRequisition" OWNER TO postgres;

--
-- TOC entry 242 (class 1259 OID 24422)
-- Name: EmsShiftAssignment; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."EmsShiftAssignment" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "userId" text NOT NULL,
    "startsAt" timestamp(3) without time zone NOT NULL,
    "endsAt" timestamp(3) without time zone NOT NULL,
    notes text,
    status text DEFAULT 'SCHEDULED'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."EmsShiftAssignment" OWNER TO postgres;

--
-- TOC entry 236 (class 1259 OID 18969)
-- Name: GroupMessage; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."GroupMessage" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "userId" text NOT NULL,
    text text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "senderName" text NOT NULL,
    "senderDisplayId" text NOT NULL
);


ALTER TABLE public."GroupMessage" OWNER TO postgres;

--
-- TOC entry 226 (class 1259 OID 18582)
-- Name: Invoice; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Invoice" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "clientId" text,
    "invoiceNumber" text NOT NULL,
    "issueDate" timestamp(3) without time zone NOT NULL,
    "dueDate" timestamp(3) without time zone,
    status public."InvoiceStatus" DEFAULT 'DRAFT'::public."InvoiceStatus" NOT NULL,
    currency text NOT NULL,
    "subtotalCents" integer NOT NULL,
    "taxCents" integer NOT NULL,
    "totalCents" integer NOT NULL,
    "amountPaidCents" integer DEFAULT 0 NOT NULL,
    "sentAt" timestamp(3) without time zone,
    "viewedAt" timestamp(3) without time zone,
    "lastReminderAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "bankAccountId" text,
    "internalNotes" text,
    tags text
);


ALTER TABLE public."Invoice" OWNER TO postgres;

--
-- TOC entry 227 (class 1259 OID 18605)
-- Name: InvoiceItem; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."InvoiceItem" (
    id text NOT NULL,
    "invoiceId" text NOT NULL,
    description text NOT NULL,
    quantity double precision DEFAULT 1 NOT NULL,
    "unitPriceCents" integer NOT NULL,
    "taxRate" double precision DEFAULT 0 NOT NULL,
    "lineTotalCents" integer NOT NULL,
    "sortOrder" integer DEFAULT 0 NOT NULL
);


ALTER TABLE public."InvoiceItem" OWNER TO postgres;

--
-- TOC entry 237 (class 1259 OID 20191)
-- Name: PairingCode; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."PairingCode" (
    id text NOT NULL,
    code text NOT NULL,
    "companyId" text NOT NULL,
    "createdByUserId" text,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "usedAt" timestamp(3) without time zone,
    "usedByDeviceId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."PairingCode" OWNER TO postgres;

--
-- TOC entry 228 (class 1259 OID 18621)
-- Name: Payment; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Payment" (
    id text NOT NULL,
    "invoiceId" text NOT NULL,
    "amountCents" integer NOT NULL,
    method public."PaymentMethod" NOT NULL,
    reference text,
    "paidAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."Payment" OWNER TO postgres;

--
-- TOC entry 221 (class 1259 OID 18496)
-- Name: Plan; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Plan" (
    id text NOT NULL,
    name text NOT NULL,
    "monthlyPriceCents" integer NOT NULL,
    "maxInvoicesPerMonth" integer,
    "maxClients" integer,
    "maxUsers" integer,
    "featuresJson" jsonb
);


ALTER TABLE public."Plan" OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 18702)
-- Name: Product; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Product" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    name text NOT NULL,
    description text,
    "rateCents" integer NOT NULL,
    category public."BillableCategory" NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Product" OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 18857)
-- Name: Quote; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Quote" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    "clientId" text NOT NULL,
    "quoteNumber" text NOT NULL,
    title text DEFAULT ''::text NOT NULL,
    status public."QuoteStatus" DEFAULT 'DRAFT'::public."QuoteStatus" NOT NULL,
    "totalCents" integer DEFAULT 0 NOT NULL,
    currency text NOT NULL,
    "issueDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Quote" OWNER TO postgres;

--
-- TOC entry 234 (class 1259 OID 18910)
-- Name: Team; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Team" (
    id text NOT NULL,
    name text NOT NULL,
    description text,
    "companyId" text NOT NULL,
    "createdByUserId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."Team" OWNER TO postgres;

--
-- TOC entry 235 (class 1259 OID 18924)
-- Name: TeamMember; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TeamMember" (
    id text NOT NULL,
    "teamId" text NOT NULL,
    "userId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    role text DEFAULT 'USER'::text NOT NULL
);


ALTER TABLE public."TeamMember" OWNER TO postgres;

--
-- TOC entry 238 (class 1259 OID 20204)
-- Name: TrackedDevice; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TrackedDevice" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    label text,
    "machineName" text,
    platform text,
    "appVersion" text,
    "externalDeviceId" text,
    "authTokenHash" text NOT NULL,
    "lastSeenAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "userId" text
);


ALTER TABLE public."TrackedDevice" OWNER TO postgres;

--
-- TOC entry 222 (class 1259 OID 18506)
-- Name: User; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."User" (
    id text NOT NULL,
    email text NOT NULL,
    "passwordHash" text,
    name text,
    role public."UserRole" DEFAULT 'USER'::public."UserRole" NOT NULL,
    "companyId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "createdByUserId" text,
    "googleSub" text
);


ALTER TABLE public."User" OWNER TO postgres;

--
-- TOC entry 219 (class 1259 OID 18389)
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO postgres;

--
-- TOC entry 5159 (class 2606 OID 24542)
-- Name: AgentScreenshot AgentScreenshot_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AgentScreenshot"
    ADD CONSTRAINT "AgentScreenshot_pkey" PRIMARY KEY (id);


--
-- TOC entry 5096 (class 2606 OID 18741)
-- Name: BankAccount BankAccount_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BankAccount"
    ADD CONSTRAINT "BankAccount_pkey" PRIMARY KEY (id);


--
-- TOC entry 5081 (class 2606 OID 18581)
-- Name: BillableItem BillableItem_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BillableItem"
    ADD CONSTRAINT "BillableItem_pkey" PRIMARY KEY (id);


--
-- TOC entry 5104 (class 2606 OID 18827)
-- Name: ClientActivityLog ClientActivityLog_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ClientActivityLog"
    ADD CONSTRAINT "ClientActivityLog_pkey" PRIMARY KEY (id);


--
-- TOC entry 5078 (class 2606 OID 18558)
-- Name: ClientBillingPlan ClientBillingPlan_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ClientBillingPlan"
    ADD CONSTRAINT "ClientBillingPlan_pkey" PRIMARY KEY (id);


--
-- TOC entry 5075 (class 2606 OID 18540)
-- Name: Client Client_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Client"
    ADD CONSTRAINT "Client_pkey" PRIMARY KEY (id);


--
-- TOC entry 5067 (class 2606 OID 18495)
-- Name: Company Company_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Company"
    ADD CONSTRAINT "Company_pkey" PRIMARY KEY (id);


--
-- TOC entry 5099 (class 2606 OID 18806)
-- Name: Contact Contact_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Contact"
    ADD CONSTRAINT "Contact_pkey" PRIMARY KEY (id);


--
-- TOC entry 5139 (class 2606 OID 22968)
-- Name: CrmContact CrmContact_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CrmContact"
    ADD CONSTRAINT "CrmContact_pkey" PRIMARY KEY (id);


--
-- TOC entry 5135 (class 2606 OID 20229)
-- Name: EmployeeActivity EmployeeActivity_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmployeeActivity"
    ADD CONSTRAINT "EmployeeActivity_pkey" PRIMARY KEY (id);


--
-- TOC entry 5155 (class 2606 OID 24473)
-- Name: EmsCandidate EmsCandidate_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsCandidate"
    ADD CONSTRAINT "EmsCandidate_pkey" PRIMARY KEY (id);


--
-- TOC entry 5143 (class 2606 OID 24421)
-- Name: EmsEmployeeProfile EmsEmployeeProfile_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsEmployeeProfile"
    ADD CONSTRAINT "EmsEmployeeProfile_pkey" PRIMARY KEY (id);


--
-- TOC entry 5151 (class 2606 OID 24455)
-- Name: EmsJobRequisition EmsJobRequisition_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsJobRequisition"
    ADD CONSTRAINT "EmsJobRequisition_pkey" PRIMARY KEY (id);


--
-- TOC entry 5147 (class 2606 OID 24438)
-- Name: EmsShiftAssignment EmsShiftAssignment_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsShiftAssignment"
    ADD CONSTRAINT "EmsShiftAssignment_pkey" PRIMARY KEY (id);


--
-- TOC entry 5121 (class 2606 OID 18981)
-- Name: GroupMessage GroupMessage_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."GroupMessage"
    ADD CONSTRAINT "GroupMessage_pkey" PRIMARY KEY (id);


--
-- TOC entry 5087 (class 2606 OID 18620)
-- Name: InvoiceItem InvoiceItem_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."InvoiceItem"
    ADD CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY (id);


--
-- TOC entry 5085 (class 2606 OID 18604)
-- Name: Invoice Invoice_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_pkey" PRIMARY KEY (id);


--
-- TOC entry 5126 (class 2606 OID 20203)
-- Name: PairingCode PairingCode_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PairingCode"
    ADD CONSTRAINT "PairingCode_pkey" PRIMARY KEY (id);


--
-- TOC entry 5090 (class 2606 OID 18635)
-- Name: Payment Payment_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_pkey" PRIMARY KEY (id);


--
-- TOC entry 5069 (class 2606 OID 18505)
-- Name: Plan Plan_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Plan"
    ADD CONSTRAINT "Plan_pkey" PRIMARY KEY (id);


--
-- TOC entry 5093 (class 2606 OID 18718)
-- Name: Product Product_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Product"
    ADD CONSTRAINT "Product_pkey" PRIMARY KEY (id);


--
-- TOC entry 5109 (class 2606 OID 18879)
-- Name: Quote Quote_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Quote"
    ADD CONSTRAINT "Quote_pkey" PRIMARY KEY (id);


--
-- TOC entry 5115 (class 2606 OID 18935)
-- Name: TeamMember TeamMember_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TeamMember"
    ADD CONSTRAINT "TeamMember_pkey" PRIMARY KEY (id);


--
-- TOC entry 5113 (class 2606 OID 18923)
-- Name: Team Team_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Team"
    ADD CONSTRAINT "Team_pkey" PRIMARY KEY (id);


--
-- TOC entry 5131 (class 2606 OID 20216)
-- Name: TrackedDevice TrackedDevice_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TrackedDevice"
    ADD CONSTRAINT "TrackedDevice_pkey" PRIMARY KEY (id);


--
-- TOC entry 5073 (class 2606 OID 18521)
-- Name: User User_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);


--
-- TOC entry 5065 (class 2606 OID 18402)
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- TOC entry 5156 (class 1259 OID 24543)
-- Name: AgentScreenshot_companyId_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "AgentScreenshot_companyId_createdAt_idx" ON public."AgentScreenshot" USING btree ("companyId", "createdAt");


--
-- TOC entry 5157 (class 1259 OID 24544)
-- Name: AgentScreenshot_deviceId_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "AgentScreenshot_deviceId_createdAt_idx" ON public."AgentScreenshot" USING btree ("deviceId", "createdAt");


--
-- TOC entry 5094 (class 1259 OID 18742)
-- Name: BankAccount_companyId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "BankAccount_companyId_idx" ON public."BankAccount" USING btree ("companyId");


--
-- TOC entry 5079 (class 1259 OID 18638)
-- Name: BillableItem_companyId_clientId_status_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "BillableItem_companyId_clientId_status_date_idx" ON public."BillableItem" USING btree ("companyId", "clientId", status, date);


--
-- TOC entry 5100 (class 1259 OID 18828)
-- Name: ClientActivityLog_clientId_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ClientActivityLog_clientId_createdAt_idx" ON public."ClientActivityLog" USING btree ("clientId", "createdAt");


--
-- TOC entry 5101 (class 1259 OID 18909)
-- Name: ClientActivityLog_companyId_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ClientActivityLog_companyId_createdAt_idx" ON public."ClientActivityLog" USING btree ("companyId", "createdAt");


--
-- TOC entry 5102 (class 1259 OID 18882)
-- Name: ClientActivityLog_invoiceId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ClientActivityLog_invoiceId_idx" ON public."ClientActivityLog" USING btree ("invoiceId");


--
-- TOC entry 5105 (class 1259 OID 18883)
-- Name: ClientActivityLog_quoteId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ClientActivityLog_quoteId_idx" ON public."ClientActivityLog" USING btree ("quoteId");


--
-- TOC entry 5076 (class 1259 OID 18637)
-- Name: ClientBillingPlan_companyId_clientId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "ClientBillingPlan_companyId_clientId_idx" ON public."ClientBillingPlan" USING btree ("companyId", "clientId");


--
-- TOC entry 5097 (class 1259 OID 18807)
-- Name: Contact_clientId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "Contact_clientId_idx" ON public."Contact" USING btree ("clientId");


--
-- TOC entry 5136 (class 1259 OID 22970)
-- Name: CrmContact_companyId_email_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CrmContact_companyId_email_idx" ON public."CrmContact" USING btree ("companyId", email);


--
-- TOC entry 5137 (class 1259 OID 22969)
-- Name: CrmContact_companyId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "CrmContact_companyId_idx" ON public."CrmContact" USING btree ("companyId");


--
-- TOC entry 5132 (class 1259 OID 20234)
-- Name: EmployeeActivity_companyId_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EmployeeActivity_companyId_createdAt_idx" ON public."EmployeeActivity" USING btree ("companyId", "createdAt");


--
-- TOC entry 5133 (class 1259 OID 20235)
-- Name: EmployeeActivity_deviceId_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EmployeeActivity_deviceId_createdAt_idx" ON public."EmployeeActivity" USING btree ("deviceId", "createdAt");


--
-- TOC entry 5152 (class 1259 OID 24480)
-- Name: EmsCandidate_companyId_requisitionId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EmsCandidate_companyId_requisitionId_idx" ON public."EmsCandidate" USING btree ("companyId", "requisitionId");


--
-- TOC entry 5153 (class 1259 OID 24481)
-- Name: EmsCandidate_companyId_stage_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EmsCandidate_companyId_stage_idx" ON public."EmsCandidate" USING btree ("companyId", stage);


--
-- TOC entry 5140 (class 1259 OID 24475)
-- Name: EmsEmployeeProfile_companyId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EmsEmployeeProfile_companyId_idx" ON public."EmsEmployeeProfile" USING btree ("companyId");


--
-- TOC entry 5141 (class 1259 OID 24476)
-- Name: EmsEmployeeProfile_managerUserId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EmsEmployeeProfile_managerUserId_idx" ON public."EmsEmployeeProfile" USING btree ("managerUserId");


--
-- TOC entry 5144 (class 1259 OID 24474)
-- Name: EmsEmployeeProfile_userId_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "EmsEmployeeProfile_userId_key" ON public."EmsEmployeeProfile" USING btree ("userId");


--
-- TOC entry 5149 (class 1259 OID 24479)
-- Name: EmsJobRequisition_companyId_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EmsJobRequisition_companyId_status_idx" ON public."EmsJobRequisition" USING btree ("companyId", status);


--
-- TOC entry 5145 (class 1259 OID 24477)
-- Name: EmsShiftAssignment_companyId_startsAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EmsShiftAssignment_companyId_startsAt_idx" ON public."EmsShiftAssignment" USING btree ("companyId", "startsAt");


--
-- TOC entry 5148 (class 1259 OID 24478)
-- Name: EmsShiftAssignment_userId_startsAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EmsShiftAssignment_userId_startsAt_idx" ON public."EmsShiftAssignment" USING btree ("userId", "startsAt");


--
-- TOC entry 5119 (class 1259 OID 18982)
-- Name: GroupMessage_companyId_createdAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "GroupMessage_companyId_createdAt_idx" ON public."GroupMessage" USING btree ("companyId", "createdAt");


--
-- TOC entry 5122 (class 1259 OID 18983)
-- Name: GroupMessage_userId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "GroupMessage_userId_idx" ON public."GroupMessage" USING btree ("userId");


--
-- TOC entry 5082 (class 1259 OID 18639)
-- Name: Invoice_companyId_clientId_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "Invoice_companyId_clientId_status_idx" ON public."Invoice" USING btree ("companyId", "clientId", status);


--
-- TOC entry 5083 (class 1259 OID 18640)
-- Name: Invoice_companyId_invoiceNumber_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "Invoice_companyId_invoiceNumber_key" ON public."Invoice" USING btree ("companyId", "invoiceNumber");


--
-- TOC entry 5123 (class 1259 OID 20230)
-- Name: PairingCode_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "PairingCode_code_key" ON public."PairingCode" USING btree (code);


--
-- TOC entry 5124 (class 1259 OID 20231)
-- Name: PairingCode_companyId_expiresAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "PairingCode_companyId_expiresAt_idx" ON public."PairingCode" USING btree ("companyId", "expiresAt");


--
-- TOC entry 5088 (class 1259 OID 18641)
-- Name: Payment_invoiceId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "Payment_invoiceId_idx" ON public."Payment" USING btree ("invoiceId");


--
-- TOC entry 5091 (class 1259 OID 18719)
-- Name: Product_companyId_isActive_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "Product_companyId_isActive_idx" ON public."Product" USING btree ("companyId", "isActive");


--
-- TOC entry 5106 (class 1259 OID 18880)
-- Name: Quote_companyId_clientId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "Quote_companyId_clientId_idx" ON public."Quote" USING btree ("companyId", "clientId");


--
-- TOC entry 5107 (class 1259 OID 18881)
-- Name: Quote_companyId_quoteNumber_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "Quote_companyId_quoteNumber_key" ON public."Quote" USING btree ("companyId", "quoteNumber");


--
-- TOC entry 5116 (class 1259 OID 18939)
-- Name: TeamMember_teamId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "TeamMember_teamId_idx" ON public."TeamMember" USING btree ("teamId");


--
-- TOC entry 5117 (class 1259 OID 18938)
-- Name: TeamMember_teamId_userId_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "TeamMember_teamId_userId_key" ON public."TeamMember" USING btree ("teamId", "userId");


--
-- TOC entry 5118 (class 1259 OID 18940)
-- Name: TeamMember_userId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "TeamMember_userId_idx" ON public."TeamMember" USING btree ("userId");


--
-- TOC entry 5110 (class 1259 OID 18937)
-- Name: Team_companyId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "Team_companyId_idx" ON public."Team" USING btree ("companyId");


--
-- TOC entry 5111 (class 1259 OID 18936)
-- Name: Team_companyId_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "Team_companyId_name_key" ON public."Team" USING btree ("companyId", name);


--
-- TOC entry 5127 (class 1259 OID 20232)
-- Name: TrackedDevice_companyId_lastSeenAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "TrackedDevice_companyId_lastSeenAt_idx" ON public."TrackedDevice" USING btree ("companyId", "lastSeenAt");


--
-- TOC entry 5128 (class 1259 OID 24523)
-- Name: TrackedDevice_companyId_userId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "TrackedDevice_companyId_userId_idx" ON public."TrackedDevice" USING btree ("companyId", "userId");


--
-- TOC entry 5129 (class 1259 OID 20233)
-- Name: TrackedDevice_externalDeviceId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "TrackedDevice_externalDeviceId_idx" ON public."TrackedDevice" USING btree ("externalDeviceId");


--
-- TOC entry 5070 (class 1259 OID 18636)
-- Name: User_email_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "User_email_key" ON public."User" USING btree (email);


--
-- TOC entry 5071 (class 1259 OID 24522)
-- Name: User_googleSub_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX "User_googleSub_key" ON public."User" USING btree ("googleSub") WHERE ("googleSub" IS NOT NULL);


--
-- TOC entry 5208 (class 2606 OID 24545)
-- Name: AgentScreenshot AgentScreenshot_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AgentScreenshot"
    ADD CONSTRAINT "AgentScreenshot_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5209 (class 2606 OID 24550)
-- Name: AgentScreenshot AgentScreenshot_deviceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AgentScreenshot"
    ADD CONSTRAINT "AgentScreenshot_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES public."TrackedDevice"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5176 (class 2606 OID 18743)
-- Name: BankAccount BankAccount_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BankAccount"
    ADD CONSTRAINT "BankAccount_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5167 (class 2606 OID 18672)
-- Name: BillableItem BillableItem_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BillableItem"
    ADD CONSTRAINT "BillableItem_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5168 (class 2606 OID 18667)
-- Name: BillableItem BillableItem_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BillableItem"
    ADD CONSTRAINT "BillableItem_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5169 (class 2606 OID 18677)
-- Name: BillableItem BillableItem_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."BillableItem"
    ADD CONSTRAINT "BillableItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5178 (class 2606 OID 18830)
-- Name: ClientActivityLog ClientActivityLog_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ClientActivityLog"
    ADD CONSTRAINT "ClientActivityLog_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5179 (class 2606 OID 18835)
-- Name: ClientActivityLog ClientActivityLog_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ClientActivityLog"
    ADD CONSTRAINT "ClientActivityLog_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5180 (class 2606 OID 18889)
-- Name: ClientActivityLog ClientActivityLog_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ClientActivityLog"
    ADD CONSTRAINT "ClientActivityLog_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5181 (class 2606 OID 18894)
-- Name: ClientActivityLog ClientActivityLog_quoteId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ClientActivityLog"
    ADD CONSTRAINT "ClientActivityLog_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES public."Quote"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5182 (class 2606 OID 18840)
-- Name: ClientActivityLog ClientActivityLog_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ClientActivityLog"
    ADD CONSTRAINT "ClientActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5165 (class 2606 OID 18662)
-- Name: ClientBillingPlan ClientBillingPlan_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ClientBillingPlan"
    ADD CONSTRAINT "ClientBillingPlan_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5166 (class 2606 OID 18657)
-- Name: ClientBillingPlan ClientBillingPlan_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ClientBillingPlan"
    ADD CONSTRAINT "ClientBillingPlan_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5163 (class 2606 OID 18652)
-- Name: Client Client_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Client"
    ADD CONSTRAINT "Client_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5164 (class 2606 OID 18884)
-- Name: Client Client_internalNotesUpdatedByUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Client"
    ADD CONSTRAINT "Client_internalNotesUpdatedByUserId_fkey" FOREIGN KEY ("internalNotesUpdatedByUserId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5160 (class 2606 OID 18642)
-- Name: Company Company_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Company"
    ADD CONSTRAINT "Company_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."Plan"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5177 (class 2606 OID 18808)
-- Name: Contact Contact_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Contact"
    ADD CONSTRAINT "Contact_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5198 (class 2606 OID 22976)
-- Name: CrmContact CrmContact_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CrmContact"
    ADD CONSTRAINT "CrmContact_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5199 (class 2606 OID 22971)
-- Name: CrmContact CrmContact_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."CrmContact"
    ADD CONSTRAINT "CrmContact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5196 (class 2606 OID 20256)
-- Name: EmployeeActivity EmployeeActivity_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmployeeActivity"
    ADD CONSTRAINT "EmployeeActivity_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5197 (class 2606 OID 20261)
-- Name: EmployeeActivity EmployeeActivity_deviceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmployeeActivity"
    ADD CONSTRAINT "EmployeeActivity_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES public."TrackedDevice"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5206 (class 2606 OID 24512)
-- Name: EmsCandidate EmsCandidate_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsCandidate"
    ADD CONSTRAINT "EmsCandidate_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5207 (class 2606 OID 24517)
-- Name: EmsCandidate EmsCandidate_requisitionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsCandidate"
    ADD CONSTRAINT "EmsCandidate_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES public."EmsJobRequisition"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5200 (class 2606 OID 24482)
-- Name: EmsEmployeeProfile EmsEmployeeProfile_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsEmployeeProfile"
    ADD CONSTRAINT "EmsEmployeeProfile_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5201 (class 2606 OID 24492)
-- Name: EmsEmployeeProfile EmsEmployeeProfile_managerUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsEmployeeProfile"
    ADD CONSTRAINT "EmsEmployeeProfile_managerUserId_fkey" FOREIGN KEY ("managerUserId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5202 (class 2606 OID 24487)
-- Name: EmsEmployeeProfile EmsEmployeeProfile_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsEmployeeProfile"
    ADD CONSTRAINT "EmsEmployeeProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5205 (class 2606 OID 24507)
-- Name: EmsJobRequisition EmsJobRequisition_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsJobRequisition"
    ADD CONSTRAINT "EmsJobRequisition_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5203 (class 2606 OID 24497)
-- Name: EmsShiftAssignment EmsShiftAssignment_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsShiftAssignment"
    ADD CONSTRAINT "EmsShiftAssignment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5204 (class 2606 OID 24502)
-- Name: EmsShiftAssignment EmsShiftAssignment_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EmsShiftAssignment"
    ADD CONSTRAINT "EmsShiftAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5189 (class 2606 OID 18984)
-- Name: GroupMessage GroupMessage_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."GroupMessage"
    ADD CONSTRAINT "GroupMessage_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5190 (class 2606 OID 18989)
-- Name: GroupMessage GroupMessage_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."GroupMessage"
    ADD CONSTRAINT "GroupMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5173 (class 2606 OID 18692)
-- Name: InvoiceItem InvoiceItem_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."InvoiceItem"
    ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5170 (class 2606 OID 18753)
-- Name: Invoice Invoice_bankAccountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES public."BankAccount"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5171 (class 2606 OID 18748)
-- Name: Invoice Invoice_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5172 (class 2606 OID 18682)
-- Name: Invoice Invoice_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5191 (class 2606 OID 20236)
-- Name: PairingCode PairingCode_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PairingCode"
    ADD CONSTRAINT "PairingCode_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5192 (class 2606 OID 20241)
-- Name: PairingCode PairingCode_createdByUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PairingCode"
    ADD CONSTRAINT "PairingCode_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5193 (class 2606 OID 20246)
-- Name: PairingCode PairingCode_usedByDeviceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PairingCode"
    ADD CONSTRAINT "PairingCode_usedByDeviceId_fkey" FOREIGN KEY ("usedByDeviceId") REFERENCES public."TrackedDevice"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5174 (class 2606 OID 18697)
-- Name: Payment Payment_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5175 (class 2606 OID 18720)
-- Name: Product Product_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Product"
    ADD CONSTRAINT "Product_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5183 (class 2606 OID 18904)
-- Name: Quote Quote_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Quote"
    ADD CONSTRAINT "Quote_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5184 (class 2606 OID 18899)
-- Name: Quote Quote_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Quote"
    ADD CONSTRAINT "Quote_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5187 (class 2606 OID 18951)
-- Name: TeamMember TeamMember_teamId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TeamMember"
    ADD CONSTRAINT "TeamMember_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES public."Team"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5188 (class 2606 OID 18956)
-- Name: TeamMember TeamMember_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TeamMember"
    ADD CONSTRAINT "TeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5185 (class 2606 OID 18941)
-- Name: Team Team_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Team"
    ADD CONSTRAINT "Team_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5186 (class 2606 OID 18946)
-- Name: Team Team_createdByUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Team"
    ADD CONSTRAINT "Team_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5194 (class 2606 OID 20251)
-- Name: TrackedDevice TrackedDevice_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TrackedDevice"
    ADD CONSTRAINT "TrackedDevice_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- TOC entry 5195 (class 2606 OID 24524)
-- Name: TrackedDevice TrackedDevice_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TrackedDevice"
    ADD CONSTRAINT "TrackedDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 5161 (class 2606 OID 18647)
-- Name: User User_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 5162 (class 2606 OID 18964)
-- Name: User User_createdByUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


-- Completed on 2026-05-05 00:46:36

--
-- PostgreSQL database dump complete
--

\unrestrict C3tzrneBHLh1cd6dRjzoe0weMWKGfvFx3aGFjhPCaUID3jxQoG9LIwQmNXrpwaP

