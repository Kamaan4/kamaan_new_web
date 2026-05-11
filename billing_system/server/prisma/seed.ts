/**
 * Dummy data for local demos. Idempotent: skips if invoices with tag __seed__ exist.
 *
 * Run: cd server && npx ts-node --transpile-only prisma/seed.ts
 * Or:  npm run db:seed
 */
import bcrypt from "bcryptjs";
import prisma from "../src/prisma";

const SEED_TAG = "__seed__";

async function main() {
  await prisma.plan.upsert({
    where: { id: "FREE" },
    update: {},
    create: {
      id: "FREE",
      name: "Free",
      monthlyPriceCents: 0,
      maxInvoicesPerMonth: 500,
    },
  });

  let company = await prisma.company.findFirst({ orderBy: { createdAt: "asc" } });
  let owner =
    company != null
      ? await prisma.user.findFirst({ where: { companyId: company.id, role: "OWNER" } })
      : null;

  if (!company) {
    company = await prisma.company.create({
      data: {
        name: "Demo Studio LLC",
        currency: "USD",
        timezone: "America/New_York",
        email: "hello@demostudio.test",
        planId: "FREE",
      },
    });
    const passwordHash = await bcrypt.hash("demo123", 10);
    owner = await prisma.user.create({
      data: {
        email: "demo@example.com",
        passwordHash,
        name: "Washim",
        role: "OWNER",
        companyId: company.id,
      },
    });
    console.log("Created demo company + user: demo@example.com / demo123");
  } else if (!owner) {
    owner = await prisma.user.findFirst({ where: { companyId: company.id } });
  }

  if (!owner) {
    throw new Error("No user found for company; cannot attach seed activity.");
  }

  const companyId = company.id;
  const userId = owner.id;
  const userEmail = owner.email ?? "seed@local";

  const alreadySeeded = await prisma.invoice.findFirst({
    where: { companyId, tags: { contains: SEED_TAG } },
  });
  if (alreadySeeded) {
    console.log("Dummy data already inserted (found __seed__ invoice). Delete those rows or DB to re-seed.");
    return;
  }

  const bank = await prisma.bankAccount.create({
    data: {
      companyId,
      name: "Business Checking",
      bankName: "Chase",
      accountNumber: "****4521",
      isDefault: true,
    },
  });

  type CDef = {
    displayName: string;
    status: "PROSPECT" | "ACTIVE" | "INACTIVE";
    contact: { first: string; last: string; email: string; primary: boolean; billing: boolean };
  };

  const clientDefs: CDef[] = [
    {
      displayName: "Mikel Design",
      status: "ACTIVE",
      contact: { first: "Mikel", last: "Ross", email: "mikel.ross@seed.demo", primary: true, billing: true },
    },
    {
      displayName: "David & Co",
      status: "ACTIVE",
      contact: { first: "David", last: "Chen", email: "david@seed.demo", primary: true, billing: true },
    },
    {
      displayName: "Smith Logistics",
      status: "PROSPECT",
      contact: { first: "Smith", last: "Taylor", email: "smith@seed.demo", primary: true, billing: true },
    },
    {
      displayName: "Jordan Media",
      status: "ACTIVE",
      contact: { first: "Jordan", last: "Lee", email: "jordan@seed.demo", primary: true, billing: true },
    },
    {
      displayName: "Henry Retail",
      status: "ACTIVE",
      contact: { first: "Henry", last: "Walsh", email: "henry@seed.demo", primary: true, billing: true },
    },
  ];

  const clients: Awaited<ReturnType<typeof prisma.client.create>>[] = [];
  for (const d of clientDefs) {
    const c = await prisma.client.create({
      data: {
        companyId,
        displayName: d.displayName,
        status: d.status,
        clientType: "COMPANY",
        billingStreet: "100 Market St",
        billingCity: "San Francisco",
        billingCountry: "USA",
        billingPostalCode: "94105",
        paymentTerms: "NET_30",
        defaultCurrency: "USD",
        tags: `${SEED_TAG},demo`,
        contacts: {
          create: {
            firstName: d.contact.first,
            lastName: d.contact.last,
            email: d.contact.email,
            isPrimaryContact: d.contact.primary,
            isBillingContact: d.contact.billing,
            phone: "+1 415 555 0100",
          },
        },
      },
    });
    clients.push(c);
  }

  const [cMikel, cDavid, , cJordan, cHenry] = clients;

  const y = new Date().getFullYear();
  const yy = String(y % 100).padStart(2, "0");
  const invNum = (n: number) => `KS-${yy}-${String(9000 + n).padStart(4, "0")}`;
  const quoNum = (n: number) => `Q-${yy}-${String(9000 + n).padStart(4, "0")}`;
  const draftInvNum = (n: number) => `D-${yy}-${String(n).padStart(4, "0")}`;

  const baseDate = new Date();
  const daysAgo = (d: number) => {
    const x = new Date(baseDate);
    x.setDate(x.getDate() - d);
    return x;
  };
  const daysFromNow = (d: number) => {
    const x = new Date(baseDate);
    x.setDate(x.getDate() + d);
    return x;
  };

  // --- Quotes ---
  await prisma.quote.createMany({
    data: [
      {
        companyId,
        clientId: cMikel.id,
        quoteNumber: quoNum(1),
        title: "Website redesign",
        status: "SENT",
        totalCents: 1500000,
        currency: "USD",
        issueDate: daysAgo(10),
      },
      {
        companyId,
        clientId: cDavid.id,
        quoteNumber: quoNum(2),
        title: "Annual retainer Q2",
        status: "ACCEPTED",
        totalCents: 2400000,
        currency: "USD",
        issueDate: daysAgo(20),
      },
      {
        companyId,
        clientId: cHenry.id,
        quoteNumber: quoNum(3),
        title: "POS integration",
        status: "DRAFT",
        totalCents: 0,
        currency: "USD",
        issueDate: daysAgo(1),
      },
    ],
  });

  // --- Invoices (items inline via nested create) ---
  async function createInvoice(payload: {
    invoiceNumber: string;
    clientId: string | null;
    status: "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "CANCELLED";
    issueDate: Date;
    dueDate: Date | null;
    subtotalCents: number;
    taxCents: number;
    totalCents: number;
    amountPaidCents: number;
    sentAt?: Date | null;
    tags: string;
    items: Array<{ description: string; qty: number; unit: number; line: number }>;
  }) {
    const taxRate = 0;
    const inv = await prisma.invoice.create({
      data: {
        companyId,
        clientId: payload.clientId,
        bankAccountId: bank.id,
        invoiceNumber: payload.invoiceNumber,
        issueDate: payload.issueDate,
        dueDate: payload.dueDate,
        status: payload.status,
        currency: "USD",
        subtotalCents: payload.subtotalCents,
        taxCents: payload.taxCents,
        totalCents: payload.totalCents,
        amountPaidCents: payload.amountPaidCents,
        sentAt: payload.sentAt ?? (payload.status !== "DRAFT" ? payload.issueDate : null),
        tags: payload.tags,
        items: {
          create: payload.items.map((it, idx) => ({
            sortOrder: idx,
            description: it.description,
            quantity: it.qty,
            unitPriceCents: it.unit,
            taxRate,
            lineTotalCents: it.line,
          })),
        },
      },
    });

    if (payload.amountPaidCents > 0 && payload.status === "PAID") {
      await prisma.payment.create({
        data: {
          invoiceId: inv.id,
          amountCents: payload.amountPaidCents,
          method: "BANK_TRANSFER",
          reference: "SEED-PAY",
        },
      });
    }
    if (payload.amountPaidCents > 0 && payload.status !== "PAID" && payload.amountPaidCents < payload.totalCents) {
      await prisma.payment.create({
        data: {
          invoiceId: inv.id,
          amountCents: payload.amountPaidCents,
          method: "STRIPE",
          reference: "SEED-PARTIAL",
        },
      });
    }

    await prisma.clientActivityLog.create({
      data: {
        companyId,
        clientId: payload.clientId,
        userId,
        userEmail,
        kind: "INVOICE_CREATED",
        summary: `Invoice ${payload.invoiceNumber}`,
        invoiceId: inv.id,
      },
    });

    return inv;
  }

  // Draft
  await createInvoice({
    invoiceNumber: draftInvNum(1),
    clientId: cJordan.id,
    status: "DRAFT",
    issueDate: daysAgo(2),
    dueDate: daysFromNow(28),
    subtotalCents: 320000,
    taxCents: 0,
    totalCents: 320000,
    amountPaidCents: 0,
    tags: `${SEED_TAG},draft,branding`,
    items: [{ description: "Brand guidelines", qty: 1, unit: 320000, line: 320000 }],
  });

  await createInvoice({
    invoiceNumber: draftInvNum(2),
    clientId: cHenry.id,
    status: "DRAFT",
    issueDate: daysAgo(1),
    dueDate: daysFromNow(14),
    subtotalCents: 89000,
    taxCents: 0,
    totalCents: 89000,
    amountPaidCents: 0,
    tags: `${SEED_TAG},draft,todo`,
    items: [{ description: "Consulting hours", qty: 5, unit: 17800, line: 89000 }],
  });

  // Unpaid sent (not yet due)
  await createInvoice({
    invoiceNumber: invNum(1),
    clientId: cMikel.id,
    status: "SENT",
    issueDate: daysAgo(5),
    dueDate: daysFromNow(25),
    subtotalCents: 123400,
    taxCents: 4500,
    totalCents: 127900,
    amountPaidCents: 0,
    sentAt: daysAgo(5),
    tags: `${SEED_TAG},bug,review`,
    items: [
      { description: "UI audit", qty: 1, unit: 80000, line: 80000 },
      { description: "Implementation", qty: 1, unit: 43400, line: 43400 },
    ],
  });

  await createInvoice({
    invoiceNumber: invNum(2),
    clientId: cDavid.id,
    status: "SENT",
    issueDate: daysAgo(3),
    dueDate: daysFromNow(27),
    subtotalCents: 500000,
    taxCents: 0,
    totalCents: 500000,
    amountPaidCents: 0,
    sentAt: daysAgo(3),
    tags: `${SEED_TAG},branding`,
    items: [{ description: "Milestone 1", qty: 1, unit: 500000, line: 500000 }],
  });

  // Partially paid
  await createInvoice({
    invoiceNumber: invNum(3),
    clientId: cJordan.id,
    status: "SENT",
    issueDate: daysAgo(30),
    dueDate: daysFromNow(5),
    subtotalCents: 200000,
    taxCents: 0,
    totalCents: 200000,
    amountPaidCents: 80000,
    sentAt: daysAgo(30),
    tags: `${SEED_TAG},review`,
    items: [{ description: "Campaign work", qty: 1, unit: 200000, line: 200000 }],
  });

  // Overdue
  await createInvoice({
    invoiceNumber: invNum(4),
    clientId: cMikel.id,
    status: "OVERDUE",
    issueDate: daysAgo(60),
    dueDate: daysAgo(10),
    subtotalCents: 450000,
    taxCents: 12000,
    totalCents: 462000,
    amountPaidCents: 0,
    sentAt: daysAgo(60),
    tags: `${SEED_TAG},todo,overdue`,
    items: [{ description: "Retainer balance", qty: 1, unit: 450000, line: 450000 }],
  });

  // Paid
  await createInvoice({
    invoiceNumber: invNum(5),
    clientId: cHenry.id,
    status: "PAID",
    issueDate: daysAgo(45),
    dueDate: daysAgo(15),
    subtotalCents: 99000,
    taxCents: 0,
    totalCents: 99000,
    amountPaidCents: 99000,
    sentAt: daysAgo(45),
    tags: `${SEED_TAG},paid`,
    items: [{ description: "License fee", qty: 1, unit: 99000, line: 99000 }],
  });

  await createInvoice({
    invoiceNumber: invNum(6),
    clientId: cDavid.id,
    status: "PAID",
    issueDate: daysAgo(90),
    dueDate: daysAgo(60),
    subtotalCents: 1200000,
    taxCents: 0,
    totalCents: 1200000,
    amountPaidCents: 1200000,
    sentAt: daysAgo(90),
    tags: `${SEED_TAG},paid,branding`,
    items: [{ description: "Project complete", qty: 1, unit: 1200000, line: 1200000 }],
  });

  // Cancelled
  await createInvoice({
    invoiceNumber: invNum(7),
    clientId: cJordan.id,
    status: "CANCELLED",
    issueDate: daysAgo(100),
    dueDate: daysAgo(70),
    subtotalCents: 50000,
    taxCents: 0,
    totalCents: 50000,
    amountPaidCents: 0,
    sentAt: daysAgo(100),
    tags: `${SEED_TAG},cancelled`,
    items: [{ description: "Voided line", qty: 1, unit: 50000, line: 50000 }],
  });

  // Products
  await prisma.product.createMany({
    data: [
      {
        companyId,
        name: "Hourly consulting",
        description: "Standard rate",
        rateCents: 17500,
        category: "EXTRA_WORK",
        isActive: true,
      },
      {
        companyId,
        name: "Monthly retainer",
        description: "Fixed monthly",
        rateCents: 500000,
        category: "RETAINER",
        isActive: true,
      },
    ],
  });

  console.log("Seed complete: clients, bank account, quotes, invoices, payments, products.");
  console.log(`Company: ${company.name} (${companyId})`);
  if (owner.email === "demo@example.com") {
    console.log("Login: demo@example.com / demo123");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
