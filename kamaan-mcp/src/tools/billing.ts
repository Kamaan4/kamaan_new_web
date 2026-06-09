/** Billing tools: invoices, quotes, products, and the finance dashboard. */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, registerKamaanTool } from "../services/tool.js";

export function registerBillingTools(server: McpServer): void {
  // ── Dashboard ──────────────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_dashboard",
    title: "Finance Dashboard",
    description:
      "Company finance snapshot: client count, invoice stats, revenue, top clients, and per-client project " +
      "margin with RAG status. The 'how is the business doing' read.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "dashboard"),
  });

  // ── Invoices ───────────────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_invoices",
    title: "List Invoices",
    description:
      "List invoices (newest first), each with client, items and bank account. Args: optional status " +
      "('DRAFT'|'SENT'|'PAID'|'OVERDUE'|'ALL').",
    inputSchema: {
      status: z.string().optional().describe("Filter by status, or 'ALL' (default returns all)"),
    },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", "invoices", { params: a.status ? { status: a.status } : {} }),
  });

  registerKamaanTool(server, {
    name: "kamaan_get_invoice",
    title: "Get Invoice",
    description: "Get one invoice with full detail (client, items, totals). Args: id.",
    inputSchema: { id: z.string() },
    risk: "read",
    handler: (a) => apiRequest("GET", `invoices/${a.id}`),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_invoice",
    title: "Create Draft Invoice",
    description:
      "Create a DRAFT invoice (zero totals, due in 30 days) — optionally for a client. The client must be " +
      "ACTIVE. This only creates a draft; it does not send anything. Args: optional clientId.",
    inputSchema: {
      clientId: z.string().optional().describe("Client to bill (must be ACTIVE)"),
    },
    risk: "low",
    handler: (a) => apiRequest("POST", "invoices", { data: a.clientId ? { clientId: a.clientId } : {} }),
  });

  registerKamaanTool(server, {
    name: "kamaan_finalize_invoice",
    title: "Finalize Invoice",
    description:
      "Finalize a draft invoice (assigns a final number and locks it for sending). High-risk: changes the " +
      "invoice's official status. Args: id.",
    inputSchema: { id: z.string() },
    risk: "high",
    previewLabel: "finalize (officially issue) an invoice",
    handler: (a) => apiRequest("POST", `invoices/${a.id}/finalize`),
  });

  registerKamaanTool(server, {
    name: "kamaan_mark_invoice_paid",
    title: "Mark Invoice Paid",
    description:
      "Mark an invoice as paid. High-risk: changes financial records. Args: id.",
    inputSchema: { id: z.string() },
    risk: "high",
    previewLabel: "mark an invoice as paid",
    handler: (a) => apiRequest("POST", `invoices/${a.id}/mark-paid`),
  });

  // ── Quotes ─────────────────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_quotes",
    title: "List Quotes",
    description: "List quotes, optionally filtered by clientId.",
    inputSchema: { clientId: z.string().optional() },
    risk: "read",
    handler: (a) => apiRequest("GET", "quotes", { params: a.clientId ? { clientId: a.clientId } : {} }),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_quote",
    title: "Create Quote",
    description:
      "Create a quote. Args: clientId, title; optional status, totalCents (integer minor units).",
    inputSchema: {
      clientId: z.string(),
      title: z.string().min(1),
      status: z.string().optional(),
      totalCents: z.number().int().nonnegative().optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", "quotes", {
        data: { clientId: a.clientId, title: a.title, status: a.status, totalCents: a.totalCents },
      }),
  });

  // ── Products ───────────────────────────────────────────────────────────
  registerKamaanTool(server, {
    name: "kamaan_list_products",
    title: "List Products / Services",
    description:
      "List products/services in the catalog. Args: optional active (true/false) to filter by active state.",
    inputSchema: { active: z.boolean().optional() },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", "products", { params: a.active === undefined ? {} : { active: String(a.active) } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_product",
    title: "Create Product / Service",
    description:
      "Create a product/service. Args: name, rateCents (integer minor units), category (all required); " +
      "optional description, isActive (default true).",
    inputSchema: {
      name: z.string().min(1),
      rateCents: z.number().int().nonnegative(),
      category: z.string().min(1),
      description: z.string().optional(),
      isActive: z.boolean().optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", "products", {
        data: {
          name: a.name,
          rateCents: a.rateCents,
          category: a.category,
          description: a.description,
          isActive: a.isActive,
        },
      }),
  });
}
