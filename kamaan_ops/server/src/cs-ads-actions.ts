import { OAuth2Client } from "google-auth-library";
import { normalizeCustomerId, rememberDeadAdsLogin, search, type GoogleAdsCredentials } from "./google-ads-api";
import { metaRequest, normalizeAdAccountId } from "./cs-sources";

/**
 * Client services — the only code that CHANGES a client's ad accounts.
 * Called through Claude, never from the dashboard screens. Rules enforced by the
 * caller (cs-routes): changes must be switched on in Settings, every change is
 * checked against the client's spending cap and written to the Activity log.
 * New campaigns are always created paused.
 */

const ADS_API = `https://googleads.googleapis.com/${(process.env.GOOGLE_ADS_API_VERSION || "v25").trim()}`;

async function googleMutate(creds: GoogleAdsCredentials, customerId: string, resource: string, operations: unknown[]): Promise<any> {
  const client = new OAuth2Client({ clientId: creds.clientId, clientSecret: creds.clientSecret });
  client.setCredentials({ refresh_token: creds.refreshToken });
  try {
    const res = await client.request<any>({
      url: `${ADS_API}/customers/${customerId}/${resource}:mutate`,
      method: "POST",
      headers: { "developer-token": creds.developerToken, "login-customer-id": creds.managerCustomerId },
      data: { operations },
    });
    return res.data;
  } catch (err: any) {
    await rememberDeadAdsLogin(creds, err);
    const apiError = err?.response?.data?.error;
    const detail = apiError?.details?.[0]?.errors?.[0]?.message;
    throw new Error(detail || apiError?.message || err?.message || "Google Ads refused the change.");
  }
}

function customer(raw: string): string {
  const id = normalizeCustomerId(raw);
  if (!id) throw new Error("The Google Ads customer ID should be 10 digits.");
  return id;
}
const digits = (raw: string, what: string) => {
  const id = String(raw).replace(/\D/g, "");
  if (!id) throw new Error(`${what} ID is missing.`);
  return id;
};

export async function googleSetCampaignStatus(creds: GoogleAdsCredentials, rawCustomerId: string, campaignId: string, running: boolean) {
  const cid = customer(rawCustomerId);
  const id = digits(campaignId, "Campaign");
  await googleMutate(creds, cid, "campaigns", [
    { update: { resourceName: `customers/${cid}/campaigns/${id}`, status: running ? "ENABLED" : "PAUSED" }, updateMask: "status" },
  ]);
}

/** Returns the previous daily budget so the change can be logged as old → new. */
export async function googleSetDailyBudget(creds: GoogleAdsCredentials, rawCustomerId: string, campaignId: string, dailyBudget: number) {
  const cid = customer(rawCustomerId);
  const id = digits(campaignId, "Campaign");
  type Row = { campaign?: { campaignBudget?: string }; campaignBudget?: { amountMicros?: string } };
  const rows = await search<Row>(creds, cid, `SELECT campaign.campaign_budget, campaign_budget.amount_micros FROM campaign WHERE campaign.id = ${id}`);
  const budgetResource = rows[0]?.campaign?.campaignBudget;
  if (!budgetResource) throw new Error("That campaign was not found in this account.");
  const previous = Number(rows[0]?.campaignBudget?.amountMicros ?? 0) / 1_000_000;
  await googleMutate(creds, cid, "campaignBudgets", [
    { update: { resourceName: budgetResource, amountMicros: String(Math.round(dailyBudget * 1_000_000)) }, updateMask: "amount_micros" },
  ]);
  return { previous };
}

/** Creates a paused Search campaign with its own daily budget. Ad groups, keywords and ads are added afterwards. */
export async function googleCreateCampaign(creds: GoogleAdsCredentials, rawCustomerId: string, name: string, dailyBudget: number) {
  const cid = customer(rawCustomerId);
  const budget = await googleMutate(creds, cid, "campaignBudgets", [
    { create: { name: `${name} budget ${Date.now()}`, amountMicros: String(Math.round(dailyBudget * 1_000_000)), deliveryMethod: "STANDARD", explicitlyShared: false } },
  ]);
  const budgetResource = budget?.results?.[0]?.resourceName;
  if (!budgetResource) throw new Error("Google Ads did not return the new budget.");
  const created = await googleMutate(creds, cid, "campaigns", [
    {
      create: {
        name,
        status: "PAUSED",
        advertisingChannelType: "SEARCH",
        campaignBudget: budgetResource,
        manualCpc: {},
        networkSettings: { targetGoogleSearch: true, targetSearchNetwork: false, targetContentNetwork: false, targetPartnerSearchNetwork: false },
        containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
      },
    },
  ]);
  const resourceName: string = created?.results?.[0]?.resourceName ?? "";
  return { campaignId: resourceName.split("/").pop() ?? "" };
}

export async function metaSetCampaignStatus(token: string, campaignId: string, running: boolean) {
  await metaRequest(token, digits(campaignId, "Campaign"), { status: running ? "ACTIVE" : "PAUSED" }, "POST");
}

/** Sets a campaign's daily budget (campaign-level budgets). Meta takes the amount in the account's smallest unit, e.g. cents. */
export async function metaSetDailyBudget(token: string, campaignId: string, dailyBudget: number) {
  const id = digits(campaignId, "Campaign");
  const before = await metaRequest<{ daily_budget?: string }>(token, id, { fields: "daily_budget" });
  if (before.daily_budget === undefined) {
    throw new Error("This campaign's budget is set on its ad sets, not on the campaign, so it can't be changed here yet.");
  }
  await metaRequest(token, id, { daily_budget: String(Math.round(dailyBudget * 100)) }, "POST");
  return { previous: Number(before.daily_budget) / 100 };
}

const META_OBJECTIVES = ["OUTCOME_LEADS", "OUTCOME_TRAFFIC", "OUTCOME_AWARENESS", "OUTCOME_ENGAGEMENT", "OUTCOME_SALES"];

/** Creates a paused campaign with a campaign-level daily budget. Ad sets and ads are added afterwards. */
export async function metaCreateCampaign(token: string, rawAccountId: string, name: string, dailyBudget: number, objective: string) {
  if (!META_OBJECTIVES.includes(objective)) throw new Error(`Objective must be one of: ${META_OBJECTIVES.join(", ")}.`);
  const created = await metaRequest<{ id?: string }>(
    token,
    `${normalizeAdAccountId(rawAccountId)}/campaigns`,
    { name, objective, status: "PAUSED", special_ad_categories: "[]", daily_budget: String(Math.round(dailyBudget * 100)), bid_strategy: "LOWEST_COST_WITHOUT_CAP" },
    "POST"
  );
  return { campaignId: created.id ?? "" };
}
