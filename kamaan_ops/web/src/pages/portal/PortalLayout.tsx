import React, { useEffect, useState } from "react";
import { Outlet, useNavigate, Navigate, useLocation } from "react-router-dom";
import {
  Box, Typography, Button, CircularProgress, List, ListItemButton, ListItemIcon, ListItemText, Avatar,
} from "@mui/material";
import HomeOutlined from "@mui/icons-material/HomeOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import ReceiptOutlined from "@mui/icons-material/ReceiptOutlined";
import AssessmentOutlined from "@mui/icons-material/AssessmentOutlined";
import Logout from "@mui/icons-material/Logout";
import { portalApi, getPortalToken, clearPortalToken, PortalProfile } from "../../utils/portalApi";

const navItems = [
  { to: "/portal", label: "Overview", icon: <HomeOutlined fontSize="small" />, end: true },
  { to: "/portal/quotes", label: "Quotes", icon: <DescriptionOutlined fontSize="small" /> },
  { to: "/portal/invoices", label: "Invoices", icon: <ReceiptOutlined fontSize="small" /> },
  { to: "/portal/report", label: "Monthly report", icon: <AssessmentOutlined fontSize="small" /> },
];

export default function PortalLayout() {
  const navigate = useNavigate();
  const location = useLocation();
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
  const isActive = (to: string, end?: boolean) =>
    end ? location.pathname === to : location.pathname === to || location.pathname.startsWith(to + "/");

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      {/* Left rail */}
      <Box sx={{ width: 230, flexShrink: 0, borderRight: "1px solid", borderColor: "divider", display: "flex", flexDirection: "column", bgcolor: "background.paper" }}>
        <Box sx={{ p: 2, borderBottom: "1px solid", borderColor: "divider" }}>
          <Typography variant="h6" fontWeight={800} noWrap>{profile?.companyName || "Kamaan"}</Typography>
          <Typography variant="caption" color="text.secondary">Client portal</Typography>
        </Box>
        <Box sx={{ flex: 1, p: 1 }}>
          <List dense>
            {navItems.map((n) => (
              <ListItemButton key={n.to} selected={isActive(n.to, n.end)} onClick={() => navigate(n.to)} sx={{ borderRadius: 1.5, mb: 0.3 }}>
                <ListItemIcon sx={{ minWidth: 34 }}>{n.icon}</ListItemIcon>
                <ListItemText primary={n.label} primaryTypographyProps={{ fontSize: "0.9rem" }} />
              </ListItemButton>
            ))}
          </List>
        </Box>
        <Box sx={{ p: 2, borderTop: "1px solid", borderColor: "divider" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
            <Avatar sx={{ width: 30, height: 30, fontSize: 13 }}>{(profile?.clientName || "?").slice(0, 1).toUpperCase()}</Avatar>
            <Typography variant="body2" noWrap>{profile?.clientName}</Typography>
          </Box>
          <Button fullWidth size="small" startIcon={<Logout />} onClick={logout} sx={{ textTransform: "none", justifyContent: "flex-start" }}>Sign out</Button>
        </Box>
      </Box>

      {/* Content */}
      <Box sx={{ flex: 1, minWidth: 0, overflow: "auto" }}>
        <Box sx={{ p: 3, maxWidth: 900, mx: "auto" }}>
          <Outlet context={{ profile }} />
        </Box>
      </Box>
    </Box>
  );
}
