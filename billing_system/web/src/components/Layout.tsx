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
  ViewKanban,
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
} from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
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

const expandedDrawerWidth = 360;

/** Primary nav `key` → permission required to show the item (sidebar). */
const PRIMARY_NAV_PERMISSION: Record<string, string> = {
  "task-overview": "tasks.view",
  "task-kanban": "tasks.kanban",
  "task-team": "tasks.chat",
  "task-users": "admin.users",
  "task-roles": "admin.roles",
  "task-settings": "settings.company",
  "bill-quotes": "quotes.view",
  "bill-drafts": "invoices.view",
  "bill-invoices": "invoices.view",
  "bill-products": "products.view",
  "bill-payment": "bank_accounts.view",
  "bill-roles": "admin.roles",
  "bill-settings": "settings.company",
  "crm-overview": "crm.view",
  "crm-contacts": "crm.manage",
  "crm-pipeline": "crm.manage",
  "crm-clients": "clients.view",
  "crm-roles": "admin.roles",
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
  const navigate = useNavigate();
  const location = useLocation();
  const workspace = workspaceFromPathname(location.pathname);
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
    { key: "task-overview", text: "Overview", icon: <DashboardIcon fontSize="small" />, path: "/app/tasks/overview" },
    { key: "task-kanban", text: "Kanban", icon: <ViewKanban fontSize="small" />, path: "/app/sales/kanban" },
    { key: "task-team", text: "Team", icon: <People fontSize="small" />, path: "/app/team" },
    { key: "task-users", text: "User accounts", icon: <GroupAdd fontSize="small" />, path: "/app/team/users" },
    { key: "task-roles", text: "Roles & access", icon: <Security fontSize="small" />, path: "/app/team/roles" },
    { key: "task-reports", text: "Reports", icon: <Assessment fontSize="small" />, path: null },
    { key: "task-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
  ];

  const billingFlatNav: PrimaryNavItem[] = [
    { key: "bill-quotes", text: "Quotes", icon: <Description fontSize="small" />, path: "/app/quotes/new" },
    { key: "bill-drafts", text: "Drafts", icon: <EditNote fontSize="small" />, path: "/app/drafts" },
    { key: "bill-invoices", text: "Invoices", icon: <Receipt fontSize="small" />, path: "/app/invoices" },
    { key: "bill-products", text: "Products", icon: <Inventory fontSize="small" />, path: "/app/products" },
    { key: "bill-payment", text: "Payment", icon: <Payment fontSize="small" />, path: "/app/bank-accounts" },
    { key: "bill-roles", text: "Roles & access", icon: <Security fontSize="small" />, path: "/app/team/roles" },
    { key: "bill-reports", text: "Reports", icon: <Assessment fontSize="small" />, path: null },
    { key: "bill-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
  ];

  const crmPrimaryNav: PrimaryNavItem[] = [
    { key: "crm-overview", text: "Overview", icon: <DashboardIcon fontSize="small" />, path: "/app/crm" },
    { key: "crm-contacts", text: "Contacts", icon: <Contacts fontSize="small" />, path: "/app/crm/contacts" },
    { key: "crm-pipeline", text: "Pipeline", icon: <AccountTree fontSize="small" />, path: "/app/crm/pipeline" },
    { key: "crm-clients", text: "Clients", icon: <People fontSize="small" />, path: "/app/crm/clients" },
    { key: "crm-roles", text: "Roles & access", icon: <Security fontSize="small" />, path: "/app/team/roles" },
    { key: "crm-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
  ];

  const canEmsSupervise = user?.role === "OWNER" || user?.role === "ADMIN";

  const emsPrimaryNav: PrimaryNavItem[] = React.useMemo(() => {
    const all: PrimaryNavItem[] = [
      { key: "ems-supervise", text: "Supervise", icon: <SupervisedUserCircle fontSize="small" />, path: "/app/ems/supervise" },
      { key: "ems-overview", text: "Overview", icon: <DashboardIcon fontSize="small" />, path: "/app/ems" },
      { key: "ems-shifts", text: "Shift", icon: <Schedule fontSize="small" />, path: "/app/ems/shifts" },
      { key: "ems-calendar", text: "Calendar", icon: <CalendarMonth fontSize="small" />, path: "/app/ems/calendar" },
      { key: "ems-hiring", text: "Hiring pipeline", icon: <PersonSearch fontSize="small" />, path: "/app/ems/hiring" },
      { key: "ems-team", text: "Team", icon: <People fontSize="small" />, path: "/app/team" },
      { key: "ems-users", text: "User accounts", icon: <GroupAdd fontSize="small" />, path: "/app/team/users" },
      { key: "ems-roles", text: "Roles & access", icon: <Security fontSize="small" />, path: "/app/team/roles" },
      { key: "ems-settings", text: "Settings", icon: <Settings fontSize="small" />, path: "/app/settings" },
    ];
    return canEmsSupervise ? all : all.filter((i) => i.key !== "ems-supervise");
  }, [canEmsSupervise]);

  const flatNavItems: PrimaryNavItem[] =
    workspace === "crm"
      ? crmPrimaryNav
      : workspace === "ems"
        ? emsPrimaryNav
        : workspace === "billing"
          ? billingFlatNav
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

  const getPrimaryFromPath = (pathname: string, ws: WorkspaceId) => {
    if (ws === "crm") {
      if (pathname.startsWith("/app/settings")) return "crm-settings";
      if (pathname.startsWith("/app/team/roles")) return "crm-roles";
      if (pathname.startsWith("/app/crm/contacts")) return "crm-contacts";
      if (pathname.startsWith("/app/crm/pipeline")) return "crm-pipeline";
      if (pathname.startsWith("/app/crm/clients")) return "crm-clients";
      if (pathname.startsWith("/app/clients")) return "crm-clients";
      if (pathname.startsWith("/app/crm/tasks")) return "crm-overview";
      return "crm-overview";
    }
    if (ws === "ems") {
      if (pathname.startsWith("/app/settings")) return "ems-settings";
      if (pathname.startsWith("/app/team/roles")) return "ems-roles";
      if (pathname.startsWith("/app/team/users")) return "ems-users";
      if (pathname.startsWith("/app/team")) return "ems-team";
      if (pathname.startsWith("/app/ems/supervise")) return "ems-supervise";
      if (pathname.startsWith("/app/ems/shifts")) return "ems-shifts";
      if (pathname.startsWith("/app/ems/calendar")) return "ems-calendar";
      if (pathname.startsWith("/app/ems/hiring")) return "ems-hiring";
      if (pathname.startsWith("/app/ems")) return "ems-overview";
      return "ems-overview";
    }
    if (ws === "billing") {
      if (pathname.startsWith("/app/settings")) return "bill-settings";
      if (pathname.startsWith("/app/team/roles")) return "bill-roles";
      if (pathname.startsWith("/app/quotes")) return "bill-quotes";
      if (pathname.startsWith("/app/drafts")) return "bill-drafts";
      if (pathname.startsWith("/app/invoices")) return "bill-invoices";
      if (pathname.startsWith("/app/products")) return "bill-products";
      if (pathname.startsWith("/app/bank-accounts")) return "bill-payment";
      return "bill-invoices";
    }
    if (pathname.startsWith("/app/settings")) return "task-settings";
    if (pathname.startsWith("/app/team/roles")) return "task-roles";
    if (pathname.startsWith("/app/team/users")) return "task-users";
    if (pathname.startsWith("/app/team")) return "task-team";
    if (pathname.startsWith("/app/dashboard") || pathname.startsWith("/app/tasks/") || pathname.startsWith("/app/crm/tasks")) return "task-overview";
    if (pathname.startsWith("/app/sales/kanban") || pathname.startsWith("/app/space/")) return "task-kanban";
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
    else if (p.startsWith("/app/crm")) persistWorkspace("crm");
    else if (p.startsWith("/app/ems")) persistWorkspace("ems");
    else if (p.startsWith("/app/team")) persistWorkspace("ems");
    else if (p.startsWith("/app/settings")) {
      /* keep stored workspace for sidebar */
    } else if (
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
      case "ems":
        return <GridView fontSize="small" />;
      case "billing":
        return <AttachMoney fontSize="small" />;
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

  const sidebarBg = "#0f1115";
  const sidebarPanelBg = "#13161b";
  const border = "1px solid rgba(255,255,255,0.08)";
  const activeBg = "rgba(126, 96, 255, 0.25)";
  const activeColor = "#f3f4f6";
  const mutedColor = "rgba(229, 231, 235, 0.7)";

  const drawer = (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: sidebarBg,
        borderRight: border,
      }}
    >
      <Box sx={{ px: 2.5, py: 2.5, borderBottom: border }}>
        <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: "-0.03em", color: "#f9fafb", fontFamily: '"Inter", system-ui, sans-serif' }}>
          {company?.name || "effix"}
        </Typography>
        <Button
            fullWidth
            disableRipple
            onClick={(e) => setProductMenuAnchor(e.currentTarget)}
            endIcon={<ExpandMore sx={{ color: mutedColor, flexShrink: 0 }} />}
            aria-haspopup="menu"
            aria-expanded={Boolean(productMenuAnchor)}
            sx={{
              justifyContent: "space-between",
              textTransform: "none",
              mt: 0.75,
              px: 1,
              py: 0.75,
              ml: -1,
              mr: -0.5,
              color: mutedColor,
              borderRadius: 1.5,
              border: "1px solid rgba(255,255,255,0.1)",
              bgcolor: "rgba(255,255,255,0.04)",
              "&:hover": { bgcolor: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.14)" },
            }}
          >
            <Box sx={{ textAlign: "left", minWidth: 0, overflow: "hidden" }}>
              <Typography
                variant="caption"
                sx={{ display: "block", letterSpacing: "0.08em", color: mutedColor, fontSize: "0.65rem", lineHeight: 1.2 }}
              >
                SWITCH PRODUCT
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700, color: activeColor, lineHeight: 1.25 }} noWrap>
                {WORKSPACE_LABELS[workspace].title}
              </Typography>
            </Box>
          </Button>
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", py: 1.25, px: 1, display: "flex", minHeight: 0 }}>
        <Box sx={{ flex: 1, minWidth: 0, borderRadius: 2, bgcolor: sidebarPanelBg, p: 1 }}>
          <List dense sx={{ py: 0 }}>
            {visiblePrimaryNav.map((item) => {
              const isActive = activePrimary === item.key;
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
                    borderRadius: 1.5,
                    mb: 0.25,
                    color: mutedColor,
                    "& .MuiListItemIcon-root": { minWidth: 34, color: "inherit" },
                    "&.Mui-selected": { bgcolor: activeBg, color: activeColor, "& .MuiListItemIcon-root": { color: activeColor } },
                    "&.Mui-disabled": { opacity: 0.55, color: mutedColor },
                  }}
                >
                  <ListItemIcon>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.text} primaryTypographyProps={{ fontSize: "0.875rem", fontWeight: 500 }} />
                </ListItemButton>
              );
            })}
          </List>
        </Box>
      </Box>

      <Box sx={{ p: 2, borderTop: border }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: "#4338ca", fontSize: "0.875rem" }}>
            {user?.name?.[0] || user?.email?.[0] || "U"}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={600} noWrap sx={{ color: "#f3f4f6" }}>
              {user?.name || "User"}{userDisplayId ? ` (${userDisplayId})` : ""}
            </Typography>
            <Typography variant="caption" noWrap display="block" sx={{ color: mutedColor }}>
              {user?.email}
            </Typography>
          </Box>
        </Box>
        <Button fullWidth startIcon={<Logout />} onClick={handleLogout} sx={{ mt: 1.5, textTransform: "none", color: mutedColor }}>
          Log out
        </Button>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "#f4f6f9" }}>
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

      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <Box
          component="header"
          sx={{
            bgcolor: "#fff",
            borderBottom: border,
            px: { xs: 2, sm: 3 },
            py: 1.5,
            display: "flex",
            alignItems: "center",
            gap: 2,
            position: "sticky",
            top: 0,
            zIndex: 10,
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
          <TextField
            size="small"
            placeholder="Search…"
            sx={{
              flex: 1,
              minWidth: 0,
              maxWidth: { xs: 520, md: "none" },
              "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: "#f8fafc" },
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
                  borderRight: "1px solid #e8eaed",
                  overflow: "hidden",
                  bgcolor: "#f5f5f7",
                  transition: "width 0.2s ease",
                }}
              >
                {taskHomeRailOpen ? (
                  <HomeSidebarPanel
                    paths={{ allTasks: CRM_TASK_PATHS.allTasks, group: CRM_TASK_PATHS.group }}
                    mutedColor="#5f6368"
                    activeBg="rgba(66, 133, 244, 0.14)"
                    activeColor="#1a73e8"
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
                      sx={{ color: "#5f6368" }}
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
                  overflow: "auto",
                  px: { xs: 2, sm: 2.5, md: 3, lg: 4 },
                  py: { xs: 2, sm: 2.5, md: 3 },
                }}
              >
                <Outlet />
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
