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
} from "@mui/material";
import {
  Logout,
  People,
  PersonOutline as PersonIcon,
  ChatBubbleOutline as ChatIcon,
  Dashboard as DashboardIcon,
  Menu as MenuIcon,
  Receipt,
  Settings,
  Inventory,
  Search,
  NotificationsNone,
  ExpandMore,
  Payment,
  Description,
  EditNote,
  Assessment,
  AttachMoney,
  TaskAlt,
  Business,
  GridView,
  Contacts,
  AccountTree,
  SupervisedUserCircle,
  Schedule,
  CalendarMonth,
  PersonSearch,
  GroupAdd,
  ChevronRight,
  Security,
  Campaign,
  TrendingUp,
  Insights,
} from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import { useFlowPage, useShellTokens } from "../hooks/useFlowTheme";
import ThemeModeToggle from "./ThemeModeToggle";
import {
  WORKSPACE_LABELS,
  WORKSPACE_MENU_ORDER,
  WorkspaceId,
  CRM_TASK_PATHS,
  defaultPathForWorkspace,
  persistWorkspace,
  readStoredWorkspace,
  workspaceFromPathname,
} from "../workspace";
import HomeSidebarPanel from "./HomeSidebarPanel";
import { flowColors } from "../theme/flowUpTheme";

const expandedDrawerWidth = 280;

/** Primary nav `key` → permission required to show the item (sidebar). */
const PRIMARY_NAV_PERMISSION: Record<string, string> = {
  "task-yourwork": "tasks.view",
  "task-overview": "tasks.view",
  "task-kanban": "tasks.kanban",
  "task-projects": "projects.view",
  "task-requests": "requests.triage",
  "task-settings": "settings.company",
  "bill-overview": "invoices.view",
  "bill-quotes": "quotes.view",
  "bill-drafts": "invoices.view",
  "bill-invoices": "invoices.view",
  "bill-products": "products.view",
  "bill-payment": "bank_accounts.view",
  "bill-settings": "settings.company",
  "crm-overview": "crm.view",
  "crm-contacts": "crm.manage",
  "crm-pipeline": "crm.manage",
  "crm-clients": "clients.view",
  "crm-settings": "settings.company",
  "ems-supervise": "ems.supervise",
  "ems-overview": "ems.view",
  "ems-shifts": "ems.manage",
  "ems-calendar": "ems.manage",
  "ems-hiring": "ems.manage",
  "ems-team": "tasks.chat",
  "ems-users": "admin.users",
  "ems-roles": "admin.roles",
  "ems-settings": "settings.company",
};

type PrimaryNavItem = {
  key: string;
  text: string;
  icon: React.ReactNode;
  path: string | null;
};

const TASK_HOME_RAIL_KEY = "task-home-sidebar-open";

