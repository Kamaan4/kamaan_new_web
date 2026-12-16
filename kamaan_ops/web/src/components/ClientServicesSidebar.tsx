import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Avatar, Box, Button, List, ListItemButton, ListItemText, Menu, MenuItem, Typography } from "@mui/material";
import { ExpandMore } from "@mui/icons-material";
import { useFlowPage, useShellTokens } from "../hooks/useFlowTheme";
import { serviceClientsApi, type ServiceClientRow } from "../utils/api";
import { CS_BASE, CS_SECTIONS, CS_SETTINGS_PATH, csPath, parseCsPath } from "../pages/clientServices/sections";

/**
 * Sidebar for Client services mode: All clients, a client switcher, then the
 * same set of sections for whichever client is selected.
 */
export default function ClientServicesSidebar({ onNavigate }: { onNavigate: () => void }) {
  const shellTokens = useShellTokens();
  const flowPage = useFlowPage();
  const navigate = useNavigate();
  const location = useLocation();
  const { clientId, section } = parseCsPath(location.pathname);
  const [clients, setClients] = React.useState<ServiceClientRow[]>([]);
  const [anchor, setAnchor] = React.useState<null | HTMLElement>(null);

  // Refetch when the selected client changes so a just-added client shows up.
  React.useEffect(() => {
    let alive = true;
    serviceClientsApi.list().then((r) => alive && setClients(Array.isArray(r) ? r : [])).catch(() => {});
    return () => { alive = false; };
  }, [clientId]);

  const current = clients.find((c) => c.id === clientId) || null;
  const onSettings = location.pathname.startsWith(CS_SETTINGS_PATH);
  const onBoard = !clientId && !onSettings;
  const go = (path: string) => { navigate(path); onNavigate(); };

  const itemSx = {
    borderRadius: 2, mb: 0.3, py: 0.65, color: shellTokens.navMuted,
    "&:hover": { bgcolor: shellTokens.navHoverBg, color: flowPage.text },
    "&.Mui-selected": {
      bgcolor: shellTokens.navActiveBg, color: shellTokens.navActiveColor,
      "&:hover": { bgcolor: shellTokens.navActiveBg },
    },
  };
  const groupLabelSx = { display: "block", px: 1.5, pt: 1.75, pb: 0.5, color: shellTokens.navMuted, letterSpacing: "0.08em", fontWeight: 600 };

  let lastGroup = "";

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column", bgcolor: shellTokens.sidebarBg, borderRight: shellTokens.sidebarBorder }}>
      <Box sx={{ px: 2, py: 2.25, borderBottom: shellTokens.sidebarBorder }}>
        <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: "-0.02em", color: flowPage.text, lineHeight: 1.1 }}>
          Client services
        </Typography>
        <Typography variant="caption" sx={{ color: shellTokens.navMuted }}>One client at a time</Typography>
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", py: 1.5, px: 1.25, minHeight: 0 }}>
        <List dense sx={{ py: 0 }}>
          <ListItemButton selected={onBoard} onClick={() => go(CS_BASE)} sx={itemSx}>
            <ListItemText primary="All clients" primaryTypographyProps={{ fontSize: "0.85rem", fontWeight: onBoard ? 600 : 500 }} />
          </ListItemButton>
        </List>

        <Button
          fullWidth
          variant="outlined"
          color="inherit"
          endIcon={<ExpandMore />}
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{ mt: 1, mb: 0.5, textTransform: "none", justifyContent: "space-between", borderColor: "divider", borderRadius: 2, px: 1.25, py: 1 }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
            {current && (
              <Avatar variant="rounded" sx={{ width: 32, height: 32, background: "linear-gradient(160deg, #ff7a47, #c2280e)", color: "#1a0802", fontWeight: 700, fontSize: "0.9rem", borderRadius: "10px" }}>
                {current.name[0]?.toUpperCase()}
              </Avatar>
            )}
            <Box sx={{ textAlign: "left", minWidth: 0 }}>
              <Typography variant="body2" fontWeight={700} noWrap sx={{ color: flowPage.text }}>
                {current ? current.name : "Choose a client"}
              </Typography>
              <Typography variant="caption" noWrap display="block" sx={{ color: shellTokens.navMuted }}>
                {current ? "Switch client" : "Their sections appear here"}
              </Typography>
            </Box>
          </Box>
        </Button>
        <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} slotProps={{ paper: { sx: { minWidth: 240 } } }}>
          {clients.length === 0 && <MenuItem disabled>No clients yet</MenuItem>}
          {clients.map((c) => (
            <MenuItem key={c.id} selected={c.id === clientId} onClick={() => { setAnchor(null); go(csPath(c.id, section)); }}>
              {c.name}
            </MenuItem>
          ))}
        </Menu>

        {clientId && (
          <List dense sx={{ py: 0 }}>
            {CS_SECTIONS.map((s) => {
              const showGroup = s.group !== lastGroup && s.group !== "";
              lastGroup = s.group;
              const isActive = s.key === section;
              return (
                <React.Fragment key={s.key || "overview"}>
                  {showGroup && <Typography variant="caption" sx={groupLabelSx}>{s.group.toUpperCase()}</Typography>}
                  <ListItemButton selected={isActive} onClick={() => go(csPath(clientId, s.key))} sx={itemSx}>
                    <ListItemText primary={s.label} primaryTypographyProps={{ fontSize: "0.85rem", fontWeight: isActive ? 600 : 500, noWrap: true }} />
                  </ListItemButton>
                </React.Fragment>
              );
            })}
          </List>
        )}
      </Box>

      <Box sx={{ p: 1.25, borderTop: shellTokens.sidebarBorder }}>
        <List dense sx={{ py: 0 }}>
          <ListItemButton selected={onSettings} onClick={() => go(CS_SETTINGS_PATH)} sx={itemSx}>
            <ListItemText primary="Settings" primaryTypographyProps={{ fontSize: "0.85rem", fontWeight: onSettings ? 600 : 500 }} />
          </ListItemButton>
        </List>
      </Box>
    </Box>
  );
}
