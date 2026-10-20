import dns from "dns/promises";
import net from "net";
import { OAuth2Client } from "google-auth-library";
import { normalizeCustomerId, rememberDeadAdsLogin, search, type GoogleAdsCredentials } from "./google-ads-api";
import { metaRequest } from "./cs-sources";

/**
 * Client services — full Google Ads and Meta Ads control for Claude.
 *
 * Claude may read anything and create, edit or remove anything inside a
 * client's ad accounts, with ONE rule enforced here (not in the connector, so
 * it cannot be bypassed): nothing Claude does can make a campaign go live.
 * Going live is the account owner's job, done in Google Ads / Meta Ads Manager.
 *
 *  - New campaigns are always created paused.
 *  - A campaign can never be switched to running (enabled / active).
 *  - Ad groups / ad sets and ads can be switched on only inside a paused
 *    campaign; inside a running campaign they are created paused and can't be
 *    switched on.
 *  - The start date of a running campaign (or ad set) can't be changed, since
 *    moving it to today would start it.
 *  - Removing anything needs an explicit confirm.
 *
 * Budgets are also checked against the client's monthly spending cap by the
 * caller (cs-routes), the same way as the older one-off ad actions.
 */

export class GuardError extends Error {}

// ─────────────────────────────── Google Ads ───────────────────────────────

const ADS_API = `https://googleads.googleapis.com/${(process.env.GOOGLE_ADS_API_VERSION || "v25").trim()}`;

function customer(raw: string): string {
  const id = normalizeCustomerId(raw);
  if (!id) throw new GuardError("The Google Ads customer ID should be 10 digits.");
  return id;
}

async function googleCall<T>(creds: GoogleAdsCredentials, path: string, data: object): Promise<T> {
  const client = new OAuth2Client({ clientId: creds.clientId, clientSecret: creds.clientSecret });
  client.setCredentials({ refresh_token: creds.refreshToken });
  try {
    const res = await client.request<T>({
      url: `${ADS_API}/${path}`,
      method: "POST",
      headers: { "developer-token": creds.developerToken, "login-customer-id": creds.managerCustomerId },
      data,
    });
    return res.data;
  } catch (err: any) {
    await rememberDeadAdsLogin(creds, err);
    const apiError = err?.response?.data?.error;
    const details = (apiError?.details ?? []).flatMap((d: any) => d?.errors ?? []);
    const msg = details.length
      ? details
          .slice(0, 5)
          .map((e: any) => {
            const where = (e?.location?.fieldPathElements ?? []).map((p: any) => p.fieldName + (p.index !== undefined ? `[${p.index}]` : "")).join(".");
            return `${e?.message ?? "error"}${where ? ` (at ${where})` : ""}`;
          })
          .join("; ")
      : apiError?.message || err?.message || "Google Ads refused the request.";
    throw new Error(msg);
  }
}

/** Run any read-only GAQL query on the account. */
export async function googleQuery(creds: GoogleAdsCredentials, rawCustomerId: string, query: string, limit = 2000) {
  if (!/^\s*select\b/i.test(query)) throw new GuardError("Only SELECT queries can be run here.");
  const rows = await search<Record<string, unknown>>(creds, customer(rawCustomerId), query);
  return { rowCount: rows.length, truncated: rows.length > limit, rows: rows.slice(0, limit) };
}

/** Keyword Planner ideas with monthly searches, competition and top-of-page bid ranges. */
export async function googleKeywordIdeas(creds: GoogleAdsCredentials, rawCustomerId: string, request: Record<string, unknown>) {
  const cid = customer(rawCustomerId);
  const body = {
    language: "languageConstants/1000",
    keywordPlanNetwork: "GOOGLE_SEARCH",
    includeAdultKeywords: false,
    pageSize: 200,
    ...request,
  };
  const res = await googleCall<{ results?: any[] }>(creds, `customers/${cid}:generateKeywordIdeas`, body);
  return (res.results ?? []).map((r) => ({
    keyword: r.text,
    avgMonthlySearches: r.keywordIdeaMetrics?.avgMonthlySearches ? Number(r.keywordIdeaMetrics.avgMonthlySearches) : 0,
    competition: r.keywordIdeaMetrics?.competition,
    competitionIndex: r.keywordIdeaMetrics?.competitionIndex ? Number(r.keywordIdeaMetrics.competitionIndex) : null,
    topOfPageBidLow: r.keywordIdeaMetrics?.lowTopOfPageBidMicros ? Number(r.keywordIdeaMetrics.lowTopOfPageBidMicros) / 1e6 : null,
    topOfPageBidHigh: r.keywordIdeaMetrics?.highTopOfPageBidMicros ? Number(r.keywordIdeaMetrics.highTopOfPageBidMicros) / 1e6 : null,
  }));
}

