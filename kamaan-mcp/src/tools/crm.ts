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
}
