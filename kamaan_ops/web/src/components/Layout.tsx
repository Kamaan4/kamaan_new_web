import React from "react";
import { Outlet, useNavigate, useLocation, Link as RouterLink } from "react-router-dom";
import {
  Box,
  Typography,
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  Drawer,
  Tooltip,
  ButtonBase,
  Divider,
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
  NotificationsNone,
  Payment,
  Description,
  EditNote,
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
  HomeOutlined,
} from "@mui/icons-material";
import { useAuth } from "../context/AuthContext";
import { defaultPathForWorkspace, persistWorkspace, readStoredWorkspace } from "../workspace";
import { usersApi, type ColleagueRow } from "../utils/api";
import { ember } from "../theme/flowUpTheme";
import ClientServicesSidebar from "./ClientServicesSidebar";
import { CS_BASE } from "../pages/clientServices/sections";

const csDrawerWidth = 264;

type NavLeaf = { key: string; text: string; path: string | null; icon: React.ReactNode; perm?: string };
type NavSection = { key: string; label: string; icon: React.ReactNode; items: NavLeaf[] };

/** Small round icon button used in the top bar (bell, menu). */
const roundIconSx = {
  width: 40,
  height: 40,
  flexShrink: 0,
  border: `1px solid ${ember.borderStrong}`,
  bgcolor: ember.soft,
  color: ember.text,
  "&:hover": { bgcolor: "rgba(255,255,255,0.09)" },
};

