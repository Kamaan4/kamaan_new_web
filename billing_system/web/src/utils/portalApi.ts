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
  invoices: () => portalRequest<PortalInvoice[]>('/portal/invoices'),
  messages: (projectId: string) =>
    portalRequest<PortalMessage[]>(`/portal/projects/${encodeURIComponent(projectId)}/messages`),
  sendMessage: (projectId: string, body: string) =>
    portalRequest<PortalMessage>(`/portal/projects/${encodeURIComponent(projectId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
};
