import React from "react";
import { Box, Typography, Card, CardContent, Stack, Chip } from "@mui/material";
import { Campaign, TrendingUp, Insights } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";

export default function MarketingOverview() {
  const navigate = useNavigate();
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
                <Chip size="small" label="Not connected" />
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
                <Chip size="small" label="Not connected" />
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
