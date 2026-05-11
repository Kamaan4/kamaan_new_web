--
-- PostgreSQL database dump
--

\restrict 8Zj1IN35mugYcn7xBU7oNtA5ciieWTLQKb0dflauDLht1HrNjroU6WICt4BpK2W

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.6

-- Started on 2026-02-20 23:07:11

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
-- TOC entry 872 (class 1247 OID 67788)
-- Name: BillableCategory; Type: TYPE; Schema: public; Owner: user
--

CREATE TYPE public."BillableCategory" AS ENUM (
    'RETAINER',
    'EXTRA_WORK',
    'EXPENSE'
);


ALTER TYPE public."BillableCategory" OWNER TO "user";

--
-- TOC entry 875 (class 1247 OID 67796)
-- Name: BillableStatus; Type: TYPE; Schema: public; Owner: user
--

CREATE TYPE public."BillableStatus" AS ENUM (
    'UNBILLED',
    'ADDED_TO_INVOICE',
    'BILLED'
);


ALTER TYPE public."BillableStatus" OWNER TO "user";

--
-- TOC entry 869 (class 1247 OID 67778)
-- Name: BillingFrequency; Type: TYPE; Schema: public; Owner: user
--

CREATE TYPE public."BillingFrequency" AS ENUM (
    'ONE_TIME',
    'MONTHLY',
    'WEEKLY',
    'YEARLY'
);


ALTER TYPE public."BillingFrequency" OWNER TO "user";

--
-- TOC entry 866 (class 1247 OID 67768)
-- Name: BillingPlanType; Type: TYPE; Schema: public; Owner: user
--

CREATE TYPE public."BillingPlanType" AS ENUM (
    'RETAINER',
    'PROJECT',
    'HOURLY',
    'PASS_THROUGH'
);


ALTER TYPE public."BillingPlanType" OWNER TO "user";

--
-- TOC entry 878 (class 1247 OID 67804)
-- Name: InvoiceStatus; Type: TYPE; Schema: public; Owner: user
--

CREATE TYPE public."InvoiceStatus" AS ENUM (
    'DRAFT',
    'SENT',
    'PAID',
    'OVERDUE',
    'CANCELLED'
);


ALTER TYPE public."InvoiceStatus" OWNER TO "user";

--
-- TOC entry 881 (class 1247 OID 67816)
-- Name: PaymentMethod; Type: TYPE; Schema: public; Owner: user
--

CREATE TYPE public."PaymentMethod" AS ENUM (
    'BANK_TRANSFER',
    'CASH',
    'STRIPE',
    'PAYPAL',
    'OTHER'
);


ALTER TYPE public."PaymentMethod" OWNER TO "user";

--
-- TOC entry 863 (class 1247 OID 67760)
-- Name: PaymentTerms; Type: TYPE; Schema: public; Owner: user
--

CREATE TYPE public."PaymentTerms" AS ENUM (
    'NET_7',
    'NET_15',
    'NET_30'
);


ALTER TYPE public."PaymentTerms" OWNER TO "user";

--
-- TOC entry 860 (class 1247 OID 67752)
-- Name: UserRole; Type: TYPE; Schema: public; Owner: user
--

CREATE TYPE public."UserRole" AS ENUM (
    'OWNER',
    'ADMIN',
    'USER'
);


ALTER TYPE public."UserRole" OWNER TO "user";

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 228 (class 1259 OID 100258)
-- Name: BankAccount; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public."BankAccount" OWNER TO "user";

--
-- TOC entry 223 (class 1259 OID 67873)
-- Name: BillableItem; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public."BillableItem" OWNER TO "user";

--
-- TOC entry 221 (class 1259 OID 67853)
-- Name: Client; Type: TABLE; Schema: public; Owner: user
--

CREATE TABLE public."Client" (
    id text NOT NULL,
    "companyId" text NOT NULL,
    name text NOT NULL,
    phone text,
    email text,
    designation text,
    "companyName" text,
    "billingEmail" text,
    currency text,
    "paymentTerms" public."PaymentTerms" DEFAULT 'NET_30'::public."PaymentTerms" NOT NULL,
    "chargeTax" boolean DEFAULT true NOT NULL,
    notes text,
    "outstandingBalanceCents" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    location text,
    tags text
);