/** Operation types Claude may send to GoogleAdsService.Mutate. Account-level, billing and access changes are not on the list. */
const GOOGLE_ALLOWED_OPERATIONS = new Set([
  "adGroupAdLabelOperation",
  "adGroupAdOperation",
  "adGroupAssetOperation",
  "adGroupBidModifierOperation",
  "adGroupCriterionCustomizerOperation",
  "adGroupCriterionLabelOperation",
  "adGroupCriterionOperation",
  "adGroupCustomizerOperation",
  "adGroupLabelOperation",
  "adGroupOperation",
  "adOperation",
  "adParameterOperation",
  "assetGroupAssetOperation",
  "assetGroupListingGroupFilterOperation",
  "assetGroupOperation",
  "assetGroupSignalOperation",
  "assetOperation",
  "assetSetAssetOperation",
  "assetSetOperation",
  "audienceOperation",
  "biddingStrategyOperation",
  "campaignAssetOperation",
  "campaignAssetSetOperation",
  "campaignBidModifierOperation",
  "campaignBudgetOperation",
  "campaignConversionGoalOperation",
  "campaignCriterionOperation",
  "campaignCustomizerOperation",
  "campaignLabelOperation",
  "campaignOperation",
  "campaignSharedSetOperation",
  "conversionActionOperation",
  "conversionGoalCampaignConfigOperation",
  "customerAssetOperation",
  "customerConversionGoalOperation",
  "customizerAttributeOperation",
  "labelOperation",
  "sharedCriterionOperation",
  "sharedSetOperation",
  "userListOperation",
]);

const LIVE = "ENABLED";
/** Moving these on a running campaign can (re)start it, e.g. a start date of today or extending an ended campaign. */
const SCHEDULE_FIELDS = ["startDate", "startDateTime", "endDate", "endDateTime"];
const isTemp = (resourceName: string) => /\/-\d+$/.test(resourceName);
const adGroupOfAd = (adGroupAdResource: string) => {
  // customers/1/adGroupAds/22~33 → customers/1/adGroups/22
  const m = adGroupAdResource.match(/^(customers\/\d+)\/adGroupAds\/(-?\d+)~/);
  return m ? `${m[1]}/adGroups/${m[2]}` : "";
};

export interface GoogleChangePlan {
  operations: Record<string, any>[];
  notes: string[];
  removes: number;
  /** Daily budgets set by this request (account currency). */
  dailyBudgets: number[];
}

/**
 * Check (and where needed adjust) a batch of mutate operations so that nothing
 * can make a campaign go live. Throws GuardError when an operation must be refused.
 */
