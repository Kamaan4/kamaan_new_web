import React from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Card, CardContent, CircularProgress, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import { useAuth } from "../../context/AuthContext";
import { csApi, type CsSettings } from "../../utils/api";
import { StatusPill } from "../../components/StatusPill";
import { errorMessage } from "./sections";

const GOOGLE_RESULTS: Record<string, { severity: "success" | "warning" | "error"; text: string }> = {
  connected: { severity: "success", text: "Google is connected." },
  denied: { severity: "warning", text: "Google sign-in was cancelled." },
  failed: { severity: "error", text: "Google sign-in did not complete. Try again." },
};

/** Client services › Settings — the master connections every client shares, plus the Claude limits. */
export default function ClientServicesSettings() {
  const { user, hasPermission } = useAuth();
  const canManage = hasPermission("client_services.manage");
  const isOwner = user?.role === "OWNER";
  const [params] = useSearchParams();
  const googleResult = GOOGLE_RESULTS[params.get("google") || ""];
  const [settings, setSettings] = React.useState<CsSettings | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [metaToken, setMetaToken] = React.useState("");
  const [cap, setCap] = React.useState("");

  const apply = (s: CsSettings) => {
    setSettings(s);
    setCap(String(s.defaultAdSpendCapCents / 100));
  };

  React.useEffect(() => {
    csApi.settings().then(apply).catch((e: unknown) => setError(errorMessage(e, "Failed to load settings")));
  }, []);

  const run = async (work: () => Promise<CsSettings>, fallback: string) => {
    try {
      setBusy(true);
      setError(null);
      apply(await work());
    } catch (e: unknown) {
      setError(errorMessage(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  const signIn = async () => {
    try {
      setBusy(true);
      setError(null);
      const { url } = await csApi.startGoogleSignIn();
      window.location.assign(url);
    } catch (e: unknown) {
      setError(errorMessage(e, "Could not start Google sign-in"));
      setBusy(false);
    }
  };

  const saveCap = () => {
    const dollars = Number(cap);
    if (!Number.isFinite(dollars) || dollars < 0) return setError("Enter the cap as a number, e.g. 1000.");
    run(() => csApi.saveSettings({ defaultAdSpendCapCents: Math.round(dollars * 100) }), "Failed to save the cap");
  };

  if (!settings) {
    return error ? <Alert severity="error">{error}</Alert> : <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}><CircularProgress /></Box>;
  }

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" fontWeight={700}>Settings</Typography>
        <Typography color="text.secondary">Connections are made once here and shared by every client.</Typography>
      </Box>
      <Stack spacing={3}>
        {googleResult && <Alert severity={googleResult.severity}>{googleResult.text}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}

        <Card>
          <CardContent>
            <Stack direction="row" alignItems="center" gap={1.5} sx={{ mb: 1 }}>
              <Typography variant="h6" fontWeight={700}>Google</Typography>
              <StatusPill
                label={settings.google.connected ? "Connected" : settings.google.lastError ? "Disconnected" : "Not connected"}
                tone={settings.google.connected ? "green" : settings.google.lastError ? "red" : "neutral"}
              />
            </Stack>
            <Typography color="text.secondary" sx={{ maxWidth: 640 }}>
              One sign-in covers client files in Google Drive, Search Console and Analytics. Google Ads has its own
              connection under Agency → Marketing → Google Ads.
              {settings.google.email ? ` Signed in as ${settings.google.email}.` : ""}
            </Typography>
            {!settings.google.ready && (
              <Alert severity="info" sx={{ mt: 2 }}>
                Save your Google details under Agency → Marketing → Google Ads first. This sign-in reuses them.
              </Alert>
            )}
            {settings.google.lastError && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {settings.google.lastError}
              </Alert>
            )}
            {canManage && (
              <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
                <Button variant="contained" onClick={signIn} disabled={busy || !settings.google.ready}>
                  {settings.google.connected || settings.google.lastError ? "Sign in again" : "Sign in with Google"}
                </Button>
                {(settings.google.connected || settings.google.lastError) && (
                  <Button color="inherit" disabled={busy} onClick={() => window.confirm("Disconnect Google from Client services?") && run(csApi.disconnectGoogle, "Failed to disconnect")}>
                    Disconnect
                  </Button>
                )}
              </Stack>
            )}
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>
              Before signing in, enable “Google Drive API”, “Google Search Console API” and “Google Analytics Data API” in your Google Cloud project.
            </Typography>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Stack direction="row" alignItems="center" gap={1.5} sx={{ mb: 1 }}>
              <Typography variant="h6" fontWeight={700}>Meta</Typography>
              <StatusPill label={settings.meta.connected ? "Token saved" : "Not connected"} tone={settings.meta.connected ? "green" : "neutral"} />
            </Stack>
            <Typography color="text.secondary" sx={{ maxWidth: 640 }}>
              Paste the system-user access token from Meta Business Manager. It is stored encrypted and never shown again.
              For viewing it needs “ads_read” and “pages_read_engagement”; changing ads through Claude also needs “ads_management”.
            </Typography>
            {canManage && (
              <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ mt: 2 }} alignItems={{ md: "center" }}>
                <TextField
                  label={settings.meta.connected ? "Replace token" : "Access token"}
                  type="password"
                  value={metaToken}
                  onChange={(e) => setMetaToken(e.target.value)}
                  autoComplete="off"
                  sx={{ flex: 1 }}
                />
                <Button
                  variant="contained"
                  disabled={busy || !metaToken.trim()}
                  onClick={() => run(() => csApi.saveSettings({ metaToken }), "Failed to save the token").then(() => setMetaToken(""))}
                >
                  Save token
                </Button>
                {settings.meta.connected && (
                  <Button color="inherit" disabled={busy} onClick={() => window.confirm("Remove the Meta token?") && run(() => csApi.saveSettings({ metaToken: "" }), "Failed to remove the token")}>
                    Remove
                  </Button>
                )}
              </Stack>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>Changes through Claude</Typography>
            <Typography color="text.secondary" sx={{ maxWidth: 640 }}>
              The dashboard only shows ad accounts. Creating campaigns, changing budgets and pausing are done by asking
              Claude, which confirms with you first and logs every change. New campaigns are always created paused.
            </Typography>
            <FormControlLabel
              sx={{ mt: 1.5, display: "flex" }}
              control={
                <Switch
                  checked={settings.adChangesEnabled}
                  disabled={busy || !isOwner}
                  onChange={(e) => run(() => csApi.saveSettings({ adChangesEnabled: e.target.checked }), "Failed to save")}
                />
              }
              label={settings.adChangesEnabled ? "Ad changes are allowed" : "Ad changes are switched off"}
            />
            {!isOwner && <Typography variant="caption" color="text.secondary">Only the account owner can change this.</Typography>}

            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 2.5 }}>
              <TextField
                label="Default monthly spending cap (USD)"
                type="number"
                value={cap}
                onChange={(e) => setCap(e.target.value)}
                disabled={!canManage}
                sx={{ width: 280 }}
              />
              {canManage && <Button variant="outlined" onClick={saveCap} disabled={busy}>Save cap</Button>}
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1, maxWidth: 640 }}>
              Applies to every client unless a client has its own cap. For a client whose ad account uses another
              currency, this amount is converted to that currency at the current rate. Claude refuses a daily budget that would add up to more
              than the cap over a month, and refuses to start or resume campaigns once the month's spend has reached it.
            </Typography>
          </CardContent>
        </Card>
      </Stack>
    </Box>
  );
}