ALTER TABLE public."Client" OWNER TO "user";

--
-- TOC entry 222 (class 1259 OID 67864)
-- Name: ClientBillingPlan; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public."ClientBillingPlan" OWNER TO "user";

--
-- TOC entry 218 (class 1259 OID 67827)
-- Name: Company; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public."Company" OWNER TO "user";

--
-- TOC entry 224 (class 1259 OID 67884)
-- Name: Invoice; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public."Invoice" OWNER TO "user";

--
-- TOC entry 225 (class 1259 OID 67894)
-- Name: InvoiceItem; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public."InvoiceItem" OWNER TO "user";

--
-- TOC entry 226 (class 1259 OID 67903)
-- Name: Payment; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public."Payment" OWNER TO "user";

--
-- TOC entry 219 (class 1259 OID 67837)
-- Name: Plan; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public."Plan" OWNER TO "user";

--
-- TOC entry 227 (class 1259 OID 68434)
-- Name: Product; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public."Product" OWNER TO "user";

--
-- TOC entry 220 (class 1259 OID 67844)
-- Name: User; Type: TABLE; Schema: public; Owner: user
--

CREATE TABLE public."User" (
    id text NOT NULL,
    email text NOT NULL,
    "passwordHash" text NOT NULL,
    name text,
    role public."UserRole" DEFAULT 'USER'::public."UserRole" NOT NULL,
    "companyId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."User" OWNER TO "user";

--
-- TOC entry 217 (class 1259 OID 67742)
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: user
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


ALTER TABLE public._prisma_migrations OWNER TO "user";

--
-- TOC entry 4869 (class 2606 OID 100266)
-- Name: BankAccount BankAccount_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."BankAccount"
    ADD CONSTRAINT "BankAccount_pkey" PRIMARY KEY (id);


--
-- TOC entry 4854 (class 2606 OID 67883)
-- Name: BillableItem BillableItem_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."BillableItem"
    ADD CONSTRAINT "BillableItem_pkey" PRIMARY KEY (id);


--
-- TOC entry 4851 (class 2606 OID 67872)
-- Name: ClientBillingPlan ClientBillingPlan_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."ClientBillingPlan"
    ADD CONSTRAINT "ClientBillingPlan_pkey" PRIMARY KEY (id);


--
-- TOC entry 4848 (class 2606 OID 67863)
-- Name: Client Client_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Client"
    ADD CONSTRAINT "Client_pkey" PRIMARY KEY (id);


--
-- TOC entry 4841 (class 2606 OID 67836)
-- Name: Company Company_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Company"
    ADD CONSTRAINT "Company_pkey" PRIMARY KEY (id);


--
-- TOC entry 4860 (class 2606 OID 67902)
-- Name: InvoiceItem InvoiceItem_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."InvoiceItem"
    ADD CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY (id);


--
-- TOC entry 4858 (class 2606 OID 67893)
-- Name: Invoice Invoice_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_pkey" PRIMARY KEY (id);


--
-- TOC entry 4863 (class 2606 OID 67911)
-- Name: Payment Payment_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_pkey" PRIMARY KEY (id);


--
-- TOC entry 4843 (class 2606 OID 67843)
-- Name: Plan Plan_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Plan"
    ADD CONSTRAINT "Plan_pkey" PRIMARY KEY (id);


--
-- TOC entry 4866 (class 2606 OID 68442)
-- Name: Product Product_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Product"
    ADD CONSTRAINT "Product_pkey" PRIMARY KEY (id);


--
-- TOC entry 4846 (class 2606 OID 67852)
-- Name: User User_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);


--
-- TOC entry 4839 (class 2606 OID 67750)
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- TOC entry 4867 (class 1259 OID 100267)
-- Name: BankAccount_companyId_idx; Type: INDEX; Schema: public; Owner: user
--

CREATE INDEX "BankAccount_companyId_idx" ON public."BankAccount" USING btree ("companyId");


--
-- TOC entry 4852 (class 1259 OID 67914)
-- Name: BillableItem_companyId_clientId_status_date_idx; Type: INDEX; Schema: public; Owner: user
--

CREATE INDEX "BillableItem_companyId_clientId_status_date_idx" ON public."BillableItem" USING btree ("companyId", "clientId", status, date);


