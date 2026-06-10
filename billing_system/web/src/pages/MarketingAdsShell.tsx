import React from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { Link as LinkIcon, Refresh } from "@mui/icons-material";

/**
 * Shared "rough shell" for the paid-ads Marketing tabs (Meta Ads, Google Ads).
 *
 * Mirrors the SEO tab's layout — connection panel, money KPI cards, campaign table —
 * but the live data wiring is intentionally not connected yet. Once an API access
 * token is added for the platform, the placeholder state here gets swapped for real
 * data from a `/<platform>/summary` endpoint (same shape as the SEO summary).
 */

export type AdsCredentialField = {
  key: string;
  label: string;
  placeholder: string;
};

export type MarketingAdsShellProps = {
  /** Tab title, e.g. "Meta Ads". */
  title: string;
  /** Platform display name used in body copy, e.g. "Meta" or "Google Ads". */
  platform: string;
  /** Header icon. */
  icon: React.ReactNode;
  /** One-line description under the title. */
  intro: string;
  /** Inputs the operator will fill once they have API access (Account ID, token, …). */
  credentialFields: AdsCredentialField[];
  /** External "where do I get this" link. */
  helpUrl: string;
  helpLabel: string;
};

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <Card sx={{ flex: 1, minWidth: 160 }}>
      <CardContent>
        <Typography variant="overline" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="h4" fontWeight={700} sx={{ mt: 0.5 }}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  );
}

export default function MarketingAdsShell({
  title,
  platform,
  icon,
  intro,
  credentialFields,
  helpUrl,
  helpLabel,
}: MarketingAdsShellProps) {
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [notice, setNotice] = React.useState<string | null>(null);

  const setField = (key: string, v: string) =>
    setValues((prev) => ({ ...prev, [key]: v }));

  const onConnect = () => {
    setNotice(
      `Almost there — once your ${platform} API access token is added, this Connect button goes live and your real numbers load here. We're gathering the tokens for all channels together.`
    );
  };

  const dash = "—";

  return (
    <Box>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.5 }}>
        {icon}
        <Typography variant="h4" fontWeight={700}>
          {title}
        </Typography>
        <Chip size="small" label="Not connected yet" sx={{ ml: 1 }} />
        <Box sx={{ flex: 1 }} />
        <Button size="small" startIcon={<Refresh />} disabled>
          Refresh
        </Button>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {intro} Leads that arrive from {platform} are worked in your CRM pipeline as usual.
      </Typography>

      {notice && (
        <Alert severity="info" sx={{ mb: 2 }} onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {/* Connection panel */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
            <LinkIcon color="primary" />
            <Typography variant="subtitle1" fontWeight={700}>
              Connect {title}
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Add your {platform} access details below. We'll switch this on once the API
            token is in place — that's the next step.
          </Typography>

          <Stack spacing={1.5} sx={{ mb: 2 }}>
            {credentialFields.map((f) => (
              <TextField
                key={f.key}
                size="small"
                fullWidth
                label={f.label}
                placeholder={f.placeholder}
                value={values[f.key] ?? ""}
                onChange={(e) => setField(f.key, e.target.value)}
              />
            ))}
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center">
            <Button variant="contained" startIcon={<LinkIcon />} onClick={onConnect}>
              Connect
            </Button>
            <Link href={helpUrl} target="_blank" rel="noopener" variant="caption">
              {helpLabel}
            </Link>
          </Stack>
        </CardContent>
      </Card>

      {/* Money KPI row */}
      <Stack direction="row" spacing={2} sx={{ mb: 3, flexWrap: "wrap", gap: 2 }}>
        <Kpi label="Spend" value={dash} />
        <Kpi label="Leads" value={dash} />
        <Kpi label="Cost per lead" value={dash} />
        <Kpi label="Return (ROAS)" value={dash} />
      </Stack>

      {/* Campaign breakdown */}
      <Card>
        <CardContent>
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>
            By campaign
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Spend and return for each {platform} campaign, so you can see what's working.
          </Typography>
          <Divider sx={{ mb: 1 }} />
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Campaign</TableCell>
                <TableCell align="right">Spend</TableCell>
                <TableCell align="right">Leads</TableCell>
                <TableCell align="right">Cost / lead</TableCell>
                <TableCell align="right">Return</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                    Connect {title} to see your campaigns here.
                  </Typography>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </Box>
  );
}
