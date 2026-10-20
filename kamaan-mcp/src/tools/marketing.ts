/** Marketing tools: SEO (keyword watchlist + Search Console summary). */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, registerKamaanTool } from "../services/tool.js";

export function registerMarketingTools(server: McpServer): void {
  registerKamaanTool(server, {
    name: "kamaan_seo_summary",
    title: "SEO Summary",
    description:
      "Get the SEO channel summary: clicks, impressions, click-through rate, average position, and top " +
      "queries/pages. Uses the Client services Google sign-in and the Kamaan Solutions Search Console " +
      "link. Until that is in place, returns connected=false with a note.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "seo/summary"),
  });

  registerKamaanTool(server, {
    name: "kamaan_list_seo_keywords",
    title: "List Tracked SEO Keywords",
    description: "List the keywords the agency is tracking for search ranking.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "seo/keywords"),
  });

  registerKamaanTool(server, {
    name: "kamaan_add_seo_keyword",
    title: "Track an SEO Keyword",
    description:
      "Add a keyword to the SEO watchlist. Args: keyword (required); optional market (e.g. 'GB', 'US').",
    inputSchema: {
      keyword: z.string().min(1),
      market: z.string().optional(),
    },
    risk: "low",
    handler: (a) => apiRequest("POST", "seo/keywords", { data: { keyword: a.keyword, market: a.market } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_delete_seo_keyword",
    title: "Stop Tracking an SEO Keyword",
    description: "Remove a keyword from the SEO watchlist. High-risk: irreversible. Args: id.",
    inputSchema: { id: z.string() },
    risk: "high",
    previewLabel: "stop tracking an SEO keyword",
    handler: (a) => apiRequest("DELETE", `seo/keywords/${a.id}`),
  });
}
