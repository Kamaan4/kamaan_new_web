/**
 * Client services tools: the clients whose marketing accounts the agency manages.
 *
 * Reading runs freely. Every change to a client's ad account is refused by the API
 * unless ad changes are switched on in Client services → Settings, is checked
 * against the client's spending cap, and is written to the client's Activity log.
 * Standing rule, enforced by the API: Claude never makes a campaign go live —
 * campaigns are created paused and only the user switches them on.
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

  registerFullControlTools(server);
}

/**
 * General-purpose ad account tools: read anything, create / edit / remove anything inside the
 * client's ad accounts. The Ops server enforces the standing rule that Claude NEVER makes a
 * campaign go live (see kamaan_ops/server/src/cs-ads-control.ts); the user switches campaigns on.
 */
const GO_LIVE_RULE =
  "STANDING RULE (enforced by the server): you never make a campaign go live. New campaigns are created paused; " +
  "campaigns can't be switched on; ad groups / ad sets and ads can be switched on only inside a paused campaign " +
  "(inside a running one they're created paused); a running campaign's start date can't be changed. When work is " +
  "ready, tell the user to switch the campaign on themselves. ";

const anyObject = z.record(z.any());

function registerFullControlTools(server: McpServer): void {
  registerKamaanTool(server, {
    name: "kamaan_google_ads_query",
    title: "Google Ads Query (GAQL)",
    description:
      "Run any read-only Google Ads Query Language (GAQL) SELECT on a service client's Google Ads account and get " +
      "the raw rows (camelCase JSON). Use for anything the health check doesn't cover: campaign/ad group/keyword/ad " +
      "settings and IDs, resource names to edit, assets, extensions, conversion actions, audiences, segments by " +
      "device/hour/day/geo, change_event history, recommendations, negative keyword lists, etc. Money fields are in " +
      "micros (divide by 1,000,000). Example: SELECT campaign.id, campaign.name, campaign.status, metrics.impressions " +
      "FROM campaign WHERE segments.date DURING LAST_7_DAYS. Args: client_id, query; optional limit (default " +
      "2000 rows), account_id.",
    inputSchema: { client_id: clientId, query: z.string().min(8), limit: z.number().int().positive().max(10000).optional(), account_id: accountId },
    risk: "read",
    handler: (a) =>
      apiRequest("POST", `service-clients/${a.client_id}/google-ads/query`, { data: { query: a.query, limit: a.limit, accountId: a.account_id } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_google_ads_keyword_ideas",
    title: "Google Keyword Ideas",
    description:
      "Keyword Planner ideas for a service client: average monthly searches, competition and the low/high " +
      "top-of-page bid for each idea. Args: client_id; seed_keywords and/or seed_url; optional location_ids " +
      "(Google geo target IDs, e.g. 21152 = Maryland; find others with kamaan_google_ads_query on geo_target_constant), " +
      "language_id (default 1000 = English), account_id.",
    inputSchema: {
      client_id: clientId,
      seed_keywords: z.array(z.string().min(1)).max(20).optional(),
      seed_url: z.string().url().optional(),
      location_ids: z.array(z.string()).max(20).optional(),
      language_id: z.string().optional(),
      account_id: accountId,
    },
    risk: "read",
    handler: (a) => {
      const keywords = (a.seed_keywords as string[] | undefined) ?? [];
      const url = a.seed_url as string | undefined;
      const request: Record<string, unknown> = {};
      if (keywords.length && url) request.keywordAndUrlSeed = { keywords, url };
      else if (keywords.length) request.keywordSeed = { keywords };
      else if (url) request.urlSeed = { url };
      else throw new Error("Give seed_keywords or seed_url.");
      const locations = (a.location_ids as string[] | undefined) ?? [];
      if (locations.length) request.geoTargetConstants = locations.map((id) => `geoTargetConstants/${String(id).replace(/\D/g, "")}`);
      if (a.language_id) request.language = `languageConstants/${String(a.language_id).replace(/\D/g, "")}`;
      return apiRequest("POST", `service-clients/${a.client_id}/google-ads/keyword-ideas`, { data: { request, accountId: a.account_id } });
    },
  });

  registerKamaanTool(server, {
    name: "kamaan_google_ads_change",
    title: "Change Google Ads (any create / edit / remove)",
    description:
      GO_LIVE_RULE +
      "Create, edit or remove anything inside a service client's Google Ads account in one atomic batch, using " +
      "GoogleAdsService.Mutate operations in Google's JSON format: campaigns, budgets, bidding, ad groups, " +
      "keywords and negative keywords, shared negative lists, ads (responsive search ads), assets and extensions " +
      "(sitelinks, callouts, calls, images), locations, ad schedules, bid adjustments, audiences, conversion " +
      "actions, labels, Performance Max asset groups. Each operation has exactly one key, e.g. " +
      '{"campaignCriterionOperation":{"create":{"campaign":"customers/123/campaigns/456","negative":true,' +
      '"keyword":{"text":"zillow","matchType":"BROAD"}}}} or {"campaignOperation":{"update":{"resourceName":' +
      '"customers/123/campaigns/456","targetSpend":{"cpcBidCeilingMicros":"12000000"}},"updateMask":' +
      '"target_spend.cpc_bid_ceiling_micros"}}. Updates need an updateMask (snake_case field paths). Build a whole ' +
      "campaign in one call with temporary negative IDs (customers/123/campaigns/-1, adGroups/-2 …) referenced by " +
      "later operations. Money is in micros. Get resource names with kamaan_google_ads_query. Use validate_only: " +
      "true to have Google check the batch without applying it. Removing anything needs confirm_remove: true AFTER " +
      "the user agrees. Budgets are refused above the client's monthly cap. Account, billing and user-access changes " +
      "are not possible. Every change is logged in the client's Activity. Args: client_id, operations, summary " +
      "(one plain-English line for the log); optional validate_only, partial_failure, confirm_remove, account_id.",
    inputSchema: {
      client_id: clientId,
      operations: z.array(anyObject).min(1).max(1000),
      summary: z.string().min(3).max(300),
      validate_only: z.boolean().optional(),
      partial_failure: z.boolean().optional(),
      confirm_remove: z.boolean().optional(),
      account_id: accountId,
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", `service-clients/${a.client_id}/google-ads/mutate`, {
        data: {
          operations: a.operations,
          summary: a.summary,
          validateOnly: a.validate_only === true,
          partialFailure: a.partial_failure === true,
          confirmRemove: a.confirm_remove === true,
          accountId: a.account_id,
          via: "claude",
        },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_meta_ads_read",
    title: "Meta Ads Read (Graph API)",
    description:
      "Read anything from Meta's Marketing API for a service client: GET a Graph path with params. Default path is " +
      "the client's ad account. Examples: path 'act_<id>/campaigns' params {fields:'id,name,status,daily_budget,objective'}; " +
      "'act_<id>/insights' params {level:'ad', date_preset:'last_30d', fields:'ad_name,impressions,clicks,spend,actions'}; " +
      "'<adset_id>' params {fields:'targeting,optimization_goal,billing_event,bid_amount,status'}; " +
      "'act_<id>/adimages'; 'act_<id>/customaudiences'; '<page_id>/leadgen_forms'. Budgets are in minor units (cents). " +
      "Args: client_id; optional path, params, account_id.",
    inputSchema: { client_id: clientId, path: z.string().optional(), params: anyObject.optional(), account_id: accountId },
    risk: "read",
    handler: (a) =>
      apiRequest("POST", `service-clients/${a.client_id}/meta-ads/read`, { data: { path: a.path, params: a.params, accountId: a.account_id } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_meta_ads_change",
    title: "Change Meta Ads (any create / edit / delete)",
    description:
      GO_LIVE_RULE +
      "Create, edit or delete anything inside a service client's Meta ad account via the Marketing API. Create: " +
      "method POST, path 'act_<id>/<edge>' with edge campaigns | adsets | ads | adcreatives | adimages | advideos | " +
      "customaudiences | saved_audiences | adlabels. Edit: POST to the object's ID (campaign, ad set, ad, creative, " +
      "audience, lead form) with the fields to change. Also POST '<id>/copies' to duplicate (always paused) and " +
      "'<page_id>/leadgen_forms' to create lead forms. Delete: method DELETE on the object's ID with confirm_delete: " +
      "true AFTER the user agrees. Params are Meta's own fields; objects/arrays (targeting, object_story_spec, " +
      "promoted_object…) can be given as JSON. Budgets are in minor units (cents) and are refused above the client's " +
      "monthly cap. Only ad accounts linked to the client can be changed. Every change is logged in the client's " +
      "Activity. Upload images first with kamaan_upload_ad_image and use the returned image_hash. Args: client_id, " +
      "method, path, params, summary (one plain-English line for the log); optional confirm_delete.",
    inputSchema: {
      client_id: clientId,
      method: z.enum(["POST", "DELETE"]),
      path: z.string().min(1),
      params: anyObject.optional(),
      summary: z.string().min(3).max(300),
      confirm_delete: z.boolean().optional(),
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", `service-clients/${a.client_id}/meta-ads/write`, {
        data: { method: a.method, path: a.path, params: a.params, summary: a.summary, confirmDelete: a.confirm_delete === true, via: "claude" },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_upload_ad_image",
    title: "Upload an Ad Image",
    description:
      "Upload an image into a service client's Google Ads account (returns an asset resource name for image ads, " +
      "Performance Max or image extensions) or Meta ad account (returns an image_hash for ad creatives). Source: a " +
      "file in the client's Drive folder (drive_file_id, from kamaan_list_service_client_files) or a public https " +
      "image_url. Args: client_id, platform, name; one of drive_file_id / image_url; optional account_id.",
    inputSchema: {
      client_id: clientId,
      platform,
      name: z.string().min(1).max(120),
      drive_file_id: z.string().optional(),
      image_url: z.string().url().optional(),
      account_id: accountId,
    },
    risk: "low",
    handler: (a) =>
      apiRequest("POST", `service-clients/${a.client_id}/ads/upload-image`, {
        data: { platform: a.platform, name: a.name, driveFileId: a.drive_file_id, imageUrl: a.image_url, accountId: a.account_id, via: "claude" },
      }),
  });

  registerKamaanTool(server, {
    name: "kamaan_analytics_report",
    title: "Google Analytics Report (GA4)",
    description:
      "Run any GA4 Data API runReport on a service client's linked Analytics property. request is the runReport " +
      "body, e.g. {dateRanges:[{startDate:'28daysAgo',endDate:'yesterday'}], dimensions:[{name:'sessionSource'}], " +
      "metrics:[{name:'sessions'},{name:'keyEvents'}], limit:50}. Args: client_id, request; optional account_id " +
      "(property ID) if several are linked.",
    inputSchema: { client_id: clientId, request: anyObject, account_id: accountId },
    risk: "read",
    handler: (a) =>
      apiRequest("POST", `service-clients/${a.client_id}/analytics/report`, { data: { request: a.request, accountId: a.account_id } }),
  });

  registerKamaanTool(server, {
    name: "kamaan_search_console_query",
    title: "Search Console Query",
    description:
      "Run any Search Console searchAnalytics query on a service client's linked site. request is the query body, " +
      "e.g. {startDate:'2026-09-01', endDate:'2026-09-30', dimensions:['query','page'], rowLimit:100}. Data lags " +
      "about two days. Args: client_id, request; optional account_id (site) if several are linked.",
    inputSchema: { client_id: clientId, request: anyObject, account_id: accountId },
    risk: "read",
    handler: (a) =>
      apiRequest("POST", `service-clients/${a.client_id}/search-console/query`, { data: { request: a.request, accountId: a.account_id } }),
  });
}
