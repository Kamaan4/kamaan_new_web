import { normalizeCustomerId, search, type GoogleAdsCredentials } from "./google-ads-api";

/**
 * Client services — read-only Google Ads health check, used by Claude to answer
 * "why is this campaign getting so few impressions?". Pulls Google's own
 * diagnosis: impression share and what it was lost to (budget vs. ad rank),
 * campaign / ad group / keyword / ad status with Google's reasons, quality
 * scores, first-page bid estimates, targeting (locations, schedule) and the
 * searches that actually triggered the ads.
 *
 * Each part is fetched separately, so one refused query (e.g. a field Google
 * renamed) is reported in `errors` instead of failing the whole check.
 */

const fromMicros = (v: unknown) => (v === undefined || v === null ? null : Math.round(Number(v) / 10_000) / 100);
const num = (v: unknown) => (v === undefined || v === null ? null : Number(v));
const pct = (v: unknown) => (v === undefined || v === null ? null : Math.round(Number(v) * 1000) / 10);

type Row = Record<string, any>;

export async function googleDiagnostics(creds: GoogleAdsCredentials, rawCustomerId: string) {
  const cid = normalizeCustomerId(rawCustomerId);
  if (!cid) throw new Error("The Google Ads customer ID should be 10 digits.");

  const errors: { part: string; message: string }[] = [];
  const run = async (part: string, query: string): Promise<Row[]> => {
    try {
      return await search<Row>(creds, cid, query);
    } catch (err: any) {
      errors.push({ part, message: err?.message || String(err) });
      return [];
    }
  };

  const [campaignRows, campaignMetricRows, dailyRows, adGroupRows, keywordRows, keywordMetricRows, adRows, searchTermRows, criterionRows] =
    await Promise.all([
      run(
        "campaigns",
        "SELECT campaign.id, campaign.name, campaign.status, campaign.serving_status, campaign.primary_status, " +
          "campaign.primary_status_reasons, campaign.advertising_channel_type, campaign.bidding_strategy_type, " +
          "campaign.target_cpa.target_cpa_micros, campaign.maximize_conversions.target_cpa_micros, " +
          "campaign.target_spend.cpc_bid_ceiling_micros, campaign.network_settings.target_google_search, " +
          "campaign.network_settings.target_search_network, campaign.network_settings.target_content_network, " +
          "campaign.geo_target_type_setting.positive_geo_target_type, campaign.start_date, campaign.end_date, " +
          "campaign_budget.amount_micros, campaign_budget.delivery_method " +
          "FROM campaign WHERE campaign.status != 'REMOVED'"
      ),
      run(
        "campaign impression share",
        "SELECT campaign.id, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions, " +
          "metrics.average_cpc, metrics.search_impression_share, metrics.search_budget_lost_impression_share, " +
          "metrics.search_rank_lost_impression_share, metrics.search_top_impression_share, " +
          "metrics.search_absolute_top_impression_share " +
          "FROM campaign WHERE campaign.status != 'REMOVED' AND segments.date DURING LAST_30_DAYS"
      ),
      run(
        "daily",
        "SELECT segments.date, metrics.impressions, metrics.clicks, metrics.cost_micros FROM customer WHERE segments.date DURING LAST_14_DAYS"
      ),
      run(
        "ad groups",
        "SELECT campaign.name, ad_group.id, ad_group.name, ad_group.status, ad_group.primary_status, " +
          "ad_group.primary_status_reasons, ad_group.cpc_bid_micros FROM ad_group WHERE ad_group.status != 'REMOVED'"
      ),
      run(
        "keywords",
        "SELECT ad_group.id, ad_group.name, ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, " +
          "ad_group_criterion.keyword.match_type, ad_group_criterion.negative, ad_group_criterion.status, " +
          "ad_group_criterion.approval_status, ad_group_criterion.primary_status, ad_group_criterion.primary_status_reasons, " +
          "ad_group_criterion.system_serving_status, ad_group_criterion.quality_info.quality_score, " +
          "ad_group_criterion.quality_info.search_predicted_ctr, ad_group_criterion.quality_info.creative_quality_score, " +
          "ad_group_criterion.quality_info.post_click_quality_score, ad_group_criterion.position_estimates.first_page_cpc_micros, " +
          "ad_group_criterion.position_estimates.top_of_page_cpc_micros, ad_group_criterion.effective_cpc_bid_micros " +
          "FROM ad_group_criterion WHERE ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.status != 'REMOVED'"
      ),
      run(
        "keyword results",
        "SELECT ad_group.id, ad_group_criterion.criterion_id, metrics.impressions, metrics.clicks, metrics.cost_micros, " +
          "metrics.conversions FROM keyword_view WHERE segments.date DURING LAST_30_DAYS"
      ),
      run(
        "ads",
        "SELECT ad_group.name, ad_group_ad.ad.id, ad_group_ad.status, ad_group_ad.primary_status, " +
          "ad_group_ad.primary_status_reasons, ad_group_ad.policy_summary.approval_status, " +
          "ad_group_ad.policy_summary.review_status, ad_group_ad.ad_strength, ad_group_ad.ad.final_urls " +
          "FROM ad_group_ad WHERE ad_group_ad.status != 'REMOVED'"
      ),
      run(
        "search terms",
        "SELECT search_term_view.search_term, search_term_view.status, metrics.impressions, metrics.clicks, " +
          "metrics.cost_micros, metrics.conversions FROM search_term_view WHERE segments.date DURING LAST_30_DAYS " +
          "ORDER BY metrics.impressions DESC LIMIT 30"
      ),
      run(
        "targeting",
        "SELECT campaign.name, campaign_criterion.type, campaign_criterion.negative, " +
          "campaign_criterion.location.geo_target_constant, campaign_criterion.proximity.radius, " +
          "campaign_criterion.proximity.radius_units, campaign_criterion.proximity.address.city_name, " +
          "campaign_criterion.proximity.address.postal_code, campaign_criterion.ad_schedule.day_of_week, " +
          "campaign_criterion.ad_schedule.start_hour, campaign_criterion.ad_schedule.end_hour, " +
          "campaign_criterion.bid_modifier FROM campaign_criterion " +
          "WHERE campaign_criterion.type IN ('LOCATION', 'PROXIMITY', 'AD_SCHEDULE')"
      ),
    ]);

  // Location IDs → readable names.
  const geoIds = [...new Set(criterionRows.map((r) => r.campaignCriterion?.location?.geoTargetConstant).filter(Boolean))] as string[];
  const geoNames = new Map<string, string>();
  if (geoIds.length) {
    const list = geoIds.map((g) => `'${g.replace(/[^\w/]/g, "")}'`).join(", ");
    const rows = await run(
      "location names",
      `SELECT geo_target_constant.resource_name, geo_target_constant.canonical_name FROM geo_target_constant WHERE geo_target_constant.resource_name IN (${list})`
    );
    for (const r of rows) geoNames.set(r.geoTargetConstant?.resourceName, r.geoTargetConstant?.canonicalName);
  }

  const metricsByCampaign = new Map(campaignMetricRows.map((r) => [String(r.campaign?.id), r.metrics || {}]));
  const campaigns = campaignRows.map((r) => {
    const c = r.campaign || {};
    const m: Row = metricsByCampaign.get(String(c.id)) || {};
    return {
      id: String(c.id ?? ""),
      name: c.name,
      status: c.status,
      servingStatus: c.servingStatus,
      googleStatus: c.primaryStatus,
      googleStatusReasons: c.primaryStatusReasons || [],
      type: c.advertisingChannelType,
      bidding: c.biddingStrategyType,
      targetCpa: fromMicros(c.targetCpa?.targetCpaMicros ?? c.maximizeConversions?.targetCpaMicros),
      maxCpcLimit: fromMicros(c.targetSpend?.cpcBidCeilingMicros),
      dailyBudget: fromMicros(r.campaignBudget?.amountMicros),
      budgetDelivery: r.campaignBudget?.deliveryMethod,
      networks: {
        googleSearch: c.networkSettings?.targetGoogleSearch ?? null,
        searchPartners: c.networkSettings?.targetSearchNetwork ?? null,
        display: c.networkSettings?.targetContentNetwork ?? null,
      },
      locationOption: c.geoTargetTypeSetting?.positiveGeoTargetType,
      startDate: c.startDate,
      endDate: c.endDate,
      last30Days: {
        impressions: num(m.impressions) ?? 0,
        clicks: num(m.clicks) ?? 0,
        spend: fromMicros(m.costMicros) ?? 0,
        conversions: num(m.conversions) ?? 0,
        avgCpc: fromMicros(m.averageCpc),
        impressionSharePct: pct(m.searchImpressionShare),
        lostToBudgetPct: pct(m.searchBudgetLostImpressionShare),
        lostToAdRankPct: pct(m.searchRankLostImpressionShare),
        topOfPagePct: pct(m.searchTopImpressionShare),
        absoluteTopPct: pct(m.searchAbsoluteTopImpressionShare),
      },
    };
  });

  const keywordMetrics = new Map(
    keywordMetricRows.map((r) => [`${r.adGroup?.id}:${r.adGroupCriterion?.criterionId}`, r.metrics || {}])
  );
  const keywords = keywordRows.map((r) => {
    const k = r.adGroupCriterion || {};
    const q = k.qualityInfo || {};
    const m: Row = keywordMetrics.get(`${r.adGroup?.id}:${k.criterionId}`) || {};
    return {
      adGroup: r.adGroup?.name,
      text: k.keyword?.text,
      matchType: k.keyword?.matchType,
      negative: Boolean(k.negative),
      status: k.status,
      approval: k.approvalStatus,
      googleStatus: k.primaryStatus,
      googleStatusReasons: k.primaryStatusReasons || [],
      servingStatus: k.systemServingStatus,
      qualityScore: num(q.qualityScore),
      expectedCtr: q.searchPredictedCtr,
      adRelevance: q.creativeQualityScore,
      landingPage: q.postClickQualityScore,
      bid: fromMicros(k.effectiveCpcBidMicros),
      firstPageBid: fromMicros(k.positionEstimates?.firstPageCpcMicros),
      topOfPageBid: fromMicros(k.positionEstimates?.topOfPageCpcMicros),
      last30Days: {
        impressions: num(m.impressions) ?? 0,
        clicks: num(m.clicks) ?? 0,
        spend: fromMicros(m.costMicros) ?? 0,
        conversions: num(m.conversions) ?? 0,
      },
    };
  });

  return {
    customerId: cid,
    checkedAt: new Date().toISOString(),
    campaigns,
    last14Days: dailyRows
      .map((r) => ({
        date: r.segments?.date,
        impressions: num(r.metrics?.impressions) ?? 0,
        clicks: num(r.metrics?.clicks) ?? 0,
        spend: fromMicros(r.metrics?.costMicros) ?? 0,
      }))
      .sort((a, b) => String(a.date).localeCompare(String(b.date))),
    adGroups: adGroupRows.map((r) => ({
      campaign: r.campaign?.name,
      name: r.adGroup?.name,
      status: r.adGroup?.status,
      googleStatus: r.adGroup?.primaryStatus,
      googleStatusReasons: r.adGroup?.primaryStatusReasons || [],
      defaultBid: fromMicros(r.adGroup?.cpcBidMicros),
    })),
    keywords,
    ads: adRows.map((r) => ({
      adGroup: r.adGroup?.name,
      id: String(r.adGroupAd?.ad?.id ?? ""),
      status: r.adGroupAd?.status,
      googleStatus: r.adGroupAd?.primaryStatus,
      googleStatusReasons: r.adGroupAd?.primaryStatusReasons || [],
      approval: r.adGroupAd?.policySummary?.approvalStatus,
      review: r.adGroupAd?.policySummary?.reviewStatus,
      adStrength: r.adGroupAd?.adStrength,
      finalUrls: r.adGroupAd?.ad?.finalUrls || [],
    })),
    searchTerms: searchTermRows.map((r) => ({
      term: r.searchTermView?.searchTerm,
      status: r.searchTermView?.status,
      impressions: num(r.metrics?.impressions) ?? 0,
      clicks: num(r.metrics?.clicks) ?? 0,
      spend: fromMicros(r.metrics?.costMicros) ?? 0,
      conversions: num(r.metrics?.conversions) ?? 0,
    })),
    targeting: criterionRows.map((r) => {
      const cc = r.campaignCriterion || {};
      const geo = cc.location?.geoTargetConstant;
      return {
        campaign: r.campaign?.name,
        type: cc.type,
        excluded: Boolean(cc.negative),
        location: geo ? geoNames.get(geo) || geo : undefined,
        radius: cc.proximity
          ? `${cc.proximity.radius ?? ""} ${cc.proximity.radiusUnits ?? ""} around ${
              cc.proximity.address?.cityName || cc.proximity.address?.postalCode || "a point"
            }`.trim()
          : undefined,
        schedule: cc.adSchedule
          ? `${cc.adSchedule.dayOfWeek} ${cc.adSchedule.startHour ?? 0}:00–${cc.adSchedule.endHour ?? 24}:00`
          : undefined,
        bidAdjustment: cc.bidModifier ?? undefined,
      };
    }),
    errors,
  };
}