export default function Layout() {
  const { user, company, logout, hasPermission } = useAuth();
  const shellTokens = useShellTokens();
  const flowPage = useFlowPage();
  const navigate = useNavigate();
  const location = useLocation();
  const workspace = workspaceFromPathname(location.pathname);
  const isFullHeightChat =
    /\/tasks\/dm\//.test(location.pathname) || /\/tasks\/group\/?$/.test(location.pathname);
  const [taskHomeRailOpen, setTaskHomeRailOpen] = React.useState(() => {
    try {
      return sessionStorage.getItem(TASK_HOME_RAIL_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const [productMenuAnchor, setProductMenuAnchor] = React.useState<null | HTMLElement>(null);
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

  const taskFlatNav: PrimaryNavItem[] = [
    { key: "task-yourwork", text: "Your work", icon: <PersonIcon fontSize="small" />, path: "/app/your-work" },
    { key: "task-overview", text: "Tasks", icon: <DashboardIcon fontSize="small" />, path: "/app/tasks/all-tasks" },
    { key: "task-projects", text: "Projects", icon: <AccountTree fontSize="small" />, path: "/app/projects" },
    { key: "task-requests", text: "Requests", icon: <EditNote fontSize="small" />, path: "/app/requests" },
    { key: "task-reports", text: "Reports", icon: <Assessment fontSize="small" />, path: null },
    { key: "task-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
  ];

  const billingFlatNav: PrimaryNavItem[] = [
    { key: "bill-overview", text: "Overview", icon: <DashboardIcon fontSize="small" />, path: "/app/dashboard" },
    { key: "bill-quotes", text: "Quotes", icon: <Description fontSize="small" />, path: "/app/quotes/new" },
    { key: "bill-drafts", text: "Drafts", icon: <EditNote fontSize="small" />, path: "/app/drafts" },
    { key: "bill-invoices", text: "Invoices", icon: <Receipt fontSize="small" />, path: "/app/invoices" },
    { key: "bill-products", text: "Products", icon: <Inventory fontSize="small" />, path: "/app/products" },
    { key: "bill-payment", text: "Payment", icon: <Payment fontSize="small" />, path: "/app/bank-accounts" },
    { key: "bill-reports", text: "Reports", icon: <Assessment fontSize="small" />, path: null },
    { key: "bill-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
  ];

  const crmPrimaryNav: PrimaryNavItem[] = [
    { key: "crm-overview", text: "Overview", icon: <DashboardIcon fontSize="small" />, path: "/app/crm" },
    { key: "crm-contacts", text: "Contacts", icon: <Contacts fontSize="small" />, path: "/app/crm/contacts" },
    { key: "crm-pipeline", text: "Pipeline", icon: <AccountTree fontSize="small" />, path: "/app/crm/pipeline" },
    { key: "crm-clients", text: "Clients", icon: <People fontSize="small" />, path: "/app/crm/clients" },
    { key: "crm-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
  ];

  const marketingPrimaryNav: PrimaryNavItem[] = [
    { key: "mkt-overview", text: "Overview", icon: <DashboardIcon fontSize="small" />, path: "/app/marketing" },
    { key: "mkt-seo", text: "SEO", icon: <TrendingUp fontSize="small" />, path: "/app/marketing/seo" },
    { key: "mkt-meta", text: "Meta Ads", icon: <Campaign fontSize="small" />, path: "/app/marketing/meta" },
    { key: "mkt-google", text: "Google Ads", icon: <Insights fontSize="small" />, path: "/app/marketing/google-ads" },
    { key: "mkt-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
  ];

  const canEmsSupervise = user?.role === "OWNER" || user?.role === "ADMIN";

  // Monitoring = the desktop-agent surveillance area (supervisors only).
  const monitoringNav: PrimaryNavItem[] = [
    { key: "ems-supervise", text: "Supervise", icon: <SupervisedUserCircle fontSize="small" />, path: "/app/ems/supervise" },
    { key: "ems-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
  ];

  // HR = workforce management (overview, shifts, calendar, hiring, team & access).
  const hrNav: PrimaryNavItem[] = [
    { key: "ems-overview", text: "Overview", icon: <DashboardIcon fontSize="small" />, path: "/app/ems" },
    { key: "ems-shifts", text: "Shift", icon: <Schedule fontSize="small" />, path: "/app/ems/shifts" },
    { key: "ems-calendar", text: "Calendar", icon: <CalendarMonth fontSize="small" />, path: "/app/ems/calendar" },
    { key: "ems-hiring", text: "Hiring pipeline", icon: <PersonSearch fontSize="small" />, path: "/app/ems/hiring" },
    { key: "ems-team", text: "Team", icon: <People fontSize="small" />, path: "/app/team" },
    { key: "ems-users", text: "User accounts", icon: <GroupAdd fontSize="small" />, path: "/app/team/users" },
    { key: "ems-roles", text: "Roles & access", icon: <Security fontSize="small" />, path: "/app/team/roles" },
    { key: "ems-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
  ];

  const flatNavItems: PrimaryNavItem[] =
    workspace === "crm"
      ? crmPrimaryNav
      : workspace === "monitoring"
        ? monitoringNav
        : workspace === "hr"
          ? hrNav
          : workspace === "billing"
          ? billingFlatNav
          : workspace === "marketing"
            ? marketingPrimaryNav
            : taskFlatNav;

  const visiblePrimaryNav = React.useMemo(
    () =>
      flatNavItems.filter((item) => {
        const req = PRIMARY_NAV_PERMISSION[item.key];
        if (!req) return true;
        return hasPermission(req);
      }),
    [flatNavItems, hasPermission]
  );

  // Plain employees (a USER with no allocation/management powers) get a slim,
  // personal sidebar — no workspace switcher. Admins/managers keep the switcher.
  const isSlimEmployee =
    user?.role === "USER" &&
    !hasPermission("projects.manage") &&
    !hasPermission("requests.triage") &&
    !hasPermission("tasks.assign") &&
    !hasPermission("admin.users");

  const slimNav: PrimaryNavItem[] = React.useMemo(() => {
    const all: { perm: string; item: PrimaryNavItem }[] = [
      { perm: "tasks.view", item: { key: "emp-yourwork", text: "Your work", icon: <PersonIcon fontSize="small" />, path: "/app/your-work" } },
      { perm: "tasks.view", item: { key: "emp-tasks", text: "My tasks", icon: <DashboardIcon fontSize="small" />, path: "/app/tasks/all-tasks" } },
      { perm: "projects.view", item: { key: "emp-projects", text: "My projects", icon: <AccountTree fontSize="small" />, path: "/app/projects" } },
      { perm: "tasks.chat", item: { key: "emp-messages", text: "Messages", icon: <ChatIcon fontSize="small" />, path: "/app/tasks/group" } },
      { perm: "ems.view", item: { key: "emp-shifts", text: "My shifts", icon: <Schedule fontSize="small" />, path: "/app/ems/shifts" } },
      { perm: "ems.view", item: { key: "emp-calendar", text: "Calendar", icon: <CalendarMonth fontSize="small" />, path: "/app/ems/calendar" } },
    ];
    return all.filter((s) => hasPermission(s.perm)).map((s) => s.item);
  }, [hasPermission]);

  const navItems = isSlimEmployee ? slimNav : visiblePrimaryNav;

  const getPrimaryFromPath = (pathname: string, ws: WorkspaceId) => {
    if (ws === "crm") {
      if (pathname.startsWith("/app/settings")) return "crm-settings";
      if (pathname.startsWith("/app/crm/contacts")) return "crm-contacts";
      if (pathname.startsWith("/app/crm/pipeline")) return "crm-pipeline";
      if (pathname.startsWith("/app/crm/clients")) return "crm-clients";
      if (pathname.startsWith("/app/clients")) return "crm-clients";
      if (pathname.startsWith("/app/crm/tasks")) return "crm-overview";
      return "crm-overview";
    }
    if (ws === "monitoring") {
      if (pathname.startsWith("/app/settings")) return "ems-settings";
      return "ems-supervise";
    }
    if (ws === "hr") {
      if (pathname.startsWith("/app/settings")) return "ems-settings";
      if (pathname.startsWith("/app/team/roles")) return "ems-roles";
      if (pathname.startsWith("/app/team/users")) return "ems-users";
      if (pathname.startsWith("/app/team")) return "ems-team";
      if (pathname.startsWith("/app/ems/shifts")) return "ems-shifts";
      if (pathname.startsWith("/app/ems/calendar")) return "ems-calendar";
      if (pathname.startsWith("/app/ems/hiring")) return "ems-hiring";
      if (pathname.startsWith("/app/ems")) return "ems-overview";
      return "ems-overview";
    }
    if (ws === "marketing") {
      if (pathname.startsWith("/app/settings")) return "mkt-settings";
      if (pathname.startsWith("/app/marketing/seo")) return "mkt-seo";
      if (pathname.startsWith("/app/marketing/meta")) return "mkt-meta";
      if (pathname.startsWith("/app/marketing/google-ads")) return "mkt-google";
      return "mkt-overview";
    }
    if (ws === "billing") {
      if (pathname.startsWith("/app/settings")) return "bill-settings";
      if (pathname.startsWith("/app/dashboard")) return "bill-overview";
      if (pathname.startsWith("/app/quotes")) return "bill-quotes";
      if (pathname.startsWith("/app/drafts")) return "bill-drafts";
      if (pathname.startsWith("/app/invoices")) return "bill-invoices";
      if (pathname.startsWith("/app/products")) return "bill-products";
      if (pathname.startsWith("/app/bank-accounts")) return "bill-payment";
      return "bill-overview";
    }
    if (pathname.startsWith("/app/settings")) return "task-settings";
    if (pathname.startsWith("/app/your-work")) return "task-yourwork";
    if (pathname.startsWith("/app/projects")) return "task-projects";
    if (pathname.startsWith("/app/requests")) return "task-requests";
    if (pathname.startsWith("/app/tasks/all-tasks") || pathname === "/app/tasks/overview") return "task-overview";
    if (pathname.startsWith("/app/clients")) return "task-overview";
    return "task-overview";
  };

  const [activePrimary, setActivePrimary] = React.useState(() =>
    getPrimaryFromPath(location.pathname, workspaceFromPathname(location.pathname))
  );

  React.useEffect(() => {
    const ws = workspaceFromPathname(location.pathname);
    setActivePrimary(getPrimaryFromPath(location.pathname, ws));
  }, [location.pathname]);

  React.useEffect(() => {
    const p = location.pathname;
    if (p.startsWith("/app/tasks")) persistWorkspace("task");
    else if (p.startsWith("/app/marketing")) persistWorkspace("marketing");
    else if (p.startsWith("/app/crm")) persistWorkspace("crm");
    else if (p.startsWith("/app/ems/supervise")) persistWorkspace("monitoring");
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
      case "monitoring":
        return <SupervisedUserCircle fontSize="small" />;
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

  const border = shellTokens.sidebarBorder;
  const mutedColor = shellTokens.navMuted;

  const drawer = (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: shellTokens.sidebarBg,
        borderRight: border,
      }}
    >
      <Box sx={{ px: 2, py: 2.25, borderBottom: border }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 1.5 }}>
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 1.5,
              background: `linear-gradient(135deg, ${flowColors.primaryLight} 0%, ${flowColors.primary} 100%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              boxShadow: "0 4px 12px rgba(37, 99, 235, 0.35)",
            }}
          >
            <GridView sx={{ fontSize: 20 }} />
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: "-0.03em", color: flowPage.text, lineHeight: 1.1 }}>
            {company?.name || "Kamaan"}
          </Typography>
        </Box>
        {!isSlimEmployee && <Button
          fullWidth
          disableRipple
          onClick={(e) => setProductMenuAnchor(e.currentTarget)}
          endIcon={<ExpandMore sx={{ color: mutedColor, flexShrink: 0 }} />}
          aria-haspopup="menu"
          aria-expanded={Boolean(productMenuAnchor)}
          sx={{
            justifyContent: "space-between",
            textTransform: "none",
            px: 1.25,
            py: 0.85,
            color: flowPage.text,
            borderRadius: 2,
            border: `1px solid ${flowPage.border}`,
            bgcolor: "action.hover",
            boxShadow: "none",
            "&:hover": { bgcolor: shellTokens.navHoverBg, borderColor: flowPage.border, boxShadow: "none" },
          }}
        >
          <Box sx={{ textAlign: "left", minWidth: 0, overflow: "hidden" }}>
            <Typography
              variant="caption"
              sx={{ display: "block", letterSpacing: "0.08em", color: mutedColor, fontSize: "0.65rem", lineHeight: 1.2 }}
            >
              WORKSPACE
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700, color: flowPage.text, lineHeight: 1.25 }} noWrap>
              {WORKSPACE_LABELS[workspace].title}
            </Typography>
          </Box>
        </Button>}
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", py: 1.5, px: 1.25, minHeight: 0 }}>
        <List dense sx={{ py: 0 }}>
          {navItems.map((item) => {
            const isActive = isSlimEmployee
              ? !!item.path && location.pathname.startsWith(item.path)
              : activePrimary === item.key;
            return (
              <ListItemButton
                key={`flat-nav-${item.key}`}
                disabled={!item.path}
                selected={isActive}
                onClick={() => {
                  setActivePrimary(item.key);
                  if (!item.path) return;
                  navigate(item.path);
                  setMobileOpen(false);
                }}
                sx={{
                  borderRadius: 2,
                  mb: 0.35,
                  py: 0.85,
                  color: mutedColor,
                  "&:hover": { bgcolor: shellTokens.navHoverBg, color: flowPage.text },
                  "& .MuiListItemIcon-root": { minWidth: 34, color: "inherit" },
                  "&.Mui-selected": {
                    bgcolor: shellTokens.navActiveBg,
                    color: shellTokens.navActiveColor,
                    "&:hover": { bgcolor: shellTokens.navActiveBg },
                    "& .MuiListItemIcon-root": { color: shellTokens.navActiveColor },
                  },
                  "&.Mui-disabled": { opacity: 0.5, color: mutedColor },
                }}
              >
                <ListItemIcon>{item.icon}</ListItemIcon>
                <ListItemText primary={item.text} primaryTypographyProps={{ fontSize: "0.875rem", fontWeight: isActive ? 600 : 500 }} />
              </ListItemButton>
            );
          })}
        </List>
      </Box>

      {!isSlimEmployee && (
        <Box
          sx={{
            mx: 1.25,
            mb: 1.25,
            p: 1.5,
            borderRadius: 2,
            background: `linear-gradient(135deg, ${flowColors.primary} 0%, ${flowColors.primaryDark} 100%)`,
            color: "#fff",
          }}
        >
          <Typography variant="caption" sx={{ opacity: 0.9, fontWeight: 600, letterSpacing: "0.04em" }}>
            Workspace
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.25, lineHeight: 1.35 }}>
            {WORKSPACE_LABELS[workspace].subtitle}
          </Typography>
        </Box>
      )}

      <Box sx={{ p: 2, borderTop: border }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: flowColors.primary, fontSize: "0.875rem" }}>
            {user?.name?.[0] || user?.email?.[0] || "U"}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={600} noWrap sx={{ color: flowPage.text }}>
              {user?.name || "User"}
            </Typography>
            <Typography variant="caption" noWrap display="block" sx={{ color: mutedColor }}>
              {user?.email}
            </Typography>
          </Box>
        </Box>
        <Button
          fullWidth
          startIcon={<Logout />}
          onClick={handleLogout}
          sx={{ mt: 1.25, textTransform: "none", color: mutedColor, justifyContent: "flex-start", px: 0.5 }}
        >
          Log out
        </Button>
      </Box>
    </Box>
  );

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
            px: { xs: 2, sm: 3 },
            py: 1.5,
            display: "flex",
            alignItems: "center",
            gap: 2,
            position: "sticky",
            top: 0,
            zIndex: 10,
            boxShadow: "0 1px 0 rgba(15, 23, 42, 0.04)",
          }}
        >
          <IconButton sx={{ display: { md: "none" } }} onClick={() => setMobileOpen(true)} edge="start">
            <MenuIcon />
          </IconButton>
          <Button
            variant="outlined"
            color="inherit"
            endIcon={<ExpandMore />}
            onClick={(e) => setProductMenuAnchor(e.currentTarget)}
            sx={{
              textTransform: "none",
              borderColor: "divider",
              borderRadius: 2,
              px: 1.5,
              py: 0.75,
              flexShrink: 0,
              alignItems: "flex-start",
            }}
          >
            <Box sx={{ textAlign: "left" }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.2, letterSpacing: "0.06em" }}>
                PRODUCT
              </Typography>
              <Typography variant="body2" fontWeight={700} color="text.primary">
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
                sx: { minWidth: 300, mt: 1, borderRadius: 2, zIndex: 1400 },
              },
            }}
            sx={{ zIndex: (theme) => theme.zIndex.modal + 2 }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", px: 2, pt: 1.5, pb: 0.5, letterSpacing: "0.08em" }}>
              SWITCH PRODUCT
            </Typography>
            {WORKSPACE_MENU_ORDER.filter((id) => id !== "monitoring" || canEmsSupervise).map((id) => (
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
          <TextField
            size="small"
            placeholder="Search…"
            sx={{
              flex: 1,
              minWidth: 0,
              maxWidth: { xs: 520, md: "none" },
              "& .MuiOutlinedInput-root": { borderRadius: 3, bgcolor: shellTokens.searchBg, border: `1px solid ${flowPage.border}` },
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ color: "text.secondary", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
            ⌘K
          </Typography>
          <Box sx={{ flex: 1 }} />
          <ThemeModeToggle />
          <IconButton size="small" sx={{ color: "text.secondary" }}>
            <NotificationsNone />
          </IconButton>
          <Button
            variant="text"
            endIcon={<ExpandMore />}
            onClick={(e) => setAnchorEl(e.currentTarget)}
            sx={{ textTransform: "none", color: "text.primary", fontWeight: 600 }}
          >
            {user?.name || user?.email?.split("@")[0] || "Account"}{userDisplayId ? ` (${userDisplayId})` : ""}
          </Button>
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
            <MenuItem onClick={() => { setAnchorEl(null); navigate("/app/settings"); }}>Settings</MenuItem>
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
              <Box
                sx={{
                  display: { xs: "none", md: "flex" },
                  flexDirection: "column",
                  width: taskHomeRailOpen ? 288 : 52,
                  flexShrink: 0,
                  borderRight: shellTokens.sidebarBorder,
                  overflow: "hidden",
                  bgcolor: shellTokens.taskRailBg,
                  transition: "width 0.2s ease",
                }}
              >
                {taskHomeRailOpen ? (
                  <HomeSidebarPanel
                    paths={{ allTasks: CRM_TASK_PATHS.allTasks, group: CRM_TASK_PATHS.group }}
                    mutedColor={shellTokens.taskRailMuted}
                    activeBg={shellTokens.taskRailActive}
                    activeColor={shellTokens.taskRailActiveColor}
                    onToggleCollapse={() => {
                      try {
                        sessionStorage.setItem(TASK_HOME_RAIL_KEY, "0");
                      } catch {
                        /* ignore */
                      }
                      setTaskHomeRailOpen(false);
                    }}
                  />
                ) : (
                  <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", pt: 1, px: 0.5 }}>
                    <IconButton
                      size="small"
                      aria-label="Expand Home sidebar"
                      onClick={() => {
                        try {
                          sessionStorage.setItem(TASK_HOME_RAIL_KEY, "1");
                        } catch {
                          /* ignore */
                        }
                        setTaskHomeRailOpen(true);
                      }}
                      sx={{ color: shellTokens.taskRailMuted }}
                    >
                      <ChevronRight fontSize="small" />
                    </IconButton>
                  </Box>
                )}
              </Box>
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
