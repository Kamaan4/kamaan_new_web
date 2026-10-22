import React from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Box,
  Typography,
  Button,
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  InputAdornment,
  Tooltip,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import {
  Logout,
  People,
  PersonOutline as PersonIcon,
  Checklist,
  Groups,
  ChatBubbleOutline as ChatIcon,
  Dashboard as DashboardIcon,
  Menu as MenuIcon,
  Receipt,
  Settings,
  Inventory,
  Search,
  NotificationsNone,
  DarkMode,
  LightMode,
  ExpandMore,
  Payment,
  Description,
  EditNote,
  AttachMoney,
  TaskAlt,
  Business,
  GridView,
  Contacts,
  AccountTree,
  Schedule,
  CalendarMonth,
  PersonSearch,
  GroupAdd,
  Security,
  Campaign,
  TrendingUp,
  Insights,
  Link as LinkIcon,
} from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import { useColorMode } from "../context/ColorModeContext";
import { useFlowPage, useShellTokens } from "../hooks/useFlowTheme";
import ThemeModeToggle from "./ThemeModeToggle";
import {
  WORKSPACE_LABELS,
  WORKSPACE_MENU_ORDER,
  WorkspaceId,
  defaultPathForWorkspace,
  persistWorkspace,
  readStoredWorkspace,
  workspaceFromPathname,
} from "../workspace";
import { usersApi, type ColleagueRow } from "../utils/api";
import { flowColors } from "../theme/flowUpTheme";
import ClientServicesSidebar from "./ClientServicesSidebar";
import { CS_BASE } from "../pages/clientServices/sections";

const expandedDrawerWidth = 280;

/** Primary nav `key` → permission required to show the item (sidebar). */