export default function Layout() {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Two modes: Agency (sections across the top) and Client services (`/app/cs…`),
  // which keeps its own per-client sidebar.
  const isClientMode = location.pathname.startsWith(CS_BASE);
  const isFullHeightChat =
    /\/tasks\/dm\//.test(location.pathname) || /\/tasks\/group\/?$/.test(location.pathname);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  // Plain employees (a USER with no allocation/management powers) get a curated menu.
  const isSlimEmployee =
    user?.role === "USER" &&
    !hasPermission("projects.manage") &&
    !hasPermission("requests.triage") &&
    !hasPermission("tasks.assign") &&
    !hasPermission("admin.users");

  // Direct-message peers, shown as pages under Tasks.
  const [colleagues, setColleagues] = React.useState<ColleagueRow[]>([]);
  React.useEffect(() => {
    let alive = true;
    usersApi.colleagues().then((r) => alive && setColleagues(Array.isArray(r) ? r : [])).catch(() => {});
    return () => { alive = false; };
  }, []);

  const sections: NavSection[] = React.useMemo(() => {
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
    const home: NavSection = {
      key: "home", label: "Home", icon: <HomeOutlined fontSize="small" />, items: [
        { key: "home", text: "Home", path: "/app/dashboard", icon: <HomeOutlined fontSize="small" />, perm: "invoices.view" },
      ],
    };
    const schedule: NavSection = {
      key: "schedule", label: "My schedule", icon: <Schedule fontSize="small" />, items: [
        { key: "shifts", text: "Shifts", path: "/app/ems/shifts", icon: <Schedule fontSize="small" />, perm: "ems.view" },
        { key: "calendar", text: "Calendar", path: "/app/ems/calendar", icon: <CalendarMonth fontSize="small" />, perm: "ems.view" },
      ],
    };
    const sales: NavSection = {
      key: "sales", label: "Sales", icon: <PersonSearch fontSize="small" />, items: [
        { key: "cockpit", text: "Sales cockpit", path: "/app/sales", icon: <PersonSearch fontSize="small" />, perm: "sales.cockpit" },
      ],
    };
    const clients: NavSection = {
      key: "clients", label: "Clients", icon: <People fontSize="small" />, items: [
        { key: "clients", text: "Clients", path: "/app/clients", icon: <People fontSize="small" />, perm: "clients.view" },
        { key: "pipeline", text: "Pipeline", path: "/app/crm/pipeline", icon: <AccountTree fontSize="small" />, perm: "crm.manage" },
        { key: "contacts", text: "Contacts", path: "/app/crm/contacts", icon: <Contacts fontSize="small" />, perm: "crm.manage" },
      ],
    };
    if (isSlimEmployee) {
      return [
        { key: "tasks", label: "Tasks", icon: <Checklist fontSize="small" />, items: tasksItems.filter((i) => i.key !== "departments" && i.key !== "requests") },
        schedule,
        clients,
        sales,
      ];
    }
    return [
      home,
      { key: "tasks", label: "Tasks", icon: <Checklist fontSize="small" />, items: tasksItems },
      sales,
      clients,
      { key: "billing", label: "Billing", icon: <Receipt fontSize="small" />, items: [
        { key: "invoices", text: "Invoices", path: "/app/invoices", icon: <Receipt fontSize="small" />, perm: "invoices.view" },
        { key: "quotes", text: "Quotes", path: "/app/quotes", icon: <Description fontSize="small" />, perm: "quotes.view" },
        { key: "drafts", text: "Drafts", path: "/app/drafts", icon: <EditNote fontSize="small" />, perm: "invoices.view" },
        { key: "products", text: "Products", path: "/app/products", icon: <Inventory fontSize="small" />, perm: "products.view" },
        { key: "payments", text: "Payments", path: "/app/bank-accounts", icon: <Payment fontSize="small" />, perm: "bank_accounts.view" },
      ] },
      { key: "marketing", label: "Marketing", icon: <Campaign fontSize="small" />, items: [
        { key: "mkt", text: "Overview", path: "/app/marketing", icon: <Campaign fontSize="small" />, perm: "marketing.view" },
        { key: "seo", text: "SEO", path: "/app/marketing/seo", icon: <TrendingUp fontSize="small" />, perm: "marketing.view" },
        { key: "referrals", text: "Referral links", path: "/app/marketing/referrals", icon: <LinkIcon fontSize="small" />, perm: "marketing.view" },
        { key: "meta", text: "Meta Ads", path: "/app/marketing/meta", icon: <Campaign fontSize="small" />, perm: "marketing.view" },
        { key: "google", text: "Google Ads", path: "/app/marketing/google-ads", icon: <Insights fontSize="small" />, perm: "marketing.view" },
      ] },
      { key: "team", label: "Team", icon: <Groups fontSize="small" />, items: [
        { key: "hr", text: "Overview", path: "/app/ems", icon: <DashboardIcon fontSize="small" />, perm: "ems.view" },
        { key: "shifts", text: "Shifts", path: "/app/ems/shifts", icon: <Schedule fontSize="small" />, perm: "ems.view" },
        { key: "calendar", text: "Calendar", path: "/app/ems/calendar", icon: <CalendarMonth fontSize="small" />, perm: "ems.view" },
        { key: "hiring", text: "Hiring", path: "/app/ems/hiring", icon: <PersonSearch fontSize="small" />, perm: "ems.manage" },
        { key: "people", text: "People", path: "/app/team", icon: <People fontSize="small" />, perm: "tasks.chat" },
        { key: "users", text: "User accounts", path: "/app/team/users", icon: <GroupAdd fontSize="small" />, perm: "admin.users" },
        { key: "roles", text: "Roles & access", path: "/app/team/roles", icon: <Security fontSize="small" />, perm: "admin.roles" },
      ] },
      { key: "settings", label: "Settings", icon: <Settings fontSize="small" />, items: [
        { key: "settings", text: "Company settings", path: "/app/settings", icon: <Settings fontSize="small" />, perm: "settings.company" },
      ] },
    ];
  }, [isSlimEmployee, colleagues]);

  // Each section only shows when the account's role grants at least one of its pages.
  const visibleSections = sections
    .map((s) => ({ ...s, items: s.items.filter((it) => !it.perm || hasPermission(it.perm)) }))
    .filter((s) => s.items.length > 0);

  const isOn = (path: string | null) =>
    !!path && (location.pathname === path || location.pathname.startsWith(path + "/"));

  // Active section = the one whose page path is the longest match for the current URL.
  const activeSection = React.useMemo(() => {
    let best: (typeof visibleSections)[number] | undefined;
    let bestLen = -1;
    for (const s of visibleSections) {
      for (const it of s.items) {
        if (isOn(it.path) && it.path!.length > bestLen) { bestLen = it.path!.length; best = s; }
      }
    }
    return best;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleSections, location.pathname]);

  // Remember the last Agency area so the mode switch returns to it.
  React.useEffect(() => {
    const p = location.pathname;
    if (p.startsWith(CS_BASE) || p.startsWith("/app/settings")) return;
    if (p.startsWith("/app/tasks")) persistWorkspace("task");
    else if (p.startsWith("/app/marketing")) persistWorkspace("marketing");
    else if (p.startsWith("/app/crm")) persistWorkspace("crm");
    else if (p.startsWith("/app/ems") || p.startsWith("/app/team")) persistWorkspace("hr");
    else if (
      p.startsWith("/app/dashboard") ||
      p.startsWith("/app/quotes") ||
      p.startsWith("/app/drafts") ||
      p.startsWith("/app/invoices") ||
      p.startsWith("/app/products") ||
      p.startsWith("/app/bank-accounts")
    ) {
      persistWorkspace("billing");
    } else if (p.startsWith("/app/clients")) {
      if (readStoredWorkspace() !== "crm") persistWorkspace("task");
    } else if (p.startsWith("/app/")) persistWorkspace("task");
  }, [location.pathname]);

  const canClientServices = !isSlimEmployee && hasPermission("client_services.view");
  const switchMode = (mode: "agency" | "client") => {
    if ((mode === "client") === isClientMode) return;
    navigate(mode === "client" ? CS_BASE : defaultPathForWorkspace(readStoredWorkspace() ?? "task"));
    setMobileOpen(false);
  };

  const initial = (user?.name?.[0] || user?.email?.[0] || "U").toUpperCase();

  const modeSwitch = canClientServices ? (
    <Box
      role="group"
      aria-label="Dashboard mode"
      sx={{
        display: "inline-flex",
        p: "4px",
        gap: "4px",
        borderRadius: 999,
        bgcolor: "rgba(0,0,0,0.35)",
        border: `1px solid ${ember.borderStrong}`,
        flexShrink: 0,
      }}
    >
      {(["agency", "client"] as const).map((m) => {
        const on = (m === "client") === isClientMode;
        return (
          <ButtonBase
            key={m}
            onClick={() => switchMode(m)}
            aria-pressed={on}
            sx={{
              height: 32,
              px: 1.75,
              borderRadius: 999,
              fontSize: "0.8125rem",
              fontWeight: 600,
              color: on ? "#1a0802" : ember.textSecondary,
              background: on ? ember.buttonGradient : "transparent",
              boxShadow: on ? "0 4px 16px rgba(255,77,28,0.45)" : "none",
              "&:hover": { color: on ? "#1a0802" : "#fff" },
            }}
          >
            {m === "agency" ? "Agency" : "Clients"}
          </ButtonBase>
        );
      })}
    </Box>
  ) : null;

  const sectionNav = !isClientMode ? (
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        order: { xs: 10, md: 0 },
        width: { xs: "100%", md: "auto" },
        display: "flex",
        justifyContent: { xs: "flex-start", md: "center" },
        minWidth: 0,
        flex: { md: "1 1 auto" },
      }}
    >
      <Box
        sx={{
          display: "flex",
          gap: "6px",
          p: "5px",
          borderRadius: 999,
          bgcolor: "rgba(0,0,0,0.35)",
          border: `1px solid ${ember.borderStrong}`,
          overflowX: "auto",
          maxWidth: "100%",
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
        }}
      >
        {visibleSections.map((s) => {
          const on = activeSection?.key === s.key;
          const first = s.items[0]?.path || "/app";
          const pill = (
            <ButtonBase
              key={s.key}
              component={RouterLink}
              to={first}
              aria-label={on ? undefined : s.label}
              aria-current={on ? "page" : undefined}
              sx={{
                height: 40,
                minWidth: 40,
                px: on ? 2 : 0,
                pl: on ? 1.5 : 0,
                gap: 1,
                borderRadius: 999,
                flexShrink: 0,
                fontSize: "0.8125rem",
                fontWeight: 600,
                color: on ? "#fff" : "#c9c4ba",
                bgcolor: on ? "rgba(255,255,255,0.12)" : ember.soft,
                border: `1px solid ${on ? "rgba(255,255,255,0.20)" : "rgba(255,255,255,0.08)"}`,
                "&:hover": { color: "#fff", bgcolor: "rgba(255,255,255,0.09)" },
              }}
            >
              {s.icon}
              {on ? s.label : null}
            </ButtonBase>
          );
          return on ? pill : (
            <Tooltip key={s.key} title={s.label}>{pill}</Tooltip>
          );
        })}
      </Box>
    </Box>
  ) : null;

  // The active section's pages, as tab pills under the top bar.
  const subPages = !isClientMode && activeSection && activeSection.items.length > 1 ? (
    <Box
      component="nav"
      aria-label={`${activeSection.label} pages`}
      sx={{
        display: "flex",
        gap: 0.75,
        overflowX: "auto",
        pb: 0.5,
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
      }}
    >
      {activeSection.items.map((it) => {
        const on = isOn(it.path);
        return (
          <ButtonBase
            key={it.key}
            component={RouterLink}
            to={it.path || "#"}
            aria-current={on ? "page" : undefined}
            sx={{
              height: 36,
              px: 2,
              borderRadius: 999,
              flexShrink: 0,
              fontSize: "0.8125rem",
              fontWeight: 600,
              whiteSpace: "nowrap",
              color: on ? "#0a0a0a" : ember.text,
              bgcolor: on ? ember.text : ember.soft,
              border: `1px solid ${on ? ember.text : "rgba(255,255,255,0.12)"}`,
              "&:hover": { bgcolor: on ? ember.text : "rgba(255,255,255,0.09)" },
            }}
          >
            {it.text}
          </ButtonBase>
        );
      })}
    </Box>
  ) : null;

  const header = (
    <Box
      component="header"
      sx={{
        position: "relative",
        zIndex: 2,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        columnGap: 1.5,
        rowGap: 1.5,
        px: { xs: 2, md: 3, lg: 4 },
        pt: { xs: 1.5, md: 2 },
        pb: { xs: 1.5, md: 2 },
        borderBottom: `1px solid ${ember.border}`,
      }}
    >
      {isClientMode && (
        <IconButton sx={{ ...roundIconSx, display: { md: "none" } }} onClick={() => setMobileOpen(true)} aria-label="Open client menu">
          <MenuIcon fontSize="small" />
        </IconButton>
      )}
      <ButtonBase
        component={RouterLink}
        to={isClientMode ? CS_BASE : visibleSections[0]?.items[0]?.path || "/app"}
        aria-label="Kamaan home"
        sx={{ gap: 1.25, borderRadius: 2, flexShrink: 0, color: "#fff" }}
      >
        <Box
          sx={{
            width: 28,
            height: 28,
            borderRadius: "9px",
            background: ember.buttonGradient,
            boxShadow: "0 0 20px rgba(255,77,28,0.65)",
          }}
        />
        <Typography component="span" sx={{ fontWeight: 700, letterSpacing: "0.2em", fontSize: "0.95rem", display: { xs: "none", sm: "inline" } }}>
          KAMAAN
        </Typography>
      </ButtonBase>
      {modeSwitch}
      {sectionNav}
      <Box sx={{ flex: isClientMode ? 1 : { xs: 1, md: "0 0 auto" } }} />
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
        <IconButton
          aria-label="Notifications"
          onClick={() => navigate("/app/tasks/all-tasks?view=inbox")}
          sx={roundIconSx}
        >
          <NotificationsNone fontSize="small" />
        </IconButton>
        <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} aria-label="Account menu" sx={{ p: 0 }}>
          <Avatar
            sx={{
              width: 40,
              height: 40,
              fontSize: "0.9rem",
              fontWeight: 700,
              color: "#0a0a0a",
              background: "linear-gradient(135deg, #fffddb, #bbac97)",
              border: "2px solid rgba(255,255,255,0.2)",
            }}
          >
            {initial}
          </Avatar>
        </IconButton>
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={() => setAnchorEl(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          slotProps={{ paper: { sx: { mt: 1, minWidth: 220 } } }}
        >
          <Box sx={{ px: 2, py: 1.25 }}>
            <Typography variant="body2" fontWeight={600} noWrap>{user?.name || "User"}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">{user?.email}</Typography>
          </Box>
          <Divider />
          <MenuItem onClick={() => { setAnchorEl(null); navigate("/app/settings"); }}>
            <Settings sx={{ mr: 1 }} fontSize="small" />
            Settings
          </MenuItem>
          <MenuItem onClick={handleLogout}>
            <Logout sx={{ mr: 1 }} fontSize="small" />
            Log out
          </MenuItem>
        </Menu>
      </Box>
    </Box>
  );

  const csSidebar = <ClientServicesSidebar onNavigate={() => setMobileOpen(false)} />;

  return (
    <Box
      sx={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        maxHeight: "100dvh",
        overflow: "hidden",
        // `clip` (where supported) also stops the frame itself being scrolled by focus.
        "@supports (overflow: clip)": { overflow: "clip" },
        bgcolor: ember.page,
      }}
    >
      {/* The orange glow behind the top of every page */}
      <Box aria-hidden sx={{ position: "absolute", inset: "0 0 auto 0", height: "min(760px, 100%)", background: ember.glow, pointerEvents: "none", zIndex: 0 }} />

      {header}

      <Box sx={{ position: "relative", zIndex: 1, flex: 1, minHeight: 0, display: "flex" }}>
        {isClientMode && (
          <>
            <Drawer
              variant="temporary"
              open={mobileOpen}
              onClose={() => setMobileOpen(false)}
              ModalProps={{ keepMounted: true }}
              sx={{ display: { xs: "block", md: "none" }, "& .MuiDrawer-paper": { width: csDrawerWidth, boxSizing: "border-box" } }}
            >
              {csSidebar}
            </Drawer>
            <Box sx={{ display: { xs: "none", md: "block" }, width: csDrawerWidth, flexShrink: 0 }}>
              {csSidebar}
            </Box>
          </>
        )}

        <Box
          component="main"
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
          <Box
            sx={{
              width: "100%",
              maxWidth: isFullHeightChat ? "none" : 1320,
              mx: "auto",
              flex: isFullHeightChat ? 1 : "0 0 auto",
              minHeight: isFullHeightChat ? 0 : undefined,
              display: "flex",
              flexDirection: "column",
              gap: subPages ? 2.5 : 0,
              ...(isFullHeightChat ? { overflow: "hidden" } : {}),
            }}
          >
            {subPages}
            {isFullHeightChat ? (
              <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                <Outlet />
              </Box>
            ) : (
              <Box sx={{ minWidth: 0 }}>
                <Outlet />
              </Box>
            )}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
