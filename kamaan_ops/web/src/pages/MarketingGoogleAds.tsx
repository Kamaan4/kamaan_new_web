import React from "react";
import { Insights } from "@mui/icons-material";
import MarketingAdsShell from "./MarketingAdsShell";

export default function MarketingGoogleAds() {
  return (
    <MarketingAdsShell
      title="Google Ads"
      platform="Google Ads"
      icon={<Insights color="primary" />}
      intro="Your paid-search advertising — what you spend, the leads it brings, and the return."
      credentialFields={[
        { key: "customerId", label: "Customer ID", placeholder: "123-456-7890" },
        { key: "developerToken", label: "Developer token", placeholder: "Paste your Google Ads developer token" },
        { key: "refreshToken", label: "Access / refresh token", placeholder: "Paste your OAuth token" },
      ]}
      helpUrl="https://ads.google.com/"
      helpLabel="Open Google Ads"
    />
  );
}
