/** Client tools: the companies you do business with. */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, registerKamaanTool } from "../services/tool.js";

export function registerClientTools(server: McpServer): void {
  registerKamaanTool(server, {
    name: "kamaan_list_clients",
    title: "List Clients",
    description:
      "List/search clients with pagination. Args: optional page (1-based), limit, search (name match), " +
      "status ('ACTIVE'|'INACTIVE'|'PROSPECT'|'ALL'), sort, order ('asc'|'desc').",
    inputSchema: {
      page: z.number().int().positive().optional(),
      limit: z.number().int().positive().max(200).optional(),
      search: z.string().optional(),
      status: z.enum(["ACTIVE", "INACTIVE", "PROSPECT", "ALL"]).optional(),
      sort: z.string().optional(),
      order: z.enum(["asc", "desc"]).optional(),
    },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", "clients", {
        params: {
          ...(a.page ? { page: a.page } : {}),
          ...(a.limit ? { limit: a.limit } : {}),
          ...(a.search ? { search: a.search } : {}),
          ...(a.status ? { status: a.status } : {}),
          ...(a.sort ? { sort: a.sort } : {}),
          ...(a.order ? { order: a.order } : {}),
        },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_get_client",
    title: "Get Client",
    description: "Get one client's full detail. Args: id.",
    inputSchema: { id: z.string() },
    risk: "read",
    handler: (a) => apiRequest("GET", `clients/${a.id}`),
  });

  registerKamaanTool(server, {
    name: "kamaan_get_client_overview",
    title: "Get Client Overview",
    description:
      "Get a client's overview (financials, activity, summary metrics) for a relationship snapshot. Args: id.",
    inputSchema: { id: z.string() },
    risk: "read",
    handler: (a) => apiRequest("GET", `clients/${a.id}/overview`),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_client",
    title: "Create Client",
    description:
      "Create a client. Args: displayName (required); optional fields are passed through to the API " +
      "(e.g. billing address fields, contacts array). Keep it simple — displayName alone is valid.",
    inputSchema: {
      displayName: z.string().min(1),
      extra: z
        .record(z.unknown())
        .optional()
        .describe("Optional additional client fields (billing address, contacts, etc.) passed through as-is"),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", "clients", {
        data: { displayName: a.displayName, ...((a.extra as Record<string, unknown>) || {}) },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_set_client_status",
    title: "Set Client Status",
    description:
      "Change a client's status. Args: id, status ('ACTIVE'|'INACTIVE'|'PROSPECT'). " +
      "Affects whether invoices can be raised for them.",
    inputSchema: {
      id: z.string(),
      status: z.enum(["ACTIVE", "INACTIVE", "PROSPECT"]),
    },
    risk: "low",
    handler: (a) => apiRequest("PATCH", `clients/${a.id}/status`, { data: { status: a.status } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_delete_client",
    title: "Delete Client",
    description: "Permanently delete a client. High-risk: irreversible and removes related data. Args: id.",
    inputSchema: { id: z.string() },
    risk: "high",
    previewLabel: "delete a client and its related records",
    handler: (a) => apiRequest("DELETE", `clients/${a.id}`),
  });

  registerKamaanTool(server, {
    name: "kamaan_get_client_report",
    title: "Client Monthly Report",
    description:
      "Get a client's monthly delivery report — projects & progress, tasks completed, deliverables " +
      "shipped, hours logged (total + billable), client messages, and invoicing for the month. Use to " +
      "write a 'here's what we did this month' summary for the client. Args: id (client id); optional " +
      "month as YYYY-MM (defaults to the current month). Marketing numbers are null until the Phase 3 " +
      "ad/analytics connections are live.",
    inputSchema: {
      id: z.string(),
      month: z
        .string()
        .regex(/^\d{4}-\d{2}$/)
        .optional(),
    },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", `clients/${a.id}/report`, a.month ? { params: { month: a.month } } : undefined),
  });
}
