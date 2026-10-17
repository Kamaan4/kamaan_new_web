/**
 * Sales cockpit tools: cold-outreach leads, grouped by the source they came from.
 * Separate from clients and CRM contacts.
 */

import { readFile, writeFile } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, registerKamaanTool } from "../services/tool.js";

const STAGES = ["NEW", "CONTACTED", "INTERESTED", "MEETING", "WON", "NOT_INTERESTED", "DO_NOT_CONTACT"] as const;
const KINDS = ["BUSINESS", "PERSONAL", "UNKNOWN"] as const;
const day = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Use YYYY-MM-DD, or an empty string to clear");

function localDay(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function registerSalesTools(server: McpServer, { localFiles }: { localFiles: boolean }): void {
  registerKamaanTool(server, {
    name: "kamaan_sales_overview",
    title: "Sales Cockpit Overview",
    description:
      "Quick picture of the Sales cockpit: each source with its lead count, totals by stage and by kind, " +
      "follow-ups due today and overdue, and how many leads have a written profile.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "prospects/summary", { params: { today: localDay() } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_sales_search_leads",
    title: "Search Sales Leads",
    description:
      "Find cold-outreach leads, strongest fit first. Args (all optional): q (matches name, business, email, " +
      "phone, what they wanted, area), status, kind, sourceId, minScore, limit (default 25, max 100). " +
      "Returns a short row per lead; use kamaan_sales_get_lead for the full profile.",
    inputSchema: {
      q: z.string().optional(),
      status: z.enum(STAGES).optional(),
      kind: z.enum(KINDS).optional(),
      sourceId: z.string().optional(),
      minScore: z.number().int().min(0).max(100).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", "prospects/search", {
        params: { q: a.q, status: a.status, kind: a.kind, sourceId: a.sourceId, minScore: a.minScore, limit: a.limit },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_sales_get_lead",
    title: "Get Sales Lead",
    description: "One lead in full: profile, notes, suggested opener, follow-up date, source and history. Args: id.",
    inputSchema: { id: z.string() },
    risk: "read",
    handler: (a) => apiRequest("GET", `prospects/${a.id}`),
  });

  registerKamaanTool(server, {
    name: "kamaan_sales_check_known",
    title: "Check Leads Already Known",
    description:
      "Cross-check before adding people: which of these emails or phone numbers are already in the cockpit, " +
      "under any source? Args: emails (list), phones (list). Returns the matching leads with their source and stage.",
    inputSchema: {
      emails: z.array(z.string()).max(5000).optional(),
      phones: z.array(z.string()).max(5000).optional(),
    },
    risk: "read",
    handler: (a) => apiRequest("POST", "prospects/known", { data: { emails: a.emails ?? [], phones: a.phones ?? [] } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_sales_update_lead",
    title: "Update Sales Lead",
    description:
      "Edit a lead. Args: id; any of status, kind, followUpAt (YYYY-MM-DD, empty to clear), myNotes (the pinned " +
      "note), name, email, phone, businessName, businessType, website, location. A status change is recorded in " +
      "the lead's history. To rewrite the imported profile text (who they are, opener, score), re-import a file.",
    inputSchema: {
      id: z.string(),
      status: z.enum(STAGES).optional(),
      kind: z.enum(KINDS).optional(),
      followUpAt: day.optional(),
      myNotes: z.string().optional(),
      name: z.string().min(1).optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      businessName: z.string().optional(),
      businessType: z.string().optional(),
      website: z.string().optional(),
      location: z.string().optional(),
    },
    risk: "low",
    handler: (a) => {
      const { id, response_format: _format, ...patch } = a;
      return apiRequest("PATCH", `prospects/${id}`, { data: patch });
    },
  });

  registerKamaanTool(server, {
    name: "kamaan_sales_log_activity",
    title: "Log Sales Activity",
    description:
      "Add an entry to a lead's history, and optionally move its stage and set the next follow-up in the same " +
      "step. Args: id; kind (CALL, EMAIL or NOTE); text; for calls an outcome (NO_ANSWER, CALL_BACK, INTERESTED, " +
      "MEETING, NOT_INTERESTED, DO_NOT_CONTACT); optional status and followUpAt (YYYY-MM-DD).",
    inputSchema: {
      id: z.string(),
      kind: z.enum(["CALL", "EMAIL", "NOTE"]),
      text: z.string().max(4000).optional(),
      outcome: z.enum(["NO_ANSWER", "CALL_BACK", "INTERESTED", "MEETING", "NOT_INTERESTED", "DO_NOT_CONTACT"]).optional(),
      status: z.enum(STAGES).optional(),
      followUpAt: day.optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", `prospects/${a.id}/log`, {
        data: { kind: a.kind, text: a.text ?? "", outcome: a.outcome, status: a.status, followUpAt: a.followUpAt },
      }),
  });

  if (localFiles) registerLocalFileTools(server);

  registerKamaanTool(server, {
    name: "kamaan_sales_delete_lead",
    title: "Delete Sales Lead",
    description: "Permanently remove one lead and its history. High-risk: irreversible. Args: id.",
    inputSchema: { id: z.string() },
    risk: "high",
    previewLabel: "delete a sales lead and its history",
    handler: async (a) => {
      await apiRequest("DELETE", `prospects/${a.id}`);
      return { deleted: a.id };
    },
  });

  registerKamaanTool(server, {
    name: "kamaan_sales_delete_source",
    title: "Delete Sales Lead Source",
    description:
      "Permanently remove a source and EVERY lead that came from it, with their history. High-risk: irreversible. " +
      "Args: sourceId (from kamaan_sales_overview).",
    inputSchema: { sourceId: z.string() },
    risk: "high",
    previewLabel: "delete a lead source and all of its leads",
    handler: async (a) => {
      await apiRequest("DELETE", `lead-sources/${a.sourceId}`);
      return { deleted: a.sourceId };
    },
  });
}

/** Tools that read or write files on the machine running the server — local (stdio) mode only. */
function registerLocalFileTools(server: McpServer): void {
  registerKamaanTool(server, {
    name: "kamaan_sales_import_file",
    title: "Import Sales Lead File",
    description:
      "Import a prospect list file from this computer into the Sales cockpit. Args: filePath (a .json file in " +
      "the cockpit import layout: { source: { name, kind?, notes? }, prospects: [...] }); skipKnown (true = leave " +
      "out people who already exist under a different source). Importing the same source again updates people in " +
      "place and never overwrites their stage, follow-up date or pinned note. Returns how many were created, " +
      "updated, skipped and found in other sources.",
    inputSchema: {
      filePath: z.string().min(1),
      skipKnown: z.boolean().optional(),
    },
    risk: "low",
    handler: async (a) => {
      const data = JSON.parse(await readFile(String(a.filePath), "utf8"));
      if (!data || typeof data !== "object" || !Array.isArray(data.prospects)) {
        throw new Error("That file is not a prospect list: it has no `prospects` list.");
      }
      return apiRequest("POST", "prospects/import", { data: { ...data, skipKnown: a.skipKnown === true } });
    },
  });

  registerKamaanTool(server, {
    name: "kamaan_sales_export_file",
    title: "Export Sales Leads To File",
    description:
      "Save every lead currently in the cockpit (all sources, with stage, follow-up and notes) to a .json file on " +
      "this computer, for cross-checking or offline work. Args: filePath. Returns the count written; the leads " +
      "themselves are not returned in the reply.",
    inputSchema: { filePath: z.string().min(1) },
    risk: "low",
    handler: async (a) => {
      const [sources, prospects] = await Promise.all([
        apiRequest<unknown[]>("GET", "lead-sources"),
        apiRequest<unknown[]>("GET", "prospects"),
      ]);
      await writeFile(String(a.filePath), JSON.stringify({ exportedAt: new Date().toISOString(), sources, prospects }, null, 1), "utf8");
      return { written: String(a.filePath), sources: sources.length, leads: prospects.length };
    },
  });
}
