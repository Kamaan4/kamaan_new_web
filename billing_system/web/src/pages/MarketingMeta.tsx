import React from "react";
import { Campaign } from "@mui/icons-material";
import MarketingAdsShell from "./MarketingAdsShell";

export default function MarketingMeta() {
  return (
    <MarketingAdsShell
      title="Meta Ads"
      platform="Meta"
      icon={<Campaign color="primary" />}
      intro="Your Facebook & Instagram advertising — what you spend, the leads it brings, and the return."
      credentialFields={[
        { key: "adAccountId", label: "Ad Account ID", placeholder: "act_1234567890" },
        { key: "accessToken", label: "Access token", placeholder: "Paste your Meta Marketing API token" },
      ]}
      helpUrl="https://business.facebook.com/"
      helpLabel="Open Meta Business Suite"
    />
  );
}
