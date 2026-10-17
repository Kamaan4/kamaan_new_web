#!/usr/bin/env node
/**
 * kamaan-mcp-server — unified MCP server for the Kamaan Solutions ops platform.
 *
 * Exposes the Billing/Ops API (people & EMS, messaging, CRM, clients, billing)
 * to a Claude chat as the scoped "Claude" service account. Outward / irreversible
 * actions are confirm-gated (see services/tool.ts).
 *
 * Transport: stdio (local). Configure via env (see .env.example).
 * For the online connector (claude.ai, any device) see http.ts.
 */

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { API_BASE_URL, SERVER_NAME, SERVER_VERSION, SERVICE_EMAIL, SERVICE_PASSWORD, SERVICE_TOKEN } from "./constants.js";
import { buildServer } from "./server.js";

async function main(): Promise<void> {
  if (!SERVICE_TOKEN && !(SERVICE_EMAIL && SERVICE_PASSWORD)) {
    console.error(
      "[kamaan-mcp] ERROR: no credentials. Set KAMAAN_SERVICE_TOKEN, or " +
        "KAMAAN_SERVICE_EMAIL + KAMAAN_SERVICE_PASSWORD. See .env.example.",
    );
    process.exit(1);
  }

  const server = buildServer({ localFiles: true });
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // stdout is reserved for the MCP protocol; logs go to stderr.
  console.error(`[kamaan-mcp] ${SERVER_NAME} v${SERVER_VERSION} ready (API: ${API_BASE_URL})`);
}

main().catch((err) => {
  console.error("[kamaan-mcp] Fatal:", err);
  process.exit(1);
});