export async function planGoogleChanges(
  creds: GoogleAdsCredentials,
  rawCustomerId: string,
  operations: unknown
): Promise<GoogleChangePlan> {
  const cid = customer(rawCustomerId);
  if (!Array.isArray(operations) || operations.length === 0) throw new GuardError("operations must be a non-empty list.");
  if (operations.length > 1000) throw new GuardError("At most 1000 operations per request.");

  const ops = operations.map((o) => (o && typeof o === "object" ? structuredClone(o as Record<string, any>) : null));
  const notes: string[] = [];
  const dailyBudgets: number[] = [];
  let removes = 0;

  // Campaign statuses we know from this batch (temp IDs) or have to look up.
  const campaignStatus = new Map<string, string>();
  const adGroupCampaign = new Map<string, string>();
  const needCampaigns = new Set<string>();
  const needAdGroups = new Set<string>();

  ops.forEach((op, i) => {
    if (!op) throw new GuardError(`Operation ${i + 1} is not an object.`);
    const keys = Object.keys(op);
    if (keys.length !== 1) throw new GuardError(`Operation ${i + 1} must have exactly one key, e.g. { "campaignOperation": { ... } }.`);
    const kind = keys[0]!;
    if (!GOOGLE_ALLOWED_OPERATIONS.has(kind)) throw new GuardError(`Operation ${i + 1}: "${kind}" is not allowed (account, billing and access changes are off-limits).`);
    const body = op[kind] || {};
    if (body.remove) removes++;
    if (body.create?.resourceName && !String(body.create.resourceName).startsWith(`customers/${cid}/`)) {
      throw new GuardError(`Operation ${i + 1} points at a different account.`);
    }
    if (body.update?.resourceName && !String(body.update.resourceName).startsWith(`customers/${cid}/`)) {
      throw new GuardError(`Operation ${i + 1} points at a different account.`);
    }

    if (kind === "campaignOperation") {
      if (body.create) {
        if (body.create.status !== "PAUSED") {
          body.create.status = "PAUSED";
          notes.push(`Campaign "${body.create.name ?? "(new)"}" will be created paused.`);
        }
        if (body.create.resourceName) campaignStatus.set(body.create.resourceName, "PAUSED");
      }
      if (body.update) {
        const s = body.update.status;
        if (s !== undefined && s !== "PAUSED") {
          throw new GuardError("Refused: switching a campaign on is done by you in Google Ads, not by Claude.");
        }
        const touchesSchedule = SCHEDULE_FIELDS.some((f) => f in body.update);
        if (touchesSchedule) needCampaigns.add(body.update.resourceName);
      }
    }
    if (kind === "campaignBudgetOperation") {
      const b = body.create ?? body.update;
      if (b?.amountMicros !== undefined) dailyBudgets.push(Number(b.amountMicros) / 1e6);
    }
    if (kind === "adGroupOperation") {
      if (body.create) {
        const camp = String(body.create.campaign ?? "");
        if (body.create.resourceName) adGroupCampaign.set(body.create.resourceName, camp);
        if (!isTemp(camp)) needCampaigns.add(camp);
      }
      if (body.update?.status === LIVE) needAdGroups.add(body.update.resourceName);
    }
    if (kind === "adGroupAdOperation") {
      if (body.create) {
        const ag = String(body.create.adGroup ?? "");
        if (!isTemp(ag)) needAdGroups.add(ag);
      }
      if (body.update?.status === LIVE) needAdGroups.add(adGroupOfAd(String(body.update.resourceName ?? "")));
    }
  });

  // Look up the live state of existing campaigns / ad groups this batch touches.
  const quote = (s: string) => `'${s.replace(/[^\w/~-]/g, "")}'`;
  if (needAdGroups.size) {
    const list = [...needAdGroups].filter(Boolean);
    if (list.length) {
      const rows = await search<any>(
        creds,
        cid,
        `SELECT ad_group.resource_name, campaign.resource_name, campaign.status FROM ad_group WHERE ad_group.resource_name IN (${list.map(quote).join(", ")})`
      );
      for (const r of rows) {
        adGroupCampaign.set(r.adGroup?.resourceName, r.campaign?.resourceName);
        campaignStatus.set(r.campaign?.resourceName, r.campaign?.status);
      }
    }
  }
  const unknownCampaigns = [...needCampaigns].filter((c) => c && !campaignStatus.has(c) && !isTemp(c));
  if (unknownCampaigns.length) {
    const rows = await search<any>(
      creds,
      cid,
      `SELECT campaign.resource_name, campaign.status FROM campaign WHERE campaign.resource_name IN (${unknownCampaigns.map(quote).join(", ")})`
    );
    for (const r of rows) campaignStatus.set(r.campaign?.resourceName, r.campaign?.status);
  }
  const campaignIsLive = (campaign: string | undefined) => {
    if (!campaign) return true; // unknown: assume live, the safe side
    if (isTemp(campaign)) return (campaignStatus.get(campaign) ?? "PAUSED") === LIVE;
    const s = campaignStatus.get(campaign);
    return s === undefined ? true : s === LIVE;
  };
  const campaignOfAdGroup = (adGroup: string) => adGroupCampaign.get(adGroup);

  ops.forEach((op) => {
    const kind = Object.keys(op!)[0]!;
    const body = op![kind];
    if (kind === "campaignOperation" && body.update && SCHEDULE_FIELDS.some((f) => f in body.update)) {
      if (campaignIsLive(body.update.resourceName)) {
        throw new GuardError("Refused: changing the start or end date of a running campaign could start it again. Pause it first, or change it yourself.");
      }
    }
    if (kind === "adGroupOperation") {
      if (body.create && (body.create.status ?? LIVE) === LIVE && campaignIsLive(body.create.campaign)) {
        body.create.status = "PAUSED";
        notes.push(`Ad group "${body.create.name ?? "(new)"}" is in a running campaign, so it will be created paused.`);
      }
      if (body.update?.status === LIVE && campaignIsLive(campaignOfAdGroup(body.update.resourceName))) {
        throw new GuardError("Refused: switching on an ad group inside a running campaign would make it go live. Do that yourself.");
      }
    }
    if (kind === "adGroupAdOperation") {
      if (body.create && (body.create.status ?? LIVE) === LIVE) {
        const ag = String(body.create.adGroup ?? "");
        const camp = isTemp(ag) ? campaignOfAdGroup(ag) : campaignOfAdGroup(ag);
        if (campaignIsLive(camp)) {
          body.create.status = "PAUSED";
          notes.push("A new ad is in a running campaign, so it will be created paused.");
        }
      }
      if (body.update?.status === LIVE && campaignIsLive(campaignOfAdGroup(adGroupOfAd(String(body.update.resourceName ?? ""))))) {
        throw new GuardError("Refused: switching on an ad inside a running campaign would make it go live. Do that yourself.");
      }
    }
  });

  return { operations: ops as Record<string, any>[], notes, removes, dailyBudgets };
}

