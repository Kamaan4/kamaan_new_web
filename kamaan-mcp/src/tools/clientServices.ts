/**
 * Client services tools: the clients whose marketing accounts the agency manages.
 *
 * Reading runs freely. Anything that changes a client's ad account is high-risk
 * (confirm-gated), is refused by the API unless ad changes are switched on in
 * Client services → Settings, is checked against the client's spending cap, and
 * is written to the client's Activity log. New campaigns are always created paused.
 *
 * There is deliberately NO tool for the client Vault (saved logins). Do not add one.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest, registerKamaanTool } from "../services/tool.js";

const clientId = z.string().min(1).describe("Service client id, from kamaan_list_service_clients.");
const platform = z.enum(["google", "meta"]).describe("'google' for Google Ads, 'meta' for Meta (Facebook/Instagram) Ads.");
const accountId = z
  .string()
  .optional()
  .describe("Only needed when the client has more than one ad account on this platform: the linked account ID.");
const campaignId = z.string().min(1).describe("Campaign ID, from the 'ID' column of the campaigns table in the section data.");
const dailyBudget = z.number().positive().describe("Daily budget in the ad account's currency, e.g. 15 for $15 a day.");

const SECTIONS = ["seo", "analytics", "google-ads", "meta-ads", "social", "website-health"] as const;

function adAction(args: Record<string, unknown>, action: string, extra: Record<string, unknown> = {}) {
  return apiRequest("POST", `service-clients/${args.client_id}/ads/actions`, {
    data: { platform: args.platform, accountId: args.account_id, action, via: "claude", ...extra },
  });
}

export function registerClientServicesTools(server: McpServer): void {
  registerKamaanTool(server, {
    name: "kamaan_list_service_clients",
    title: "List Service Clients",
    description:
      "List the clients managed in Client services mode, each with health (green/amber/red/setup), what needs " +
      "attention, this month's ad spend, and the spending cap. Use this to answer 'which clients need attention?' " +
      "and to find a client's id. This list is separate from billing clients and the CRM.",
    inputSchema: {},
    risk: "read",
    handler: () => apiRequest("GET", "client-services/board"),
  });

  registerKamaanTool(server, {
    name: "kamaan_get_service_client",
    title: "Service Client Overview",
    description:
      "Get one service client's overview: health, attention items, this month's ad spend vs cap, headline numbers " +
      "from every linked account, plus linked accounts and key info (contacts, registrar, renewal dates). " +
      "Use this for 'how is <client> doing?'. Args: client_id.",
    inputSchema: { client_id: clientId },
    risk: "read",
    handler: async (a) => {
      const [summary, profile] = await Promise.all([
        apiRequest("GET", `service-clients/${a.client_id}/summary`),
        apiRequest("GET", `service-clients/${a.client_id}`),
      ]);
      return { summary, profile };
    },
  });

  registerKamaanTool(server, {
    name: "kamaan_get_service_client_section",
    title: "Service Client Marketing Data",
    description:
      "Get the detailed numbers for one marketing section of a service client: KPI figures and tables (e.g. the " +
      "campaigns table with campaign IDs for google-ads and meta-ads). Figures come from the last refresh. " +
      "Args: client_id, section (seo | analytics | google-ads | meta-ads | social | website-health).",
    inputSchema: { client_id: clientId, section: z.enum(SECTIONS) },
    risk: "read",
    handler: (a) => apiRequest("GET", `service-clients/${a.client_id}/sections/${a.section}`),
  });

  registerKamaanTool(server, {
    name: "kamaan_google_ads_diagnostics",
    title: "Google Ads Health Check",
    description:
      "Live, read-only Google Ads health check for a service client — use it to explain low impressions, no spend " +
      "or poor results. Returns per campaign: Google's status and reasons, bidding strategy, daily budget, networks, " +
      "and last-30-day impression share with the share lost to budget vs. ad rank; daily impressions for 14 days; " +
      "ad groups; every keyword with status, quality score (expected CTR, ad relevance, landing page), current bid vs. " +
      "first-page and top-of-page bid estimates and results; ads with approval and ad strength; top 30 search terms; " +
      "location, radius and schedule targeting. `errors` lists any part Google refused. Money is in the account " +
      "currency; percentages are 0-100. Args: client_id; optional account_id (Google Ads customer ID) if the client " +
      "has several.",
    inputSchema: { client_id: clientId, account_id: z.string().optional() },
    risk: "read",
    handler: (a) =>
      apiRequest("GET", `service-clients/${a.client_id}/google-ads/diagnostics`, {
        params: a.account_id ? { accountId: a.account_id } : {},
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_get_service_client_report",
    title: "Service Client Monthly Report",
    description:
      "Get a service client's monthly report: figures per channel and the work logged that month. " +
      "Args: client_id; optional month as YYYY-MM (defaults to the current month).",
    inputSchema: { client_id: clientId, month: z.string().regex(/^\d{4}-\d{2}$/).optional() },
    risk: "read",
    handler: (a) => apiRequest("GET", `service-clients/${a.client_id}/report`, { params: a.month ? { month: a.month } : {} }),
  });

  registerKamaanTool(server, {
    name: "kamaan_get_service_client_activity",
    title: "Service Client Activity",
    description: "List recent changes to a service client, including every ad change made through Claude. Args: client_id.",
    inputSchema: { client_id: clientId },
    risk: "read",
    handler: (a) => apiRequest("GET", `service-clients/${a.client_id}/activity`),
  });

  registerKamaanTool(server, {
    name: "kamaan_list_service_client_files",
    title: "Service Client Files",
    description:
      "List a service client's Google Drive folders and the files in one of them (e.g. to find the logo in 'Brand'). " +
      "Returns links to open each file. Args: client_id; optional folder_id from a previous call.",
    inputSchema: { client_id: clientId, folder_id: z.string().optional() },
    risk: "read",
    handler: (a) => apiRequest("GET", `service-clients/${a.client_id}/files`, { params: a.folder_id ? { folderId: a.folder_id } : {} }),
  });

  registerKamaanTool(server, {
    name: "kamaan_refresh_service_client",
    title: "Refresh Service Client Data",
    description:
      "Fetch fresh numbers for every account linked to a service client (Search Console, Analytics, Google Ads, " +
      "Meta, website health). Read-only on the client's accounts; may take up to a minute. Args: client_id.",
    inputSchema: { client_id: clientId },
    risk: "low",
    handler: (a) => apiRequest("POST", `service-clients/${a.client_id}/sync`),
  });

  registerKamaanTool(server, {
    name: "kamaan_pause_ad_campaign",
    title: "Pause an Ad Campaign",
    description:
      "Pause a running campaign in a service client's Google Ads or Meta Ads account. High-risk: changes a live ad " +
      "account. Args: client_id, platform, campaign_id; optional account_id.",
    inputSchema: { client_id: clientId, platform, campaign_id: campaignId, account_id: accountId },
    risk: "high",
    previewLabel: "pause a campaign in a client's ad account",
    handler: (a) => adAction(a, "pause", { campaignId: a.campaign_id }),
  });

  registerKamaanTool(server, {
    name: "kamaan_resume_ad_campaign",
    title: "Resume an Ad Campaign",
    description:
      "Switch a paused campaign back on in a service client's Google Ads or Meta Ads account. High-risk: the " +
      "campaign starts spending the client's money. Refused if the month's spend has reached the client's cap. " +
      "Args: client_id, platform, campaign_id; optional account_id.",
    inputSchema: { client_id: clientId, platform, campaign_id: campaignId, account_id: accountId },
    risk: "high",
    previewLabel: "switch on a campaign that will spend the client's money",
    handler: (a) => adAction(a, "resume", { campaignId: a.campaign_id }),
  });

  registerKamaanTool(server, {
    name: "kamaan_set_ad_campaign_budget",
    title: "Change a Campaign's Daily Budget",
    description:
      "Set the daily budget of a campaign in a service client's Google Ads or Meta Ads account. High-risk: changes " +
      "how much of the client's money is spent. Refused if the budget would add up to more than the client's " +
      "monthly cap. Args: client_id, platform, campaign_id, daily_budget; optional account_id.",
    inputSchema: { client_id: clientId, platform, campaign_id: campaignId, daily_budget: dailyBudget, account_id: accountId },
    risk: "high",
    previewLabel: "change a campaign's daily budget in a client's ad account",
    handler: (a) => adAction(a, "set_budget", { campaignId: a.campaign_id, dailyBudget: a.daily_budget }),
  });

  registerKamaanTool(server, {
    name: "kamaan_create_ad_campaign",
    title: "Create an Ad Campaign (Paused)",
    description:
      "Create a new campaign in a service client's Google Ads or Meta Ads account. It is ALWAYS created paused: " +
      "nothing spends until the user switches it on. Google: a Search campaign with its own daily budget. Meta: a " +
      "campaign with a campaign-level daily budget and the given objective. Ad groups / ad sets, keywords and ads " +
      "are not created by this tool. High-risk. Refused if the budget would exceed the client's monthly cap. " +
      "Args: client_id, platform, name, daily_budget; optional objective (Meta only: OUTCOME_LEADS, " +
      "OUTCOME_TRAFFIC, OUTCOME_AWARENESS, OUTCOME_ENGAGEMENT, OUTCOME_SALES), account_id.",
    inputSchema: {
      client_id: clientId,
      platform,
      name: z.string().min(1).max(200),
      daily_budget: dailyBudget,
      objective: z
        .enum(["OUTCOME_LEADS", "OUTCOME_TRAFFIC", "OUTCOME_AWARENESS", "OUTCOME_ENGAGEMENT", "OUTCOME_SALES"])
        .optional(),
      account_id: accountId,
    },
    risk: "high",
    previewLabel: "create a new (paused) campaign in a client's ad account",
    handler: (a) => adAction(a, "create_campaign", { name: a.name, dailyBudget: a.daily_budget, objective: a.objective }),
  });
}
