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
  defaultPathForWorkspace,
  persistWorkspace,
  readStoredWorkspace,
  workspaceFromPathname,
} from "../workspace";
import { usersApi, type ColleagueRow } from "../utils/api";
import { flowColors } from "../theme/flowUpTheme";

const expandedDrawerWidth = 280;

/** Primary nav `key` → permission required to show the item (sidebar). */

export default function Layout() {
  const { user, company, logout, hasPermission } = useAuth();
  const shellTokens = useShellTokens();
  const flowPage = useFlowPage();
  const navigate = useNavigate();
  const location = useLocation();
  const workspace = workspaceFromPathname(location.pathname);
  const isFullHeightChat =
    /\/tasks\/dm\//.test(location.pathname) || /\/tasks\/group\/?$/.test(location.pathname);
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

  const canEmsSupervise = user?.role === "OWNER" || user?.role === "ADMIN";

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
  type NavSection = { header: string | null; items: NavLeaf[] };

  // One consolidated, role-aware sidebar. Employees get a curated subset;
  // managers/admins get every section (each item still permission-gated).
  const sections: NavSection[] = React.useMemo(() => {
    const dms: NavLeaf[] = colleagues.slice(0, 15).map((c) => ({
      key: `dm-${c.id}`, text: c.name || c.email, path: `/app/tasks/dm/${c.id}`, icon: <ChatIcon fontSize="small" />, perm: "tasks.chat",
    }));
    if (isSlimEmployee) {
      return [
        { header: null, items: [{ key: "yourwork", text: "Your work", path: "/app/your-work", icon: <PersonIcon fontSize="small" />, perm: "tasks.view" }] },
        { header: "Work", items: [
          { key: "tasks", text: "Tasks", path: "/app/tasks/all-tasks", icon: <DashboardIcon fontSize="small" />, perm: "tasks.view" },
          { key: "projects", text: "Projects", path: "/app/projects", icon: <AccountTree fontSize="small" />, perm: "projects.view" },
        ] },
        { header: "Messages", items: [{ key: "general", text: "General", path: "/app/tasks/group", icon: <ChatIcon fontSize="small" />, perm: "tasks.chat" }, ...dms] },
        { header: "My schedule", items: [
          { key: "shifts", text: "Shifts", path: "/app/ems/shifts", icon: <Schedule fontSize="small" />, perm: "ems.view" },
          { key: "calendar", text: "Calendar", path: "/app/ems/calendar", icon: <CalendarMonth fontSize="small" />, perm: "ems.view" },
        ] },
      ];
    }
    return [
      { header: null, items: [{ key: "yourwork", text: "Your work", path: "/app/your-work", icon: <PersonIcon fontSize="small" />, perm: "tasks.view" }] },
      { header: "Work", items: [
        { key: "tasks", text: "Tasks", path: "/app/tasks/all-tasks", icon: <DashboardIcon fontSize="small" />, perm: "tasks.view" },
        { key: "departments", text: "Departments", path: "/app/departments", icon: <People fontSize="small" />, perm: "departments.view" },
        { key: "projects", text: "Projects", path: "/app/projects", icon: <AccountTree fontSize="small" />, perm: "projects.view" },
        { key: "requests", text: "Requests", path: "/app/requests", icon: <EditNote fontSize="small" />, perm: "requests.triage" },
      ] },
      { header: "Messages", items: [{ key: "general", text: "General", path: "/app/tasks/group", icon: <ChatIcon fontSize="small" />, perm: "tasks.chat" }, ...dms] },
      { header: "Clients & money", items: [
        { key: "clients", text: "Clients", path: "/app/clients", icon: <People fontSize="small" />, perm: "clients.view" },
        { key: "pipeline", text: "Pipeline", path: "/app/crm/pipeline", icon: <AccountTree fontSize="small" />, perm: "crm.manage" },
        { key: "contacts", text: "Contacts", path: "/app/crm/contacts", icon: <Contacts fontSize="small" />, perm: "crm.manage" },
        { key: "invoices", text: "Invoices", path: "/app/invoices", icon: <Receipt fontSize="small" />, perm: "invoices.view" },
        { key: "quotes", text: "Quotes", path: "/app/quotes/new", icon: <Description fontSize="small" />, perm: "quotes.view" },
        { key: "drafts", text: "Drafts", path: "/app/drafts", icon: <EditNote fontSize="small" />, perm: "invoices.view" },
        { key: "products", text: "Products", path: "/app/products", icon: <Inventory fontSize="small" />, perm: "products.view" },
        { key: "payments", text: "Payments", path: "/app/bank-accounts", icon: <Payment fontSize="small" />, perm: "bank_accounts.view" },
      ] },
      { header: "Team", items: [
        { key: "hr", text: "Overview", path: "/app/ems", icon: <DashboardIcon fontSize="small" />, perm: "ems.view" },
        { key: "shifts", text: "Shifts", path: "/app/ems/shifts", icon: <Schedule fontSize="small" />, perm: "ems.view" },
        { key: "calendar", text: "Calendar", path: "/app/ems/calendar", icon: <CalendarMonth fontSize="small" />, perm: "ems.view" },
        { key: "hiring", text: "Hiring", path: "/app/ems/hiring", icon: <PersonSearch fontSize="small" />, perm: "ems.manage" },
        { key: "people", text: "People", path: "/app/team", icon: <People fontSize="small" />, perm: "tasks.chat" },
        { key: "users", text: "User accounts", path: "/app/team/users", icon: <GroupAdd fontSize="small" />, perm: "admin.users" },
        { key: "roles", text: "Roles & access", path: "/app/team/roles", icon: <Security fontSize="small" />, perm: "admin.roles" },
      ] },
      { header: "Marketing", items: [
        { key: "mkt", text: "Overview", path: "/app/marketing", icon: <Campaign fontSize="small" />, perm: "crm.view" },
        { key: "seo", text: "SEO", path: "/app/marketing/seo", icon: <TrendingUp fontSize="small" />, perm: "crm.view" },
        { key: "meta", text: "Meta Ads", path: "/app/marketing/meta", icon: <Campaign fontSize="small" />, perm: "crm.view" },
        { key: "google", text: "Google Ads", path: "/app/marketing/google-ads", icon: <Insights fontSize="small" />, perm: "crm.view" },
      ] },
      { header: "Oversight", items: [
        { key: "monitoring", text: "Monitoring", path: "/app/ems/supervise", icon: <SupervisedUserCircle fontSize="small" />, perm: "ems.supervise" },
        { key: "settings", text: "Settings", path: "/app/settings", icon: <Settings fontSize="small" />, perm: "settings.company" },
      ] },
    ];
  }, [isSlimEmployee, colleagues]);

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
        {false && <Button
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
        {sections.map((section, si) => {
          const items = section.items.filter((it) => !it.perm || hasPermission(it.perm));
          if (items.length === 0) return null;
          return (
            <Box key={`sec-${si}`} sx={{ mb: 0.25 }}>
              {section.header && (
                <Typography
                  variant="caption"
                  sx={{ display: "block", px: 1.5, pt: 1.25, pb: 0.25, color: mutedColor, fontSize: "0.62rem", letterSpacing: "0.08em", textTransform: "uppercase" }}
                >
                  {section.header}
                </Typography>
              )}
              <List dense sx={{ py: 0 }}>
                {items.map((item) => {
                  const isActive =
                    !!item.path && (location.pathname === item.path || location.pathname.startsWith(item.path + "/"));
                  return (
                    <ListItemButton
                      key={item.key}
                      disabled={!item.path}
                      selected={isActive}
                      onClick={() => {
                        if (!item.path) return;
                        navigate(item.path);
                        setMobileOpen(false);
                      }}
                      sx={{
                        borderRadius: 2,
                        mb: 0.3,
                        py: 0.65,
                        color: mutedColor,
                        "&:hover": { bgcolor: shellTokens.navHoverBg, color: flowPage.text },
                        "& .MuiListItemIcon-root": { minWidth: 32, color: "inherit" },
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
                      <ListItemText primary={item.text} primaryTypographyProps={{ fontSize: "0.85rem", fontWeight: isActive ? 600 : 500, noWrap: true }} />
                    </ListItemButton>
                  );
                })}
              </List>
            </Box>
          );
        })}
      </Box>

      {false && (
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