export async function googleApplyChanges(
  creds: GoogleAdsCredentials,
  rawCustomerId: string,
  plan: GoogleChangePlan,
  opts: { validateOnly?: boolean; partialFailure?: boolean }
) {
  const cid = customer(rawCustomerId);
  const res = await googleCall<any>(creds, `customers/${cid}/googleAds:mutate`, {
    mutateOperations: plan.operations,
    validateOnly: Boolean(opts.validateOnly),
    partialFailure: Boolean(opts.partialFailure),
    responseContentType: "RESOURCE_NAME_ONLY",
  });
  const results = (res?.mutateOperationResponses ?? []).map((r: any) => {
    const v = r && Object.values(r)[0];
    return (v as any)?.resourceName ?? null;
  });
  return { validateOnly: Boolean(opts.validateOnly), results, partialFailureError: res?.partialFailureError?.message ?? null };
}

// ─────────────────────────────── Meta Ads ───────────────────────────────

const META_GRAPH = `https://graph.facebook.com/${(process.env.META_GRAPH_VERSION || "v23.0").trim()}`;
const META_ACTIVE = "ACTIVE";

/** Meta wants nested values (targeting, creatives…) as JSON strings in form posts. */
function metaParams(params: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params ?? {})) {
    if (v === undefined || v === null) continue;
    out[k] = typeof v === "string" ? v : JSON.stringify(v);
  }
  return out;
}

