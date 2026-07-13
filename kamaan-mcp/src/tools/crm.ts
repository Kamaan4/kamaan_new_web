/** CRM tools: contacts (people in your sales/relationship pipeline). */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, registerKamaanTool } from "../services/tool.js";

export function registerCrmTools(server: McpServer): void {
  registerKamaanTool(server, {
    name: "kamaan_list_crm_contacts",
    title: "List CRM Contacts",
    description:
      "List all CRM contacts for the company (sorted by last then first name), each with any linked client.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "crm-contacts"),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_crm_contact",
    title: "Create CRM Contact",
    description:
      "Create a CRM contact. Args: firstName, lastName, email (all required); optional phone, mobile, " +
      "jobTitle, notes, clientId (link to an existing client).",
    inputSchema: {
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      email: z.string().email(),
      phone: z.string().optional(),
      mobile: z.string().optional(),
      jobTitle: z.string().optional(),
      notes: z.string().optional(),
      clientId: z.string().optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", "crm-contacts", {
        data: {
          firstName: a.firstName,
          lastName: a.lastName,
          email: a.email,
          phone: a.phone,
          mobile: a.mobile,
          jobTitle: a.jobTitle,
          notes: a.notes,
          clientId: a.clientId,
        },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_update_crm_contact",
    title: "Update CRM Contact",
    description:
      "Update a CRM contact. Args: id; any of firstName, lastName, email, phone, mobile, jobTitle, notes, " +
      "clientId (null/empty to unlink).",
    inputSchema: {
      id: z.string(),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      mobile: z.string().optional(),
      jobTitle: z.string().optional(),
      notes: z.string().optional(),
      clientId: z.string().nullable().optional(),
    },
    risk: "low",
    handler: (a) => {
      const { id, ...patch } = a;
      return apiRequest("PATCH", `crm-contacts/${id}`, { data: patch });
    },
  });

  registerKamaanTool(server, {
    name: "kamaan_delete_crm_contact",
    title: "Delete CRM Contact",
    description: "Permanently delete a CRM contact. High-risk: irreversible. Args: id.",
    inputSchema: { id: z.string() },
    risk: "high",
    previewLabel: "delete a CRM contact",
    handler: (a) => apiRequest("DELETE", `crm-contacts/${a.id}`),
  });

  // --- Sales pipeline (deals / kanban cards) ---
  // Website enquiries land here as cards at stage "Lead" on "Sales::Kanban Board".

  registerKamaanTool(server, {
    name: "kamaan_list_deals",
    title: "List Sales Pipeline Deals",
    description:
      "List sales pipeline deals (kanban cards). Each has stage, clientName, contactName, tag (lead " +
      "source), dealValue, and createdAt (YYYY-MM-DD). Use for 'show me this week's leads' or pipeline " +
      "reviews. Optional boardKey (defaults to all boards). Website leads appear at stage 'Lead' with a " +
      "source tag like 'Website contact form'.",
    inputSchema: { boardKey: z.string().optional() },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", "deals", a.boardKey ? { params: { boardKey: a.boardKey } } : undefined),
  });

  registerKamaanTool(server, {
    name: "kamaan_list_stale_deals",
    title: "List Stale (Cold) Leads",
    description:
      "List open pipeline deals that have gone cold — not touched in `days` days (default 3). Each " +
      "includes daysSinceTouched and lastTouchedAt. Use for 'which leads have gone cold?' or to drive " +
      "follow-up nudges. Only open stages (Lead, Qualified, Proposal Sent, Negotiation) are considered.",
    inputSchema: { days: z.number().int().positive().optional() },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", "deals/stale", a.days ? { params: { days: a.days } } : undefined),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_deal",
    title: "Create Pipeline Deal",
    description:
      "Add a deal/card to the sales pipeline. Args: clientName; optional stage (Lead|Qualified|" +
      "Proposal Sent|Negotiation|Won|Lost, default Lead), contactName, dealValue, tag, assignedUser, " +
      "boardKey, clientId.",
    inputSchema: {
      clientName: z.string().min(1),
      stage: z.enum(["Lead", "Qualified", "Proposal Sent", "Negotiation", "Won", "Lost"]).optional(),
      contactName: z.string().optional(),
      dealValue: z.number().optional(),
      tag: z.string().optional(),
      assignedUser: z.string().optional(),
      boardKey: z.string().optional(),
      clientId: z.string().optional(),
    },
    risk: "low",
    handler: (a) => apiRequest("POST", "deals", { data: a }),
  });

  registerKamaanTool(server, {
    name: "kamaan_update_deal",
    title: "Update Pipeline Deal",
    description:
      "Update a pipeline deal — e.g. move its stage or change its value. Args: id; any of stage, " +
      "clientName, contactName, dealValue, tag, assignedUser, clientId.",
    inputSchema: {
      id: z.string(),
      stage: z.enum(["Lead", "Qualified", "Proposal Sent", "Negotiation", "Won", "Lost"]).optional(),
      clientName: z.string().optional(),
      contactName: z.string().optional(),
      dealValue: z.number().optional(),
      tag: z.string().optional(),
      assignedUser: z.string().optional(),
      clientId: z.string().nullable().optional(),
    },
    risk: "low",
    handler: (a) => {
      const { id, ...patch } = a;
      return apiRequest("PATCH", `deals/${id}`, { data: patch });
    },
  });

  registerKamaanTool(server, {
    name: "kamaan_delete_deal",
    title: "Delete Pipeline Deal",
    description: "Permanently delete a pipeline deal/card. High-risk: irreversible. Args: id.",
    inputSchema: { id: z.string() },
    risk: "high",
    previewLabel: "delete a pipeline deal",
    handler: (a) => apiRequest("DELETE", `deals/${a.id}`),
  });
}
