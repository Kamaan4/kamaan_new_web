import React from "react";
import { Alert, Button, Stack } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { googleLoginsApi, type GoogleLoginAlert } from "../utils/api";

const FIX_PATH: Record<GoogleLoginAlert["source"], string> = {
  "google-ads": "/app/marketing/google-ads",
  "client-services": "/app/cs/settings",
};

const FIX_LABEL: Record<GoogleLoginAlert["source"], string> = {
  "google-ads": "Open Google Ads",
  "client-services": "Open Settings",
};

/** Red banners when a stored Google sign-in is dead (invalid_grant). */
export function GoogleLoginBanners() {
  const navigate = useNavigate();
  const [alerts, setAlerts] = React.useState<GoogleLoginAlert[]>([]);

  React.useEffect(() => {
    googleLoginsApi.list().then(setAlerts).catch(() => undefined);
  }, []);

  if (alerts.length === 0) return null;

  return (
    <Stack spacing={1.25} sx={{ mb: 2 }}>
      {alerts.map((alert) => (
        <Alert
          key={alert.source}
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => navigate(FIX_PATH[alert.source])}>
              {FIX_LABEL[alert.source]}
            </Button>
          }
        >
          {alert.message}
        </Alert>
      ))}
    </Stack>
  );
}
