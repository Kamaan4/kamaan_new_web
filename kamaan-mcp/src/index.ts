#!/usr/bin/env node
/**
 * kamaan-mcp-server — unified MCP server for the Kamaan Solutions ops platform.
 *
 * Exposes the Billing/Ops API (people & EMS, messaging, CRM, clients, billing)
 * to a Claude chat as the scoped "Claude" service account. Outward / irreversible
 * actions are confirm-gated (see services/tool.ts).
 *
 * Transport: stdio (local). Configure via env (see .env.example).
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { API_BASE_URL, SERVER_NAME, SERVER_VERSION, SERVICE_EMAIL, SERVICE_PASSWORD, SERVICE_TOKEN } from "./constants.js";
import { registerPeopleTools } from "./tools/people.js";
import { registerMessagingTools } from "./tools/messaging.js";
import { registerCrmTools } from "./tools/crm.js";
import { registerClientTools } from "./tools/clients.js";
import { registerBillingTools } from "./tools/billing.js";
import { registerMarketingTools } from "./tools/marketing.js";
import { registerClientServicesTools } from "./tools/clientServices.js";
import { registerSalesTools } from "./tools/sales.js";

function buildServer(): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });
  registerPeopleTools(server);
  registerMessagingTools(server);
  registerCrmTools(server);
  registerClientTools(server);
  registerBillingTools(server);
  registerMarketingTools(server);
  registerClientServicesTools(server);
  registerSalesTools(server);
  return server;
}

async function main(): Promise<void> {
  if (!SERVICE_TOKEN && !(SERVICE_EMAIL && SERVICE_PASSWORD)) {
    console.error(
      "[kamaan-mcp] ERROR: no credentials. Set KAMAAN_SERVICE_TOKEN, or " +
        "KAMAAN_SERVICE_EMAIL + KAMAAN_SERVICE_PASSWORD. See .env.example.",
    );
    process.exit(1);
  }

  const server = buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // stdout is reserved for the MCP protocol; logs go to stderr.
  console.error(`[kamaan-mcp] ${SERVER_NAME} v${SERVER_VERSION} ready (API: ${API_BASE_URL})`);
}

main().catch((err) => {
  console.error("[kamaan-mcp] Fatal:", err);
  process.exit(1);
});
