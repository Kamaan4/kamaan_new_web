/**
 * Client portal API — a separate auth surface from the staff app.
 * Tokens are stored under their own key so a client session can never be
 * confused with a staff session.
 */
import { ApiError, getApiBase } from './api';

const PORTAL_TOKEN_KEY = 'portal_token';

export function getPortalToken(): string | null {
  return sessionStorage.getItem(PORTAL_TOKEN_KEY) ?? localStorage.getItem(PORTAL_TOKEN_KEY);
}
export function setPortalToken(token: string) {
  sessionStorage.setItem(PORTAL_TOKEN_KEY, token);
}
export function clearPortalToken() {
  sessionStorage.removeItem(PORTAL_TOKEN_KEY);
  localStorage.removeItem(PORTAL_TOKEN_KEY);
}

async function portalRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getPortalToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${getApiBase()}${endpoint}`, { ...options, headers });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new ApiError(error.message || 'Request failed', error.code);
  }
  if (response.status === 204 || response.headers.get('content-length') === '0') return undefined as T;
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

export type PortalProfile = {
  id: string;
  name: string;
  email: string;
  clientId: string;
  clientName: string;
  companyName: string;
};

export type PortalProject = {
  id: string;
  name: string;
  description: string;
  status: string;
  dueAt: string | null;
  progress: number;
};

export type PortalDeliverable = {
  id: string;
  title: string;
  description: string;
  status: string;
  dueAt: string | null;
  clientDecision: string | null;
  clientDecisionNote: string | null;
};

export type PortalQuote = {
  id: string;
  quoteNumber: string;
  title: string;
  status: string;
  totalCents: number;
  currency: string;
  issueDate: string;
  dueDate?: string | null;
};

export type PortalInvoice = {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  totalCents: number;
  amountPaidCents: number;
  dueCents: number;
  issueDate: string;
  dueDate: string | null;
};

export type PortalMessage = {
  id: string;
  projectId: string;
  senderType: 'STAFF' | 'CLIENT';
  senderName: string;
  body: string;
  createdAt: string | null;
};

export type PortalMonthlyReport = {
  client: { id: string; name: string };
  period: { month: string; label: string };
  projects: Array<{ name: string; status: string; progress: number; dueAt: string | null }>;
  work: {
    tasksCompleted: number;
    completedTasks: Array<{ title: string; project: string; completedAt: string }>;
    deliverablesShipped: number;
    deliverables: Array<{ title: string; project: string; approved: boolean }>;
    hoursLogged: number;
    billableHours: number;
    clientMessages: number;
  };
  billing: {
    currency: string;
    invoiceCount: number;
    invoicedTotal: number;
    paidTotal: number;
    invoices: Array<{
      number: string;
      status: string;
      total: number;
      paid: number;
      issuedOn: string;
    }>;
  };
  marketing: null;
};

export const portalApi = {
  login: (email: string, password: string) =>
    portalRequest<{ token: string; profile: PortalProfile }>('/portal/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => portalRequest<PortalProfile>('/portal/me'),
  projects: () => portalRequest<PortalProject[]>('/portal/projects'),
  project: (id: string) =>
    portalRequest<PortalProject & { deliverables: PortalDeliverable[] }>(`/portal/projects/${encodeURIComponent(id)}`),
  approve: (taskId: string) =>
    portalRequest<PortalDeliverable>(`/portal/tasks/${encodeURIComponent(taskId)}/approve`, { method: 'POST' }),
  requestChanges: (taskId: string, note: string) =>
    portalRequest<PortalDeliverable>(`/portal/tasks/${encodeURIComponent(taskId)}/request-changes`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  createRequest: (data: { title: string; description?: string; projectId?: string }) =>
    portalRequest<{ id: string; title: string; status: string }>('/portal/requests', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  quotes: () => portalRequest<PortalQuote[]>('/portal/quotes'),
  approveQuote: (id: string) =>
    portalRequest<PortalQuote>(`/portal/quotes/${encodeURIComponent(id)}/approve`, { method: 'POST' }),
  declineQuote: (id: string) =>
    portalRequest<PortalQuote>(`/portal/quotes/${encodeURIComponent(id)}/decline`, { method: 'POST' }),
  invoices: () => portalRequest<PortalInvoice[]>('/portal/invoices'),
  report: (month?: string) => {
    const q = month ? `?month=${encodeURIComponent(month)}` : '';
    return portalRequest<PortalMonthlyReport>(`/portal/report${q}`);
  },
  reportPdf: async (month?: string): Promise<Blob> => {
    const token = getPortalToken();
    const q = month ? `?month=${encodeURIComponent(month)}` : '';
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${getApiBase()}/portal/report/pdf${q}`, { headers });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to download PDF' }));
      throw new ApiError(error.message || 'Failed to download PDF', error.code);
    }
    return response.blob();
  },
  messages: (projectId: string) =>
    portalRequest<PortalMessage[]>(`/portal/projects/${encodeURIComponent(projectId)}/messages`),
  sendMessage: (projectId: string, body: string) =>
    portalRequest<PortalMessage>(`/portal/projects/${encodeURIComponent(projectId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
};