function cleanPath(path: string): string {
  const p = String(path || "").trim().replace(/^\/+/, "").replace(/^https?:\/\/graph\.facebook\.com\/v[\d.]+\//, "");
  if (!p || p.includes("..") || /[?#\s]/.test(p)) throw new GuardError("Give a Graph API path like 'act_123/campaigns' or '120200000000000'.");
  return p;
}

export async function metaRead(token: string, path: string, params?: Record<string, unknown>) {
  return metaRequest<unknown>(token, cleanPath(path), metaParams(params), "GET");
}

const META_CREATE_EDGES = new Set([
  "campaigns",
  "adsets",
  "ads",
  "adcreatives",
  "adimages",
  "advideos",
  "customaudiences",
  "saved_audiences",
  "adlabels",
]);

type MetaObject = { id: string; type: string; accountId: string | null; status?: string; campaignStatus?: string };

async function metaObject(token: string, id: string): Promise<MetaObject> {
  const meta = await metaRequest<any>(token, id, { metadata: "1", fields: "id" });
  const type = String(meta?.metadata?.type ?? "");
  const fields: Record<string, string> = {
    campaign: "account_id,status",
    adset: "account_id,status,campaign{status}",
    ad: "account_id,status,campaign{status}",
    adcreative: "account_id",
    customaudience: "account_id",
  };
  if (!fields[type]) return { id, type, accountId: null };
  const o = await metaRequest<any>(token, id, { fields: fields[type]! });
  return {
    id,
    type,
    accountId: o.account_id ? String(o.account_id).replace(/\D/g, "") : null,
    status: o.status,
    campaignStatus: type === "campaign" ? o.status : o.campaign?.status,
  };
}

async function campaignStatusOf(token: string, campaignId: string): Promise<string | undefined> {
  const o = await metaRequest<any>(token, campaignId, { fields: "status" });
  return o?.status;
}

export interface MetaWritePlan {
  method: "POST" | "DELETE";
  path: string;
  params: Record<string, string>;
  notes: string[];
  isRemove: boolean;
  /** Daily budget implied by this request, in the account's currency (Meta takes minor units). */
  dailyBudget: number | null;
  lifetimeBudget: number | null;
}

/**
 * Check (and where needed adjust) one Meta write so it can't make a campaign go live.
 * `accountIds` are the ad accounts (digits) linked to this client; writes elsewhere are refused.
 */
export async function planMetaWrite(
  token: string,
  accountIds: string[],
  method: string,
  rawPath: string,
  rawParams: Record<string, unknown> | undefined
): Promise<MetaWritePlan> {
  const m = method === "DELETE" ? "DELETE" : method === "POST" ? "POST" : null;
  if (!m) throw new GuardError("method must be POST (create / update) or DELETE.");
  const path = cleanPath(rawPath);
  const params = metaParams(rawParams);
  const notes: string[] = [];
  const parts = path.split("/");
  const ownAccount = (digits: string | null) => Boolean(digits && accountIds.includes(digits));
  const budget = (k: string) => (params[k] !== undefined ? Number(params[k]) / 100 : null);
  const plan = (extra: Partial<MetaWritePlan> = {}): MetaWritePlan => ({
    method: m,
    path,
    params,
    notes,
    isRemove: m === "DELETE",
    dailyBudget: budget("daily_budget"),
    lifetimeBudget: budget("lifetime_budget"),
    ...extra,
  });
  const wantsActive = () => (params.status ?? META_ACTIVE) === META_ACTIVE; // Meta's default for new objects is ACTIVE

  // Create under an ad account: act_<id>/<edge>
  if (parts.length === 2 && /^act_\d+$/.test(parts[0]!)) {
    if (m !== "POST") throw new GuardError("Use DELETE on the object's own ID.");
    const acct = parts[0]!.slice(4);
    if (!ownAccount(acct)) throw new GuardError("That ad account isn't linked to this client.");
    const edge = parts[1]!;
    if (!META_CREATE_EDGES.has(edge)) throw new GuardError(`Creating "${edge}" is not allowed here.`);
    if (edge === "campaigns" && params.status !== "PAUSED") {
      params.status = "PAUSED";
      notes.push("The campaign will be created paused.");
    }
    if (edge === "adsets" && wantsActive()) {
      const s = params.campaign_id ? await campaignStatusOf(token, params.campaign_id) : undefined;
      if (s !== "PAUSED") {
        params.status = "PAUSED";
        notes.push("The ad set is in a running campaign, so it will be created paused.");
      }
    }
    if (edge === "ads" && wantsActive()) {
      const adset = params.adset_id ? await metaRequest<any>(token, params.adset_id, { fields: "campaign{status}" }) : null;
      if (adset?.campaign?.status !== "PAUSED") {
        params.status = "PAUSED";
        notes.push("The ad is in a running campaign, so it will be created paused.");
      }
    }
    return plan();
  }

  // An object, or an edge of an object: <id> or <id>/<edge>
  if (!/^\d+$/.test(parts[0]!) || parts.length > 2) throw new GuardError("Unsupported path for changes.");
  const obj = await metaObject(token, parts[0]!);

  if (parts.length === 2) {
    const edge = parts[1]!;
    if (m !== "POST") throw new GuardError("DELETE works on an object's own ID only.");
    if (edge === "leadgen_forms") {
      if (obj.type !== "page") throw new GuardError("Lead forms are created on a Facebook Page ID.");
      return plan();
    }
    if (!ownAccount(obj.accountId)) throw new GuardError("That object isn't in an ad account linked to this client.");
    if (edge === "copies") {
      if (params.status_option !== "PAUSED") {
        params.status_option = "PAUSED";
        notes.push("The copy will be created paused.");
      }
      return plan();
    }
    if (edge === "adlabels") return plan();
    throw new GuardError(`Changing "${edge}" is not allowed here.`);
  }

  // Update or delete the object itself.
  if (["campaign", "adset", "ad", "adcreative", "customaudience"].includes(obj.type)) {
    if (!ownAccount(obj.accountId)) throw new GuardError("That object isn't in an ad account linked to this client.");
  } else if (obj.type !== "leadgen_form") {
    throw new GuardError(`Changing a "${obj.type || "unknown"}" object is not allowed here.`);
  }
  if (m === "DELETE") return plan();

  const turningOn = params.status === META_ACTIVE;
  if (obj.type === "campaign" && turningOn) {
    throw new GuardError("Refused: switching a campaign on is done by you in Meta Ads Manager, not by Claude.");
  }
  if ((obj.type === "adset" || obj.type === "ad") && turningOn && obj.campaignStatus !== "PAUSED") {
    throw new GuardError(`Refused: switching on an ${obj.type === "ad" ? "ad" : "ad set"} inside a running campaign would make it go live. Do that yourself.`);
  }
  if (obj.type === "adset" && (params.start_time !== undefined || params.end_time !== undefined) && obj.campaignStatus === META_ACTIVE && obj.status === META_ACTIVE) {
    throw new GuardError("Refused: changing the start or end time of a running ad set could start it again. Pause it first, or change it yourself.");
  }
  return plan();
}

export async function metaApplyWrite(token: string, p: MetaWritePlan) {
  if (p.method === "POST") return metaRequest<unknown>(token, p.path, p.params, "POST");
  const res = await fetch(`${META_GRAPH}/${p.path}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30_000),
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok || body?.error) throw new Error(body?.error?.message || `Meta request failed (${res.status}).`);
  return body;
}

// ─────────────────────────────── Images ───────────────────────────────

function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:");
}

/** Download a public image (https only, no private / internal addresses, max 20 MB). */
export async function fetchPublicImage(rawUrl: string): Promise<{ mimeType: string; data: Buffer }> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new GuardError("image_url is not a valid address.");
  }
  if (url.protocol !== "https:") throw new GuardError("image_url must start with https://");
  const addrs = await dns.lookup(url.hostname, { all: true }).catch(() => []);
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new GuardError("That image address can't be used.");
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Could not download the image (${res.status}).`);
  const mimeType = (res.headers.get("content-type") || "").split(";")[0]!.trim();
  if (!mimeType.startsWith("image/")) throw new GuardError("That address is not an image.");
  const data = Buffer.from(await res.arrayBuffer());
  if (data.length > 20 * 1024 * 1024) throw new GuardError("That image is larger than 20 MB.");
  return { mimeType, data };
}

export async function googleUploadImage(creds: GoogleAdsCredentials, rawCustomerId: string, name: string, data: Buffer) {
  const cid = customer(rawCustomerId);
  const res = await googleCall<any>(creds, `customers/${cid}/googleAds:mutate`, {
    mutateOperations: [{ assetOperation: { create: { name, type: "IMAGE", imageAsset: { data: data.toString("base64") } } } }],
  });
  return { assetResourceName: res?.mutateOperationResponses?.[0]?.assetResult?.resourceName ?? null };
}

export async function metaUploadImage(token: string, accountId: string, name: string, data: Buffer) {
  const res = await metaRequest<any>(token, `act_${accountId}/adimages`, { bytes: data.toString("base64"), name }, "POST");
  const first = res?.images ? Object.values(res.images)[0] : null;
  return { imageHash: (first as any)?.hash ?? null, url: (first as any)?.url ?? null };
}

// ─────────────────────────────── Analytics / Search Console ───────────────────────────────

export async function ga4Report(client: OAuth2Client, propertyId: string, request: Record<string, unknown>) {
  const id = propertyId.replace(/\D/g, "");
  const res = await client.request<unknown>({ url: `https://analyticsdata.googleapis.com/v1beta/properties/${id}:runReport`, method: "POST", data: request });
  return res.data;
}

export async function gscQuery(client: OAuth2Client, siteUrl: string, request: Record<string, unknown>) {
  const res = await client.request<unknown>({
    url: `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
    method: "POST",
    data: request,
  });
  return res.data;
}