--
-- TOC entry 4849 (class 1259 OID 67913)
-- Name: ClientBillingPlan_companyId_clientId_idx; Type: INDEX; Schema: public; Owner: user
--

CREATE INDEX "ClientBillingPlan_companyId_clientId_idx" ON public."ClientBillingPlan" USING btree ("companyId", "clientId");


--
-- TOC entry 4855 (class 1259 OID 67915)
-- Name: Invoice_companyId_clientId_status_idx; Type: INDEX; Schema: public; Owner: user
--

CREATE INDEX "Invoice_companyId_clientId_status_idx" ON public."Invoice" USING btree ("companyId", "clientId", status);


--
-- TOC entry 4856 (class 1259 OID 67916)
-- Name: Invoice_companyId_invoiceNumber_key; Type: INDEX; Schema: public; Owner: user
--

CREATE UNIQUE INDEX "Invoice_companyId_invoiceNumber_key" ON public."Invoice" USING btree ("companyId", "invoiceNumber");


--
-- TOC entry 4861 (class 1259 OID 67917)
-- Name: Payment_invoiceId_idx; Type: INDEX; Schema: public; Owner: user
--

CREATE INDEX "Payment_invoiceId_idx" ON public."Payment" USING btree ("invoiceId");


--
-- TOC entry 4864 (class 1259 OID 68443)
-- Name: Product_companyId_isActive_idx; Type: INDEX; Schema: public; Owner: user
--

CREATE INDEX "Product_companyId_isActive_idx" ON public."Product" USING btree ("companyId", "isActive");


--
-- TOC entry 4844 (class 1259 OID 67912)
-- Name: User_email_key; Type: INDEX; Schema: public; Owner: user
--

CREATE UNIQUE INDEX "User_email_key" ON public."User" USING btree (email);


--
-- TOC entry 4884 (class 2606 OID 100268)
-- Name: BankAccount BankAccount_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."BankAccount"
    ADD CONSTRAINT "BankAccount_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4875 (class 2606 OID 67948)
-- Name: BillableItem BillableItem_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."BillableItem"
    ADD CONSTRAINT "BillableItem_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4876 (class 2606 OID 67943)
-- Name: BillableItem BillableItem_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."BillableItem"
    ADD CONSTRAINT "BillableItem_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4877 (class 2606 OID 67953)
-- Name: BillableItem BillableItem_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."BillableItem"
    ADD CONSTRAINT "BillableItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 4873 (class 2606 OID 67938)
-- Name: ClientBillingPlan ClientBillingPlan_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."ClientBillingPlan"
    ADD CONSTRAINT "ClientBillingPlan_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4874 (class 2606 OID 67933)
-- Name: ClientBillingPlan ClientBillingPlan_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."ClientBillingPlan"
    ADD CONSTRAINT "ClientBillingPlan_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4872 (class 2606 OID 67928)
-- Name: Client Client_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Client"
    ADD CONSTRAINT "Client_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4870 (class 2606 OID 67918)
-- Name: Company Company_planId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Company"
    ADD CONSTRAINT "Company_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."Plan"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4881 (class 2606 OID 67968)
-- Name: InvoiceItem InvoiceItem_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."InvoiceItem"
    ADD CONSTRAINT "InvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4878 (class 2606 OID 100278)
-- Name: Invoice Invoice_bankAccountId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES public."BankAccount"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 4879 (class 2606 OID 100273)
-- Name: Invoice Invoice_clientId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES public."Client"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- TOC entry 4880 (class 2606 OID 67958)
-- Name: Invoice Invoice_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Invoice"
    ADD CONSTRAINT "Invoice_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4882 (class 2606 OID 67973)
-- Name: Payment Payment_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Payment"
    ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public."Invoice"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4883 (class 2606 OID 68444)
-- Name: Product Product_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."Product"
    ADD CONSTRAINT "Product_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- TOC entry 4871 (class 2606 OID 67923)
-- Name: User User_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: user
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public."Company"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


-- Completed on 2026-02-20 23:07:11

--
-- PostgreSQL database dump complete
--

\unrestrict 8Zj1IN35mugYcn7xBU7oNtA5ciieWTLQKb0dflauDLht1HrNjroU6WICt4BpK2W

