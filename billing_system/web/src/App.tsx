import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider, createTheme, CssBaseline } from "@mui/material";
import { AuthProvider } from "./context/AuthContext";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Clients from "./pages/Clients";
import BillingPlans from "./pages/BillingPlans";
import BillableItems from "./pages/BillableItems";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Invoices from "./pages/Invoices";
import Drafts from "./pages/Drafts";
import InvoiceEdit from "./pages/InvoiceEdit";
import QuoteNew from "./pages/QuoteNew";
import QuoteDetail from "./pages/QuoteDetail";
import ClientDetail from "./pages/ClientDetail";
import BankAccounts from "./pages/BankAccounts";
import Settings from "./pages/Settings";
import Teams from "./pages/Teams";
import AllPeople from "./pages/AllPeople";
import TeamUsers from "./pages/TeamUsers";
import RolesPermissions from "./pages/RolesPermissions";
import KanbanBoard from "./pages/KanbanBoard";
import GroupChat from "./pages/GroupChat";
import DirectChat from "./pages/DirectChat";
import AllTasksBoard from "./pages/AllTasksBoard";
import CrmOverview from "./pages/CrmOverview";
import CrmContacts from "./pages/CrmContacts";
import CrmPipeline from "./pages/CrmPipeline";
import EmsOverview from "./pages/EmsOverview";
import EmsSupervise from "./pages/EmsSupervise";
import EmsShifts from "./pages/EmsShifts";
import EmsCalendar from "./pages/EmsCalendar";
import EmsHiring from "./pages/EmsHiring";
import EmsEmployeeAgent from "./pages/EmsEmployeeAgent";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminEmsSuperviseRoute from "./components/AdminEmsSuperviseRoute";
import { GoogleOAuthProvider } from "@react-oauth/google";

const theme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#1e3a5f",
      light: "#2d4a6f",
      dark: "#152a45",
    },
    secondary: {
      main: "#ec4899",
      light: "#f472b6",
      dark: "#db2777",
    },
    background: {
      default: "#f4f6f9",
      paper: "#ffffff",
    },
    text: {
      primary: "#1e293b",
      secondary: "#64748b",
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h4: {
      fontWeight: 700,
      letterSpacing: "-0.02em",
    },
    h5: {
      fontWeight: 600,
      letterSpacing: "-0.01em",
    },
    button: {
      textTransform: "none",
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          padding: "10px 24px",
          boxShadow: "none",
          "&:hover": {
            boxShadow: "0 4px 12px rgba(99, 102, 241, 0.3)",
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          boxShadow:
            "0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06)",
          transition: "all 0.3s ease",
          "&:hover": {
            boxShadow:
              "0 10px 25px rgba(0, 0, 0, 0.1), 0 4px 10px rgba(0, 0, 0, 0.06)",
            transform: "translateY(-2px)",
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 16,
        },
      },
    },
  },
});

const googleClientId = process.env.REACT_APP_GOOGLE_CLIENT_ID || "";

function routerBasename(): string | undefined {
  const raw = (process.env.PUBLIC_URL || "").replace(/\/$/, "");
  if (!raw || raw === "/") return undefined;
  if (raw.startsWith("/")) return raw;
  try {
    const p = new URL(raw).pathname.replace(/\/$/, "");
    return p && p !== "/" ? p : undefined;
  } catch {
    return undefined;
  }
}

function App() {
  const appTree = (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <BrowserRouter basename={routerBasename()}>
          <Routes>
            <Route path="/signup" element={<Signup />} />
            <Route path="/login" element={<Login />} />
            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="home" element={<Navigate to="/app/tasks/overview" replace />} />
              <Route path="home/group" element={<Navigate to="/app/tasks/group" replace />} />
              <Route path="home/all-tasks" element={<Navigate to="/app/tasks/all-tasks" replace />} />
              <Route path="tasks/overview" element={<Dashboard />} />
              <Route path="tasks/all-tasks" element={<AllTasksBoard />} />
              <Route path="tasks/group" element={<GroupChat />} />
              <Route path="tasks/dm/:peerUserId" element={<DirectChat />} />
              {/* Backward-compatible aliases for older deep links */}
              <Route path="crm/tasks/overview" element={<Navigate to="/app/tasks/overview" replace />} />
              <Route path="crm/tasks/all-tasks" element={<Navigate to="/app/tasks/all-tasks" replace />} />
              <Route path="crm/tasks/group" element={<Navigate to="/app/tasks/group" replace />} />
              <Route path="clients" element={<Clients />} />
              <Route path="clients/:clientId" element={<ClientDetail />} />
              <Route path="products" element={<Products />} />
              <Route
                path="clients/:clientId/billing-plans"
                element={<BillingPlans />}
              />
              <Route
                path="clients/:clientId/billable-items"
                element={<BillableItems />}
              />
              <Route path="invoices" element={<Invoices />} />
              <Route path="drafts" element={<Drafts />} />
              <Route path="quotes/new" element={<QuoteNew />} />
              <Route path="quotes/:quoteId" element={<QuoteDetail />} />
              <Route path="invoices/new" element={<InvoiceEdit />} />
              <Route path="invoices/:id" element={<InvoiceEdit />} />
              <Route path="bank-accounts" element={<BankAccounts />} />
              <Route path="settings" element={<Settings />} />
              <Route path="team" element={<Teams />} />
              <Route path="team/people" element={<AllPeople />} />
              <Route path="team/users" element={<TeamUsers />} />
              <Route path="team/roles" element={<RolesPermissions />} />
              <Route path="sales/kanban" element={<KanbanBoard />} />
              <Route path="space/:spaceName/file/:fileName" element={<KanbanBoard />} />
              <Route path="crm/contacts" element={<CrmContacts />} />
              <Route path="crm/pipeline" element={<CrmPipeline />} />
              <Route path="crm/clients" element={<Clients />} />
              <Route path="crm" element={<CrmOverview />} />
              <Route path="ems" element={<EmsOverview />} />
              <Route
                path="ems/supervise"
                element={
                  <AdminEmsSuperviseRoute>
                    <EmsSupervise />
                  </AdminEmsSuperviseRoute>
                }
              />
              <Route
                path="ems/supervise/:userId/agent"
                element={
                  <AdminEmsSuperviseRoute>
                    <EmsEmployeeAgent />
                  </AdminEmsSuperviseRoute>
                }
              />
              <Route path="ems/shifts" element={<EmsShifts />} />
              <Route path="ems/calendar" element={<EmsCalendar />} />
              <Route path="ems/hiring" element={<EmsHiring />} />
              <Route index element={<Navigate to="dashboard" replace />} />
            </Route>
            <Route path="/" element={<Navigate to="/login" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );

  if (googleClientId) {
    return <GoogleOAuthProvider clientId={googleClientId}>{appTree}</GoogleOAuthProvider>;
  }
  return appTree;
}

export default App;