export default function Layout() {
  const { user, company, logout, hasPermission } = useAuth();
  const shellTokens = useShellTokens();
  const flowPage = useFlowPage();
  const navigate = useNavigate();
  const location = useLocation();
  const workspace = workspaceFromPathname(location.pathname);
  // Two modes: Agency (everything below, as it always was) and Client services
  // (`/app/cs…`), which swaps in its own sidebar.
  const isClientMode = location.pathname.startsWith(CS_BASE);
  const isFullHeightChat =
    /\/tasks\/dm\//.test(location.pathname) || /\/tasks\/group\/?$/.test(location.pathname);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const [productMenuAnchor, setProductMenuAnchor] = React.useState<null | HTMLElement>(null);
  const [modeMenuAnchor, setModeMenuAnchor] = React.useState<null | HTMLElement>(null);
  const { isDark, toggleMode } = useColorMode();
  const userDisplayId = React.useMemo(() => {
    if (user?.displayId) return user.displayId;
    const cleaned = (user?.id || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    const tail = cleaned.slice(-6).padStart(6, "0");
    return cleaned ? `USR-${tail}` : "";
  }, [user?.displayId, user?.id]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  // Plain employees (a USER with no allocation/management powers) get a slim,
  // personal sidebar — no workspace switcher. Admins/managers keep the switcher.
  const isSlimEmployee =
    user?.role === "USER" &&
    !hasPermission("projects.manage") &&
    !hasPermission("requests.triage") &&
    !hasPermission("tasks.assign") &&
    !hasPermission("admin.users");

  // Direct-message peers, surfaced in the single sidebar's Messages section
  // (replaces the old second "Home" rail).
  const [colleagues, setColleagues] = React.useState<ColleagueRow[]>([]);
  React.useEffect(() => {
    let alive = true;
    usersApi.colleagues().then((r) => alive && setColleagues(Array.isArray(r) ? r : [])).catch(() => {});
    return () => { alive = false; };
  }, []);

  type NavLeaf = { key: string; text: string; path: string | null; icon: React.ReactNode; perm?: string };
  type RailSection = { key: string; label: string; icon: React.ReactNode; items: NavLeaf[] };

  // Two-tier nav: a left ICON rail (top-level sections, Tasks first) + a context
  // panel showing the active section's pages. Employees get a curated subset.
  const railSections: RailSection[] = React.useMemo(() => {
    const dms: NavLeaf[] = colleagues.slice(0, 15).map((c) => ({
      key: `dm-${c.id}`, text: c.name || c.email, path: `/app/tasks/dm/${c.id}`, icon: <ChatIcon fontSize="small" />, perm: "tasks.chat",
    }));
    const tasksItems: NavLeaf[] = [
      { key: "yourwork", text: "Your work", path: "/app/your-work", icon: <PersonIcon fontSize="small" />, perm: "tasks.view" },
      { key: "tasks", text: "Tasks", path: "/app/tasks/all-tasks", icon: <DashboardIcon fontSize="small" />, perm: "tasks.view" },
      { key: "departments", text: "Departments", path: "/app/departments", icon: <People fontSize="small" />, perm: "departments.view" },
      { key: "projects", text: "Projects", path: "/app/projects", icon: <AccountTree fontSize="small" />, perm: "projects.view" },
      { key: "requests", text: "Requests", path: "/app/requests", icon: <EditNote fontSize="small" />, perm: "requests.triage" },
      { key: "general", text: "General", path: "/app/tasks/group", icon: <ChatIcon fontSize="small" />, perm: "tasks.chat" },
      ...dms,
    ];
    const schedule: RailSection = {
      key: "schedule", label: "My schedule", icon: <Schedule />, items: [
        { key: "shifts", text: "Shifts", path: "/app/ems/shifts", icon: <Schedule fontSize="small" />, perm: "ems.view" },
        { key: "calendar", text: "Calendar", path: "/app/ems/calendar", icon: <CalendarMonth fontSize="small" />, perm: "ems.view" },
      ],
    };
    // Cold outreach lives on its own, apart from clients and the CRM pipeline.
    const sales: RailSection = {
      key: "sales", label: "Sales", icon: <PersonSearch />, items: [
        { key: "cockpit", text: "Sales cockpit", path: "/app/sales", icon: <PersonSearch fontSize="small" />, perm: "sales.cockpit" },
      ],
    };
    const clients: RailSection = {
      key: "clients", label: "Clients", icon: <People />, items: [
        { key: "clients", text: "Clients", path: "/app/clients", icon: <People fontSize="small" />, perm: "clients.view" },
        { key: "pipeline", text: "Pipeline", path: "/app/crm/pipeline", icon: <AccountTree fontSize="small" />, perm: "crm.manage" },
        { key: "contacts", text: "Contacts", path: "/app/crm/contacts", icon: <Contacts fontSize="small" />, perm: "crm.manage" },
      ],
    };
    // Each section only shows when the account's role grants at least one of its pages.
    if (isSlimEmployee) {
      return [
        { key: "tasks", label: "Tasks", icon: <Checklist />, items: tasksItems.filter((i) => i.key !== "departments" && i.key !== "requests") },
        schedule,
        clients,
        sales,
      ];
    }
    return [
      { key: "tasks", label: "Tasks", icon: <Checklist />, items: tasksItems },
      clients,
      sales,
      { key: "billing", label: "Billing", icon: <Receipt />, items: [
        { key: "bill-overview", text: "Overview", path: "/app/dashboard", icon: <DashboardIcon fontSize="small" />, perm: "invoices.view" },
        { key: "invoices", text: "Invoices", path: "/app/invoices", icon: <Receipt fontSize="small" />, perm: "invoices.view" },
        { key: "quotes", text: "Quotes", path: "/app/quotes", icon: <Description fontSize="small" />, perm: "quotes.view" },
        { key: "drafts", text: "Drafts", path: "/app/drafts", icon: <EditNote fontSize="small" />, perm: "invoices.view" },
        { key: "products", text: "Products", path: "/app/products", icon: <Inventory fontSize="small" />, perm: "products.view" },
        { key: "payments", text: "Payments", path: "/app/bank-accounts", icon: <Payment fontSize="small" />, perm: "bank_accounts.view" },
      ] },
      { key: "marketing", label: "Marketing", icon: <Campaign />, items: [
        { key: "mkt", text: "Overview", path: "/app/marketing", icon: <Campaign fontSize="small" />, perm: "marketing.view" },
        { key: "seo", text: "SEO", path: "/app/marketing/seo", icon: <TrendingUp fontSize="small" />, perm: "marketing.view" },
        { key: "referrals", text: "Referral links", path: "/app/marketing/referrals", icon: <LinkIcon fontSize="small" />, perm: "marketing.view" },
        { key: "meta", text: "Meta Ads", path: "/app/marketing/meta", icon: <Campaign fontSize="small" />, perm: "marketing.view" },
        { key: "google", text: "Google Ads", path: "/app/marketing/google-ads", icon: <Insights fontSize="small" />, perm: "marketing.view" },
      ] },
      { key: "team", label: "Team", icon: <Groups />, items: [
        { key: "hr", text: "Overview", path: "/app/ems", icon: <DashboardIcon fontSize="small" />, perm: "ems.view" },
        { key: "shifts", text: "Shifts", path: "/app/ems/shifts", icon: <Schedule fontSize="small" />, perm: "ems.view" },
        { key: "calendar", text: "Calendar", path: "/app/ems/calendar", icon: <CalendarMonth fontSize="small" />, perm: "ems.view" },
        { key: "hiring", text: "Hiring", path: "/app/ems/hiring", icon: <PersonSearch fontSize="small" />, perm: "ems.manage" },
        { key: "people", text: "People", path: "/app/team", icon: <People fontSize="small" />, perm: "tasks.chat" },
        { key: "users", text: "User accounts", path: "/app/team/users", icon: <GroupAdd fontSize="small" />, perm: "admin.users" },
        { key: "roles", text: "Roles & access", path: "/app/team/roles", icon: <Security fontSize="small" />, perm: "admin.roles" },
      ] },
      { key: "settings", label: "Settings", icon: <Settings />, items: [
        { key: "settings", text: "Company settings", path: "/app/settings", icon: <Settings fontSize="small" />, perm: "settings.company" },
      ] },
    ];
  }, [isSlimEmployee, colleagues]);

  const visibleRail = railSections
    .map((r) => ({ ...r, items: r.items.filter((it) => !it.perm || hasPermission(it.perm)) }))
    .filter((r) => r.items.length > 0);

  // Active section = the rail whose item path is the longest match for the current URL.
  const activeRail = React.useMemo(() => {
    let best = visibleRail[0];
    let bestLen = -1;
    for (const r of visibleRail) {
      for (const it of r.items) {
        if (it.path && (location.pathname === it.path || location.pathname.startsWith(it.path + "/"))) {
          if (it.path.length > bestLen) { bestLen = it.path.length; best = r; }
        }
      }
    }
    return best;
  }, [visibleRail, location.pathname]);

  React.useEffect(() => {
    const p = location.pathname;
    // Client services mode keeps the last Agency workspace so the toggle returns to it.
    if (p.startsWith(CS_BASE)) return;
    if (p.startsWith("/app/tasks")) persistWorkspace("task");
    else if (p.startsWith("/app/marketing")) persistWorkspace("marketing");
    else if (p.startsWith("/app/crm")) persistWorkspace("crm");
    else if (p.startsWith("/app/ems")) persistWorkspace("hr");
    else if (p.startsWith("/app/team")) persistWorkspace("hr");
    else if (p.startsWith("/app/settings")) {
      /* keep stored workspace for sidebar */
    } else if (
      p.startsWith("/app/dashboard") ||
      p.startsWith("/app/quotes") ||
      p.startsWith("/app/drafts") ||
      p.startsWith("/app/invoices") ||
      p.startsWith("/app/products") ||
      p.startsWith("/app/bank-accounts")
    ) {
      persistWorkspace("billing");
    } else if (p.startsWith("/app/clients")) {
      const s = readStoredWorkspace();
      if (s !== "crm") persistWorkspace("task");
    } else if (p.startsWith("/app/")) persistWorkspace("task");
  }, [location.pathname]);

  const workspaceMenuIcon = (id: WorkspaceId) => {
    switch (id) {
      case "crm":
        return <Business fontSize="small" />;
      case "hr":
        return <People fontSize="small" />;
      case "billing":
        return <AttachMoney fontSize="small" />;
      case "marketing":
        return <Campaign fontSize="small" />;
      case "task":
        return <TaskAlt fontSize="small" />;
    }
  };

  const switchProduct = (id: WorkspaceId) => {
    persistWorkspace(id);
    setProductMenuAnchor(null);
    navigate(defaultPathForWorkspace(id));
    setMobileOpen(false);
  };

  const canClientServices = !isSlimEmployee && hasPermission("client_services.view");
  const switchMode = (mode: "agency" | "client") => {
    navigate(mode === "client" ? CS_BASE : defaultPathForWorkspace(readStoredWorkspace() ?? "task"));
    setMobileOpen(false);
  };

  const border = shellTokens.sidebarBorder;
  const mutedColor = shellTokens.navMuted;

  const agencyDrawer = (
    <Box sx={{ height: "100%", display: "flex", bgcolor: shellTokens.sidebarBg, borderRight: border }}>
      {/* Icon rail — top-level sections, Tasks first */}
      <Box sx={{ width: 60, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", py: 1.5, gap: 0.5, borderRight: border }}>
        <Box
          sx={{
            width: 34, height: 34, borderRadius: 1.5,
            background: `linear-gradient(135deg, ${flowColors.primaryLight} 0%, ${flowColors.primary} 100%)`,
            display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", mb: 1,
          }}
        >
          <GridView sx={{ fontSize: 18 }} />
        </Box>
        {visibleRail.map((r) => {
          const isActiveRail = activeRail?.key === r.key;
          return (
            <Tooltip key={r.key} title={r.label} placement="right">
              <IconButton
                onClick={() => { const first = r.items[0]; if (first?.path) { navigate(first.path); setMobileOpen(false); } }}
                sx={{
                  width: 40, height: 40, borderRadius: 2,
                  color: isActiveRail ? shellTokens.navActiveColor : mutedColor,
                  bgcolor: isActiveRail ? shellTokens.navActiveBg : "transparent",
                  "&:hover": { bgcolor: shellTokens.navHoverBg },
                }}
              >
                {r.icon}
              </IconButton>
            </Tooltip>
          );
        })}
      </Box>

      {/* Context panel — the active section's pages */}
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Box sx={{ px: 2, py: 2.25, borderBottom: border }}>
          <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: "-0.02em", color: flowPage.text, lineHeight: 1.1 }}>
            {activeRail?.label || "Kamaan"}
          </Typography>
          <Typography variant="caption" sx={{ color: mutedColor }}>{company?.name || "Kamaan"}</Typography>
        </Box>

        <Box sx={{ flex: 1, overflowY: "auto", py: 1.5, px: 1.25, minHeight: 0 }}>
          <List dense sx={{ py: 0 }}>
            {(activeRail?.items || []).map((item) => {
              const isActive = !!item.path && (location.pathname === item.path || location.pathname.startsWith(item.path + "/"));
              return (
                <ListItemButton
                  key={item.key}
                  disabled={!item.path}
                  selected={isActive}
                  onClick={() => { if (!item.path) return; navigate(item.path); setMobileOpen(false); }}
                  sx={{
                    borderRadius: 2, mb: 0.3, py: 0.65, color: mutedColor,
                    "&:hover": { bgcolor: shellTokens.navHoverBg, color: flowPage.text },
                    "& .MuiListItemIcon-root": { minWidth: 32, color: "inherit" },
                    "&.Mui-selected": {
                      bgcolor: shellTokens.navActiveBg, color: shellTokens.navActiveColor,
                      "&:hover": { bgcolor: shellTokens.navActiveBg },
                      "& .MuiListItemIcon-root": { color: shellTokens.navActiveColor },
                    },
                    "&.Mui-disabled": { opacity: 0.5, color: mutedColor },
                  }}
                >
                  <ListItemIcon>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.text} primaryTypographyProps={{ fontSize: "0.85rem", fontWeight: isActive ? 600 : 500, noWrap: true }} />
                </ListItemButton>
              );
            })}
          </List>
        </Box>

        <Box sx={{ p: 2, borderTop: border }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
            <Avatar sx={{ width: 36, height: 36, bgcolor: flowColors.primary, fontSize: "0.875rem" }}>
              {user?.name?.[0] || user?.email?.[0] || "U"}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600} noWrap sx={{ color: flowPage.text }}>{user?.name || "User"}</Typography>
              <Typography variant="caption" noWrap display="block" sx={{ color: mutedColor }}>{user?.email}</Typography>
            </Box>
          </Box>
          <Button fullWidth startIcon={<Logout />} onClick={handleLogout} sx={{ mt: 1.25, textTransform: "none", color: mutedColor, justifyContent: "flex-start", px: 0.5 }}>
            Log out
          </Button>
        </Box>
      </Box>
    </Box>
  );

  const drawer = isClientMode ? <ClientServicesSidebar onNavigate={() => setMobileOpen(false)} /> : agencyDrawer;

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        ...(isFullHeightChat ? { height: "100vh", maxHeight: "100dvh", overflow: "hidden" } : {}),
        bgcolor: shellTokens.pageBg,
      }}
    >
      <Box component="nav" sx={{ width: { md: expandedDrawerWidth }, flexShrink: { md: 0 }, transition: "width 0.2s ease" }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: "block", md: "none" },
            "& .MuiDrawer-paper": { width: expandedDrawerWidth, boxSizing: "border-box" },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": {
              width: expandedDrawerWidth,
              boxSizing: "border-box",
              border: "none",
              borderRight: border,
              transition: "width 0.2s ease",
              overflowX: "hidden",
            },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>

      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0 }}>
        <Box
          component="header"
          sx={{
            bgcolor: shellTokens.headerBg,
            borderBottom: `1px solid ${flowPage.border}`,
            px: { xs: 1, sm: 2, md: 3 },
            py: { xs: 1, sm: 1.5 },
            display: "flex",
            alignItems: "center",
            gap: { xs: 0.5, sm: 1, md: 2 },
            position: "sticky",
            top: 0,
            zIndex: 10,
            minWidth: 0,
            boxShadow: "0 1px 0 rgba(15, 23, 42, 0.04)",
          }}
        >
          <IconButton
            sx={{ display: { md: "none" }, flexShrink: 0 }}
            onClick={() => setMobileOpen(true)}
            edge="start"
            aria-label="Open menu"
          >
            <MenuIcon />
          </IconButton>
          {!isClientMode && !isSlimEmployee && (<>
          <Button
            variant="outlined"
            color="inherit"
            endIcon={<ExpandMore />}
            onClick={(e) => setProductMenuAnchor(e.currentTarget)}
            sx={{
              textTransform: "none",
              borderColor: "divider",
              borderRadius: 2,
              px: { xs: 1, sm: 1.5 },
              py: { xs: 0.5, sm: 0.75 },
              minWidth: 0,
              flexShrink: 1,
              maxWidth: { xs: 132, sm: "none" },
              alignItems: "flex-start",
            }}
          >
            <Box sx={{ textAlign: "left", minWidth: 0 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: { xs: "none", sm: "block" }, lineHeight: 1.2, letterSpacing: "0.06em" }}
              >
                PRODUCT
              </Typography>
              <Typography variant="body2" fontWeight={700} color="text.primary" noWrap>
                {WORKSPACE_LABELS[workspace].title}
              </Typography>
            </Box>
          </Button>
          <Menu
            anchorEl={productMenuAnchor}
            open={Boolean(productMenuAnchor)}
            onClose={() => setProductMenuAnchor(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
            transformOrigin={{ vertical: "top", horizontal: "left" }}
            slotProps={{
              paper: {
                sx: { minWidth: { xs: 240, sm: 300 }, maxWidth: "calc(100vw - 16px)", mt: 1, borderRadius: 2, zIndex: 1400 },
              },
            }}
            sx={{ zIndex: (theme) => theme.zIndex.modal + 2 }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", px: 2, pt: 1.5, pb: 0.5, letterSpacing: "0.08em" }}>
              SWITCH PRODUCT
            </Typography>
            {WORKSPACE_MENU_ORDER.map((id) => (
              <MenuItem
                key={id}
                selected={workspace === id}
                onClick={() => switchProduct(id)}
                sx={{ py: 1.25, alignItems: "flex-start", gap: 1.5 }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 1.5,
                    bgcolor: "action.hover",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "primary.main",
                    flexShrink: 0,
                  }}
                >
                  {workspaceMenuIcon(id)}
                </Box>
                <ListItemText
                  primary={WORKSPACE_LABELS[id].title}
                  secondary={WORKSPACE_LABELS[id].subtitle}
                  primaryTypographyProps={{ fontWeight: 700, fontSize: "0.9375rem" }}
                  secondaryTypographyProps={{ variant: "caption", sx: { mt: 0.25 } }}
                />
              </MenuItem>
            ))}
          </Menu>
          </>)}
          <Box
            sx={{
              display: { xs: "none", sm: "flex" },
              alignItems: "center",
              gap: 1,
              flex: "0 1 320px",
              minWidth: 0,
              maxWidth: 360,
            }}
          >
            <TextField
              size="small"
              placeholder="Search…"
              sx={{
                flex: 1,
                minWidth: 0,
                "& .MuiOutlinedInput-root": { borderRadius: 3, bgcolor: shellTokens.searchBg, border: `1px solid ${flowPage.border}` },
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search sx={{ color: "text.secondary", fontSize: 20 }} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end" sx={{ display: { xs: "none", md: "flex" } }}>
                    <Typography variant="caption" color="text.secondary" sx={{ userSelect: "none" }}>
                      ⌘K
                    </Typography>
                  </InputAdornment>
                ),
              }}
            />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }} />
          {canClientServices && (
            <>
              <Button
                variant="outlined"
                color="inherit"
                size="small"
                endIcon={<ExpandMore />}
                onClick={(e) => setModeMenuAnchor(e.currentTarget)}
                sx={{
                  display: { xs: "inline-flex", sm: "none" },
                  textTransform: "none",
                  borderColor: "divider",
                  borderRadius: 2,
                  px: 1,
                  minWidth: 0,
                  flexShrink: 0,
                  fontWeight: 600,
                  fontSize: "0.75rem",
                }}
              >
                {isClientMode ? "Clients" : "Agency"}
              </Button>
              <Menu
                anchorEl={modeMenuAnchor}
                open={Boolean(modeMenuAnchor)}
                onClose={() => setModeMenuAnchor(null)}
                slotProps={{ paper: { sx: { minWidth: 180, mt: 1, borderRadius: 2 } } }}
              >
                <MenuItem
                  selected={!isClientMode}
                  onClick={() => { setModeMenuAnchor(null); switchMode("agency"); }}
                >
                  Agency
                </MenuItem>
                <MenuItem
                  selected={isClientMode}
                  onClick={() => { setModeMenuAnchor(null); switchMode("client"); }}
                >
                  Client services
                </MenuItem>
              </Menu>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={isClientMode ? "client" : "agency"}
                onChange={(_, v) => v && switchMode(v)}
                aria-label="Dashboard mode"
                sx={{ display: { xs: "none", sm: "inline-flex" }, flexShrink: 0 }}
              >
                <ToggleButton
                  value="agency"
                  sx={{
                    textTransform: "none",
                    px: { sm: 1.25, md: 1.5 },
                    whiteSpace: "nowrap",
                    fontSize: "0.8125rem",
                  }}
                >
                  Agency
                </ToggleButton>
                <ToggleButton
                  value="client"
                  sx={{
                    textTransform: "none",
                    px: { sm: 1.25, md: 1.5 },
                    whiteSpace: "nowrap",
                    fontSize: "0.8125rem",
                  }}
                >
                  <Box component="span" sx={{ display: { sm: "none", md: "inline" } }}>Client services</Box>
                  <Box component="span" sx={{ display: { sm: "inline", md: "none" } }}>Clients</Box>
                </ToggleButton>
              </ToggleButtonGroup>
            </>
          )}
          <Box sx={{ display: { xs: "none", sm: "inline-flex" }, flexShrink: 0 }}>
            <ThemeModeToggle />
          </Box>
          <IconButton
            size="small"
            aria-label="Notifications"
            onClick={() => navigate("/app/tasks/all-tasks?view=inbox")}
            sx={{ color: "text.secondary", flexShrink: 0, display: "inline-flex" }}
          >
            <NotificationsNone />
          </IconButton>
          <IconButton
            onClick={(e) => setAnchorEl(e.currentTarget)}
            sx={{ display: { xs: "inline-flex", sm: "none" }, flexShrink: 0, p: 0.5 }}
            aria-label="Account menu"
          >
            <Avatar sx={{ width: 28, height: 28, fontSize: "0.75rem", bgcolor: "primary.main" }}>
              {user?.name?.[0] || user?.email?.[0] || "U"}
            </Avatar>
          </IconButton>
          <Button
            variant="text"
            endIcon={<ExpandMore />}
            onClick={(e) => setAnchorEl(e.currentTarget)}
            sx={{
              display: { xs: "none", sm: "inline-flex" },
              textTransform: "none",
              color: "text.primary",
              fontWeight: 600,
              minWidth: 0,
              maxWidth: { sm: 160, md: "none" },
              flexShrink: 1,
            }}
          >
            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {user?.name || user?.email?.split("@")[0] || "Account"}
              <Box component="span" sx={{ display: { xs: "none", lg: "inline" } }}>
                {userDisplayId ? ` (${userDisplayId})` : ""}
              </Box>
            </Box>
          </Button>
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
            <MenuItem onClick={() => { setAnchorEl(null); navigate("/app/settings"); }}>Settings</MenuItem>
            <MenuItem
              sx={{ display: { xs: "flex", sm: "none" } }}
              onClick={() => { toggleMode(); setAnchorEl(null); }}
            >
              {isDark ? <LightMode sx={{ mr: 1 }} fontSize="small" /> : <DarkMode sx={{ mr: 1 }} fontSize="small" />}
              {isDark ? "Light mode" : "Dark mode"}
            </MenuItem>
            <MenuItem onClick={handleLogout}>
              <Logout sx={{ mr: 1 }} fontSize="small" />
              Log out
            </MenuItem>
          </Menu>
        </Box>

        <Box
          component="main"
          sx={{
            flex: 1,
            width: "100%",
            minWidth: 0,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            boxSizing: "border-box",
            overflow: "hidden",
          }}
        >
          {workspace === "task" ? (
            <Box sx={{ display: "flex", flex: 1, minHeight: 0, minWidth: 0, alignItems: "stretch" }}>
              {/* Second "Home" rail removed — Inbox, Channels and DMs now live in the single sidebar. */}
              <Box
                sx={{
                  flex: 1,
                  minWidth: 0,
                  minHeight: 0,
                  display: "flex",
                  flexDirection: "column",
                  overflow: isFullHeightChat ? "hidden" : "auto",
                  px: isFullHeightChat ? { xs: 1, sm: 1.5, md: 2 } : { xs: 2, sm: 2.5, md: 3, lg: 4 },
                  py: isFullHeightChat ? { xs: 1, sm: 1.5, md: 2 } : { xs: 2, sm: 2.5, md: 3 },
                }}
              >
                {isFullHeightChat ? (
                  <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                    <Outlet />
                  </Box>
                ) : (
                  <Outlet />
                )}
              </Box>
            </Box>
          ) : (
            <Box
              sx={{
                flex: 1,
                overflow: "auto",
                px: { xs: 2, sm: 2.5, md: 3, lg: 4 },
                py: { xs: 2, sm: 2.5, md: 3 },
                minHeight: 0,
              }}
            >
              <Outlet />
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
