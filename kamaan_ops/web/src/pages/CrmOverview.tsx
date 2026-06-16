import React from "react";
import { Box, Typography, Card, CardContent } from "@mui/material";
import { Business } from "@mui/icons-material";

export default function CrmOverview() {
  return (
    <Box>
      <Typography variant="h4" fontWeight={700} gutterBottom>
        CRM
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Use the sidebar for Overview, Contacts, Pipeline, and Clients. Switch products from the top menu for Task, Billing, EMS, and CRM.
      </Typography>
      <Card>
        <CardContent sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
          <Business color="primary" sx={{ fontSize: 40, opacity: 0.9 }} />
          <Box>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
              Overview
            </Typography>
            <Typography variant="body2" color="text.secondary">
              This section is ready for your CRM modules. Tell us which menu items and pages belong here and we will wire them in.
            </Typography>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
