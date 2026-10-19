/** Builds the MCP server with every Kamaan tool registered. Shared by the stdio and HTTP entry points. */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { SERVER_NAME, SERVER_VERSION } from "./constants.js";
import { registerPeopleTools } from "./tools/people.js";
import { registerMessagingTools } from "./tools/messaging.js";
import { registerCrmTools } from "./tools/crm.js";
import { registerClientTools } from "./tools/clients.js";
import { registerBillingTools } from "./tools/billing.js";
import { registerMarketingTools } from "./tools/marketing.js";
import { registerClientServicesTools } from "./tools/clientServices.js";
import { registerSalesTools } from "./tools/sales.js";

export interface BuildServerOptions {
  /**
   * Include tools that read or write files on the machine running the server.
   * Only safe locally: online, those files would be the web server's own.
   */
  localFiles: boolean;
}

export function buildServer({ localFiles }: BuildServerOptions): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });
  registerPeopleTools(server);
  registerMessagingTools(server);
  registerCrmTools(server);
  registerClientTools(server);
  registerBillingTools(server);
  registerMarketingTools(server);
  registerClientServicesTools(server);
  registerSalesTools(server, { localFiles });
  return server;
}
