import React from "react";
import { Alert, Box, Chip, CircularProgress, Link, Stack, Typography } from "@mui/material";
import { Campaign } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { csApi, type CsBoardRow, type ServiceClientRow } from "../utils/api";
import CsDataSection from "./clientServices/CsDataSection";
import { csPath } from "./clientServices/sections";

function pickKamaanClient(rows: CsBoardRow[]): CsBoardRow | undefined {
  return (
    rows.find((c) => /^kamaan\s+solutions$/i.test(c.name.trim())) ||
    rows.find((c) => /kamaansolutions\.com/i.test(c.website || "")) ||
    rows.find((c) => /kamaan/i.test(c.name))
  );
}

/** Same live Meta numbers as Client services → Kamaan Solutions → Meta Ads. */
export default function MarketingMeta() {
  const [client, setClient] = React.useState<Pick<ServiceClientRow, "id" | "name"> | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    csApi
      .board()
      .then((rows) => {
        const hit = pickKamaanClient(Array.isArray(rows) ? rows : []);
        if (!hit) {
          setError("Kamaan Solutions is not in Client services yet, so there are no Meta numbers to show.");
          return;
        }
        setClient({ id: hit.id, name: hit.name });
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Failed to load Meta Ads"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Box>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.5 }}>
        <Campaign color="primary" />
        <Typography variant="h4" fontWeight={700}>
          Meta Ads
        </Typography>
        {!loading && !error && client && <Chip size="small" color="success" label="Connected" />}
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Facebook & Instagram advertising for Kamaan Solutions — the same figures as Client services.
        {client && (
          <>
            {" "}
            <Link component={RouterLink} to={csPath(client.id, "meta-ads")}>
              Open the Kamaan workspace
            </Link>
          </>
        )}
      </Typography>

      {loading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {client && (
        <CsDataSection
          client={client as ServiceClientRow}
          canManage={false}
          reload={async () => undefined}
          section="meta-ads"
          about="Spend, reach and leads by campaign, read through Business Manager."
        />
      )}
    </Box>
  );
}
