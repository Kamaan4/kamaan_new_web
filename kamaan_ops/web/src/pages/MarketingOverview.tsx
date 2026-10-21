import React from "react";
import { Box, Typography, Card, CardContent, Stack, Chip } from "@mui/material";
import { Campaign, TrendingUp, Insights } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { csApi, googleAdsApi } from "../utils/api";

type ChipState = "loading" | "connected" | "disconnected" | "not-connected";

function StatusChip({ state }: { state: ChipState }) {
  if (state === "loading") return <Chip size="small" label="Checking…" />;
  if (state === "connected") return <Chip size="small" color="success" label="Connected" />;
  if (state === "disconnected") return <Chip size="small" color="error" label="Disconnected" />;
  return <Chip size="small" label="Not connected" />;
}

export default function MarketingOverview() {
  const navigate = useNavigate();
  const [metaState, setMetaState] = React.useState<ChipState>("loading");
  const [adsState, setAdsState] = React.useState<ChipState>("loading");

  React.useEffect(() => {
    googleAdsApi
      .connection()
      .then((c) => {
        if (c.connected) setAdsState("connected");
        else if (c.status === "ERROR") setAdsState("disconnected");
        else setAdsState("not-connected");
      })
      .catch(() => setAdsState("not-connected"));

    csApi
      .settings()
      .then((s) => {
        if (s.meta.connected) setMetaState("connected");
        else if (s.meta.lastError) setMetaState("disconnected");
        else setMetaState("not-connected");
      })
      .catch(() => setMetaState("not-connected"));
  }, []);

  return (
    <Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        Marketing
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Your agency's growth — the channels that bring in business. Leads themselves live in your
        CRM pipeline; this is where you track where they come from and what each channel earns.
      </Typography>

      <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
        <Card
          sx={{ flex: 1, cursor: "pointer" }}
          onClick={() => navigate("/app/marketing/seo")}
        >
          <CardContent sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
            <TrendingUp color="primary" sx={{ fontSize: 36 }} />
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>
                SEO
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Rankings, clicks, and the keywords you're tracking.
              </Typography>
            </Box>
          </CardContent>
        </Card>

        <Card
          sx={{ flex: 1, cursor: "pointer" }}
          onClick={() => navigate("/app/marketing/meta")}
        >
          <CardContent sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
            <Campaign color="primary" sx={{ fontSize: 36 }} />
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle1" fontWeight={700}>
                  Meta Ads
                </Typography>
                <StatusChip state={metaState} />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                Facebook & Instagram spend, results, and return.
              </Typography>
            </Box>
          </CardContent>
        </Card>

        <Card
          sx={{ flex: 1, cursor: "pointer" }}
          onClick={() => navigate("/app/marketing/google-ads")}
        >
          <CardContent sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
            <Insights color="primary" sx={{ fontSize: 36 }} />
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle1" fontWeight={700}>
                  Google Ads
                </Typography>
                <StatusChip state={adsState} />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                Paid-search spend, conversions, and return.
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Stack>
    </Box>
  );
}
