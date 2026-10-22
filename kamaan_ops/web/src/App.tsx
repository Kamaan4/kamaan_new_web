import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ColorModeProvider } from "./context/ColorModeContext";
import BillingThemeProvider from "./components/BillingThemeProvider";
import Login from "./pages/Login";
import Clients from "./pages/Clients";
import BillingPlans from "./pages/BillingPlans";
import BillableItems from "./pages/BillableItems";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Invoices from "./pages/Invoices";
import Drafts from "./pages/Drafts";
import InvoiceEdit from "./pages/InvoiceEdit";
import Quotes from "./pages/Quotes";
import QuoteDetail from "./pages/QuoteDetail";
import ClientDetail from "./pages/ClientDetail";
import BankAccounts from "./pages/BankAccounts";
import Settings from "./pages/Settings";
import Teams from "./pages/Teams";
import AllPeople from "./pages/AllPeople";
import TeamUsers from "./pages/TeamUsers";
import RolesPermissions from "./pages/RolesPermissions";
import GroupChat from "./pages/GroupChat";
import DirectChat from "./pages/DirectChat";
import TasksHome from "./pages/TasksHome";
import YourWork from "./pages/YourWork";
import Departments from "./pages/Departments";
import CrmOverview from "./pages/CrmOverview";
import CrmContacts from "./pages/CrmContacts";
import CrmPipeline from "./pages/CrmPipeline";
import SalesCockpit from "./pages/salesCockpit/SalesCockpit";
import EmsOverview from "./pages/EmsOverview";
import EmsShifts from "./pages/EmsShifts";
import EmsCalendar from "./pages/EmsCalendar";
import EmsHiring from "./pages/EmsHiring";
import MarketingOverview from "./pages/MarketingOverview";
import MarketingSeo from "./pages/MarketingSeo";
import MarketingReferrals from "./pages/MarketingReferrals";
import MarketingMeta from "./pages/MarketingMeta";
import MarketingGoogleAds from "./pages/MarketingGoogleAds";
import Projects from "./pages/Projects";
import ProjectDetail from "./pages/ProjectDetail";
import AllocationInbox from "./pages/AllocationInbox";
import ClientServicesBoard from "./pages/clientServices/ClientServicesBoard";
import ClientWorkspace from "./pages/clientServices/ClientWorkspace";
import ClientServicesSettings from "./pages/clientServices/ClientServicesSettings";
import PortalLogin from "./pages/portal/PortalLogin";
import PortalLayout from "./pages/portal/PortalLayout";
import PortalOverview from "./pages/portal/PortalOverview";
import PortalProject from "./pages/portal/PortalProject";
import PortalQuotes from "./pages/portal/PortalQuotes";
import PortalInvoices from "./pages/portal/PortalInvoices";
import PortalReport from "./pages/portal/PortalReport";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import AppIndexRedirect from "./components/AppIndexRedirect";
import { GoogleOAuthProvider } from "@react-oauth/google";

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
    <ColorModeProvider>
      <BillingThemeProvider>
        <AuthProvider>
          <BrowserRouter basename={routerBasename()}>
          <Routes>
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
              <Route path="home" element={<Navigate to="/app/tasks/all-tasks" replace />} />
              <Route path="home/group" element={<Navigate to="/app/tasks/group" replace />} />
              <Route path="home/all-tasks" element={<Navigate to="/app/tasks/all-tasks" replace />} />
              <Route path="tasks/overview" element={<Navigate to="/app/tasks/all-tasks" replace />} />
              <Route path="tasks/all-tasks" element={<TasksHome />} />
              <Route path="your-work" element={<YourWork />} />
              <Route path="departments" element={<Departments />} />
              <Route path="tasks/group" element={<GroupChat />} />
              <Route path="tasks/dm/:peerUserId" element={<DirectChat />} />
              {/* Backward-compatible aliases for older deep links */}
              <Route path="crm/tasks/overview" element={<Navigate to="/app/tasks/all-tasks" replace />} />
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
              <Route path="quotes" element={<Quotes />} />
              <Route path="quotes/new" element={<QuoteDetail />} />
              <Route path="quotes/:quoteId" element={<QuoteDetail />} />
              <Route path="invoices/new" element={<InvoiceEdit />} />
              <Route path="invoices/:id" element={<InvoiceEdit />} />
              <Route path="bank-accounts" element={<BankAccounts />} />
              <Route path="settings" element={<Settings />} />
              <Route path="team" element={<Teams />} />
              <Route path="team/people" element={<AllPeople />} />
              <Route path="team/users" element={<TeamUsers />} />
              <Route path="team/roles" element={<RolesPermissions />} />
              <Route path="crm/contacts" element={<CrmContacts />} />
              <Route path="crm/pipeline" element={<CrmPipeline />} />
              <Route path="sales" element={<SalesCockpit />} />
              <Route path="crm/prospects" element={<Navigate to="/app/sales" replace />} />
              <Route path="crm/clients" element={<Clients />} />
              <Route path="crm" element={<CrmOverview />} />
              <Route path="ems" element={<EmsOverview />} />
              <Route path="ems/shifts" element={<EmsShifts />} />
              <Route path="ems/calendar" element={<EmsCalendar />} />
              <Route path="ems/hiring" element={<EmsHiring />} />
              <Route path="marketing" element={<MarketingOverview />} />
              <Route path="marketing/seo" element={<MarketingSeo />} />
              <Route path="marketing/referrals" element={<MarketingReferrals />} />
              <Route path="marketing/meta" element={<MarketingMeta />} />
              <Route path="marketing/google-ads" element={<MarketingGoogleAds />} />
              <Route path="projects" element={<Projects />} />
              <Route path="projects/:projectId" element={<ProjectDetail />} />
              <Route path="requests" element={<AllocationInbox />} />
              {/* Client services mode */}
              <Route path="cs" element={<ClientServicesBoard />} />
              <Route path="cs/settings" element={<ClientServicesSettings />} />
              <Route path="cs/:serviceClientId" element={<ClientWorkspace />} />
              <Route path="cs/:serviceClientId/:section" element={<ClientWorkspace />} />
              <Route index element={<AppIndexRedirect />} />
            </Route>
            <Route path="/portal/login" element={<PortalLogin />} />
            <Route path="/portal" element={<PortalLayout />}>
              <Route index element={<PortalOverview />} />
              <Route path="projects/:projectId" element={<PortalProject />} />
              <Route path="quotes" element={<PortalQuotes />} />
              <Route path="invoices" element={<PortalInvoices />} />
              <Route path="report" element={<PortalReport />} />
            </Route>
            <Route path="/" element={<Navigate to="/login" replace />} />
          </Routes>
          </BrowserRouter>
        </AuthProvider>
      </BillingThemeProvider>
    </ColorModeProvider>
  );

  if (googleClientId) {
    return <GoogleOAuthProvider clientId={googleClientId}>{appTree}</GoogleOAuthProvider>;
  }
  return appTree;
}

export default App;
