import React, { useEffect, useState } from "react";
import { Outlet, NavLink, useNavigate, Navigate } from "react-router-dom";
import { Box, AppBar, Toolbar, Typography, Button, Stack, CircularProgress } from "@mui/material";
import { portalApi, getPortalToken, clearPortalToken, PortalProfile } from "../../utils/portalApi";

const navItems = [
  { to: "/portal", label: "Overview", end: true },
  { to: "/portal/quotes", label: "Quotes" },
  { to: "/portal/invoices", label: "Invoices" },
];

export default function PortalLayout() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PortalProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState(true);

  useEffect(() => {
    if (!getPortalToken()) { setAuthed(false); setLoading(false); return; }
    portalApi.me()
      .then(setProfile)
      .catch(() => { clearPortalToken(); setAuthed(false); })
      .finally(() => setLoading(false));
  }, []);

  if (!authed) return <Navigate to="/portal/login" replace />;
  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}><CircularProgress /></Box>;

  const logout = () => { clearPortalToken(); navigate("/portal/login"); };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar position="static" color="default" elevation={1}>
        <Toolbar>
          <Typography variant="h6" fontWeight={700} sx={{ mr: 3 }}>{profile?.companyName || "Kamaan"}</Typography>
          <Stack direction="row" spacing={1} sx={{ flex: 1 }}>
            {navItems.map((n) => (
              <Button key={n.to} component={NavLink} to={n.to} end={n.end}
                sx={{ textTransform: "none", "&.active": { fontWeight: 700, color: "primary.main" } }}>
                {n.label}
              </Button>
            ))}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mr: 2 }}>{profile?.clientName}</Typography>
          <Button onClick={logout} sx={{ textTransform: "none" }}>Sign out</Button>
        </Toolbar>
      </AppBar>
      <Box sx={{ p: 3, maxWidth: 900, mx: "auto" }}>
        <Outlet context={{ profile }} />
      </Box>
    </Box>
  );
}
