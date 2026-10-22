export class ApiError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

/** Same lookup as apiRequest — session first (current login), then localStorage (legacy). */
export function getAuthToken(): string | null {
  return sessionStorage.getItem('token') ?? localStorage.getItem('token');
}

/** Fetch a short-lived (90s) download token from the server. Use this instead of the full
 *  session JWT whenever you need to embed a token in a URL query string. */
export async function getDownloadToken(): Promise<string | null> {
  try {
    const data = await apiRequest<{ token: string }>('/auth/download-token', { method: 'POST' });
    return data.token;
  } catch {
    return null;
  }
}

export async function invoicePdfUrl(invoiceId: string): Promise<string | null> {
  const token = await getDownloadToken();
  if (!token) return null;
  return `${getApiBase()}/invoices/${encodeURIComponent(invoiceId)}/pdf?token=${encodeURIComponent(token)}`;
}

/** Open the target tab synchronously, while the click's user-activation is still valid.
 *  PDF generation can take 5–20s (cold Chromium start), and browsers block window.open
 *  calls made that long after the click. Do NOT use noopener — it returns null. */
function preopenPdfTab(): Window | null {
  const win = window.open('', '_blank');
  if (win) {
    try {
      win.document.title = 'Generating PDF…';
      win.document.body.style.cssText = 'font-family:sans-serif;padding:2rem;color:#555';
      win.document.body.textContent = 'Generating PDF…';
    } catch {
      /* cross-origin or closed — ignore */
    }
  }
  return win;
}

function showPdfBlob(blob: Blob, win: Window | null, filename: string): void {
  const blobUrl = URL.createObjectURL(blob);
  if (win && !win.closed) {
    win.location.href = blobUrl;
  } else {
    // Tab was blocked or closed: download the file instead (not subject to pop-up blocking).
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 120_000);
}

async function openAuthenticatedPdf(path: string, filename: string): Promise<void> {
  const win = preopenPdfTab();
  try {
    const blob = await fetchAuthenticatedPdf(path);
    showPdfBlob(blob, win, filename);
  } catch (e) {
    win?.close();
    throw e;
  }
}

async function fetchAuthenticatedPdf(path: string): Promise<Blob> {
  const token = await getDownloadToken();
  if (!token) throw new ApiError('Please log in to generate PDF');
  const url = `${getApiBase()}${path}?token=${encodeURIComponent(token)}`;
  const res = await fetch(url);
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || contentType.includes('application/json')) {
    const err = await res.json().catch(() => ({ message: 'Failed to generate PDF' }));
    const detail = typeof err.detail === 'string' && err.detail ? ` ${err.detail}` : '';
    throw new ApiError(`${err.message || 'Failed to generate PDF'}${detail}`);
  }
  return res.blob();
}

export function openInvoicePdf(invoiceId: string): Promise<void> {
  return openAuthenticatedPdf(`/invoices/${encodeURIComponent(invoiceId)}/pdf`, `invoice-${invoiceId}.pdf`);
}

export function openQuotePdf(quoteId: string): Promise<void> {
  return openAuthenticatedPdf(`/quotes/${encodeURIComponent(quoteId)}/pdf`, `quote-${quoteId}.pdf`);
}

export function getApiBase(): string {
  if (process.env.REACT_APP_API_URL) return process.env.REACT_APP_API_URL;
  const pub = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
  // Subpath app (e.g. /kamaan_ops): API lives at /kamaan_ops/api (Vite or CRA setupProxy).
  if (pub.startsWith('/') && pub !== '/') {
    return `${pub}/api`;
  }
  if (process.env.NODE_ENV === 'production') return '/api';
  if (typeof window !== 'undefined') return '/api';
  return 'http://localhost:4000/api';
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${getApiBase()}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new ApiError(error.message || 'Request failed', error.code);
  }

  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

export async function apiRequestForm<T>(endpoint: string, formData: FormData, method = 'POST'): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${getApiBase()}${endpoint}`, { method, headers, body: formData });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new ApiError(error.message || 'Request failed', error.code);
  }
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

// Auth endpoints
export const authApi = {
  login: (data: { email: string; password: string }) =>
    apiRequest<{ token: string; user: any; company: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  googleLogin: (idToken: string) =>
    apiRequest<{ token: string; user: any; company: any }>('/auth/google/login', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    }),
  me: () => apiRequest<{ user: any; company: any }>('/auth/me'),
};

// Clients endpoints
export type ClientsTableParams = {
  page: number;
  pageSize?: number;
  search?: string;
  status?: ('PROSPECT' | 'ACTIVE' | 'INACTIVE')[];
  sort: 'name' | 'outstanding' | 'lastActivity' | 'createdAt';
  order: 'asc' | 'desc';
};

export const clientsApi = {
  list: () => apiRequest<any[]>('/clients'),
  listTable: (params: ClientsTableParams) => {
    const q = new URLSearchParams();
    q.set('page', String(params.page));
    q.set('limit', String(params.pageSize ?? 25));
    if (params.search?.trim()) q.set('search', params.search.trim());
    if (params.status?.length) params.status.forEach((s) => q.append('status', s));
    q.set('sort', params.sort);
    q.set('order', params.order);
    return apiRequest<{ items: any[]; total: number; page: number; pageSize: number }>(`/clients?${q.toString()}`);
  },
  create: (data: any) =>
    apiRequest<any>('/clients', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: any) =>
    apiRequest<any>(`/clients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  get: (id: string) => apiRequest<any>(`/clients/${id}`),
  activity: (id: string) => apiRequest<any[]>(`/clients/${id}/activity`),
  patchStatus: (id: string, status: string) =>
    apiRequest<any>(`/clients/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  delete: (id: string) =>
    apiRequest<void>(`/clients/${id}`, { method: 'DELETE' }),
  overview: (id: string) => apiRequest<any>(`/clients/${id}/overview`),
  patchNotes: (id: string, internalNotes: string | null) =>
    apiRequest<any>(`/clients/${id}/notes`, {
      method: 'PATCH',
      body: JSON.stringify({ internalNotes }),
    }),
  patchBilling: (id: string, data: Record<string, unknown>) =>
    apiRequest<any>(`/clients/${id}/billing`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};

export const contactsApi = {
  create: (data: Record<string, unknown>) =>
    apiRequest<any>('/contacts', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Record<string, unknown>) =>
    apiRequest<any>(`/contacts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    apiRequest<void>(`/contacts/${id}`, {
      method: 'DELETE',
    }),
};

export type CrmContactRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  mobile: string | null;
  jobTitle: string | null;
  notes: string | null;
  clientId: string | null;
  client: { id: string; displayName: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type SeoKeywordRow = {
  id: string;
  companyId: string;
  keyword: string;
  market: string | null;
  position: number | null;
  clicks: number | null;
  impressions: number | null;
  dataUpdatedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SeoSummary = {
  connected: boolean;
  configured: boolean;
  provider: string;
  status: 'CONNECTED' | 'ERROR' | 'NOT_CONNECTED';
  range: { from: string | null; to: string | null };
  metrics: {
    clicks: number | null;
    impressions: number | null;
    ctr: number | null;
    avgPosition: number | null;
  };
  topQueries: Array<{ query: string; clicks: number; impressions: number; position: number }>;
  topPages: Array<{ page: string; clicks: number; impressions: number }>;
  note: string;
};

export type SeoConnection = {
  configured: boolean;
  connected: boolean;
  status: string;
  propertyUrl: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
};

export const seoApi = {
  summary: () => apiRequest<SeoSummary>('/seo/summary'),
  listKeywords: () => apiRequest<SeoKeywordRow[]>('/seo/keywords'),
  addKeyword: (keyword: string, market?: string) =>
    apiRequest<SeoKeywordRow>('/seo/keywords', {
      method: 'POST',
      body: JSON.stringify({ keyword, market }),
    }),
  deleteKeyword: (id: string) =>
    apiRequest<void>(`/seo/keywords/${id}`, { method: 'DELETE' }),
  connection: () => apiRequest<SeoConnection>('/seo/connection'),
  sync: () => apiRequest<SeoConnection>('/seo/sync', { method: 'POST' }),
};

export type ReferralLinkRow = {
  id: string;
  code: string;
  name: string;
  placedOn: string;
  destination: string;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  totalClicks: number;
  clicks: number;
  uniqueVisitors: number;
  lastClickAt: string | null;
  topCountries: Array<{ country: string; clicks: number }>;
};

export type ReferralLinkInput = {
  name: string;
  code?: string;
  placedOn?: string;
  destination?: string;
  notes?: string;
  isActive?: boolean;
};

export type ReferralLinkStats = {
  link: Omit<ReferralLinkRow, 'totalClicks' | 'clicks' | 'uniqueVisitors' | 'lastClickAt' | 'topCountries'>;
  country: string | null;
  clicks: number;
  uniqueVisitors: number;
  botsIgnored: number;
  byCountry: Array<{ country: string; clicks: number; unique: number }>;
  byDay: Array<{ day: string; clicks: number }>;
  byReferrer: Array<{ host: string; clicks: number }>;
  byDevice: Array<{ device: string; clicks: number }>;
  recent: Array<{ id: string; createdAt: string; country: string; city: string; referrerHost: string; device: string }>;
};

export const referralApi = {
  list: (days: number) => apiRequest<ReferralLinkRow[]>(`/referral-links?days=${days}`),
  stats: (id: string, days: number, country?: string) =>
    apiRequest<ReferralLinkStats>(
      `/referral-links/${id}/stats?days=${days}${country ? `&country=${encodeURIComponent(country)}` : ''}`
    ),
  create: (body: ReferralLinkInput) =>
    apiRequest<ReferralLinkRow>('/referral-links', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<ReferralLinkInput>) =>
    apiRequest<ReferralLinkRow>(`/referral-links/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  remove: (id: string) => apiRequest<void>(`/referral-links/${id}`, { method: 'DELETE' }),
};

export type GoogleAdsConnection = {
  /** Details have been saved (sign-in may still be pending). */
  saved: boolean;
  connected: boolean;
  status: 'NOT_CONNECTED' | 'PENDING' | 'CONNECTED' | 'ERROR';
  managerCustomerId: string | null;
  oauthClientId: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
};

export type GoogleAdsAccountRow = {
  id: string;
  customerId: string;
  name: string;
  currencyCode: string | null;
  isManager: boolean;
  isTestAccount: boolean;
  status: string | null;
  clientId: string | null;
  clientName: string | null;
  /** Last-30-day totals; null until the first successful sync. */
  metrics: { cost: number; clicks: number; impressions: number; conversions: number } | null;
  metricsError: string | null;
};

/** Absolute API address, as Google needs it for the sign-in round trip. */
export function getAbsoluteApiBase(): string {
  const base = getApiBase();
  return /^https?:\/\//i.test(base) ? base : `${window.location.origin}${base}`;
}

export type GoogleLoginAlert = {
  source: 'google-ads' | 'client-services';
  message: string;
};

export const googleLoginsApi = {
  list: () => apiRequest<GoogleLoginAlert[]>('/google-logins'),
};

export const googleAdsApi = {
  connection: () => apiRequest<GoogleAdsConnection>('/google-ads/connection'),
  saveConnection: (data: {
    managerCustomerId: string;
    oauthClientId: string;
    developerToken?: string;
    oauthClientSecret?: string;
  }) =>
    apiRequest<GoogleAdsConnection>('/google-ads/connection', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  startSignIn: () =>
    apiRequest<{ url: string }>('/google-ads/oauth/start', {
      method: 'POST',
      body: JSON.stringify({ apiBaseUrl: getAbsoluteApiBase() }),
    }),
  accounts: () => apiRequest<GoogleAdsAccountRow[]>('/google-ads/accounts'),
  sync: () => apiRequest<GoogleAdsConnection>('/google-ads/sync', { method: 'POST' }),
  linkClient: (accountId: string, clientId: string | null) =>
    apiRequest<GoogleAdsAccountRow[]>(`/google-ads/accounts/${accountId}`, {
      method: 'PUT',
      body: JSON.stringify({ clientId }),
    }),
  disconnect: () => apiRequest<void>('/google-ads/connection', { method: 'DELETE' }),
};

export const crmContactsApi = {
  list: () => apiRequest<CrmContactRow[]>('/crm-contacts'),
  create: (data: Record<string, unknown>) =>
    apiRequest<CrmContactRow>('/crm-contacts', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Record<string, unknown>) =>
    apiRequest<CrmContactRow>(`/crm-contacts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    apiRequest<void>(`/crm-contacts/${id}`, { method: 'DELETE' }),
};

export type LeadSourceRow = {
  id: string;
  name: string;
  kind: string;
  color: string;
  notes: string | null;
  prospectCount: number;
  createdAt: string;
};

export type ProspectStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'INTERESTED'
  | 'MEETING'
  | 'WON'
  | 'NOT_INTERESTED'
  | 'DO_NOT_CONTACT';

export type ProspectActivityRow = {
  id: string;
  prospectId: string;
  kind: 'CALL' | 'EMAIL' | 'NOTE' | 'STAGE';
  outcome: string;
  text: string;
  createdAt: string;
};

export type ProspectRow = {
  id: string;
  sourceId: string;
  name: string;
  email: string;
  phone: string;
  businessName: string;
  businessType: string;
  website: string;
  location: string;
  kind: 'BUSINESS' | 'PERSONAL' | 'UNKNOWN';
  status: ProspectStatus;
  score: number;
  interest: string;
  summary: string | null;
  ownerNote: string | null;
  myNotes: string | null;
  firstSeen: string;
  lastSeen: string;
  opener: string | null;
  watchOut: string | null;
  bestTime: string;
  why: string[] | null;
  needs: string[] | null;
  presence: Partial<Record<'web' | 'google' | 'ads' | 'insta', boolean>> | null;
  followUpAt: string;
  details: Record<string, unknown> | null;
};

export type ProspectImportResult = {
  sourceId: string;
  sourceName: string;
  created: number;
  updated: number;
  skipped: number;
  /** People in this file who already exist under a different source. */
  inOtherSources: number;
};

export const prospectsApi = {
  sources: () => apiRequest<LeadSourceRow[]>('/lead-sources'),
  updateSource: (id: string, data: Record<string, unknown>) =>
    apiRequest<LeadSourceRow>(`/lead-sources/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteSource: (id: string) => apiRequest<void>(`/lead-sources/${id}`, { method: 'DELETE' }),
  list: () => apiRequest<ProspectRow[]>('/prospects'),
  importFile: (data: unknown) =>
    apiRequest<ProspectImportResult>('/prospects/import', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Record<string, unknown>) =>
    apiRequest<ProspectRow>(`/prospects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  delete: (id: string) => apiRequest<void>(`/prospects/${id}`, { method: 'DELETE' }),
  log: (id: string, data: Record<string, unknown>) =>
    apiRequest<{ activity: ProspectActivityRow; prospect: ProspectRow }>(`/prospects/${id}/log`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  activities: (id: string) => apiRequest<ProspectActivityRow[]>(`/prospects/${id}/activities`),
  recentActivities: (days = 35) => apiRequest<ProspectActivityRow[]>(`/prospect-activities?days=${days}`),
};

export type DealRow = {
  id: string;
  clientName: string;
  clientId?: string;
  dealValue: number;
  contactName: string;
  daysInStage: number;
  assignedUser: string;
  tag: string;
  createdAt: string;
  stage: string;
};

export const dealsApi = {
  list: (boardKey: string) =>
    apiRequest<DealRow[]>(`/deals?boardKey=${encodeURIComponent(boardKey)}`),
  create: (data: Record<string, unknown>) =>
    apiRequest<DealRow>('/deals', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Record<string, unknown>) =>
    apiRequest<DealRow>(`/deals/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id: string) =>
    apiRequest<void>(`/deals/${id}`, { method: 'DELETE' }),
};

export type EmsOverviewStats = {
  userCount: number;
  activeProfiles: number;
  shiftsThisWeek: number;
  openRequisitions: number;
  candidateStageCounts: Record<string, number>;
  shiftsActiveNow?: number;
  primaryOwner?: { name: string | null; email: string } | null;
};

export type EmsProfileRow = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  emsProfile: {
    id: string;
    jobTitle: string | null;
    department: string | null;
    employeeNumber: string | null;
    employmentStatus: string;
    hireDate: string | null;
    managerUserId: string | null;
    manager?: { id: string; name: string | null; email: string } | null;
  } | null;
};

export type EmsShiftRow = {
  id: string;
  companyId: string;
  userId: string;
  startsAt: string;
  endsAt: string;
  notes: string | null;
  status: string;
  user: { id: string; name: string | null; email: string };
};

export type EmsCalendarReminderRow = {
  id: string;
  dateYmd: string;
  title: string;
  note: string | null;
  createdByUserId: string | null;
  createdAt: string;
};

export type EmsRequisitionRow = {
  id: string;
  title: string;
  department: string | null;
  headcount: number;
  status: string;
  hiringManagerUserId: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { candidates: number };
};

export type EmsCandidateRow = {
  id: string;
  requisitionId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  stage: string;
  notes: string | null;
  requisition: { id: string; title: string };
};

export const emsApi = {
  overview: (params?: { date?: string }) => {
    const q = params?.date ? `?date=${encodeURIComponent(params.date)}` : '';
    return apiRequest<EmsOverviewStats>(`/ems/overview${q}`);
  },
  profiles: () => apiRequest<EmsProfileRow[]>('/ems/profiles'),
  saveProfile: (userId: string, data: Record<string, unknown>) =>
    apiRequest<any>(`/ems/profiles/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  shifts: (from: string, to: string) =>
    apiRequest<EmsShiftRow[]>(`/ems/shifts?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  createShift: (data: { userId: string; startsAt: string; endsAt: string; notes?: string | null }) =>
    apiRequest<EmsShiftRow>('/ems/shifts', { method: 'POST', body: JSON.stringify(data) }),
  updateShift: (id: string, data: Record<string, unknown>) =>
    apiRequest<EmsShiftRow>(`/ems/shifts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteShift: (id: string) =>
    apiRequest<void>(`/ems/shifts/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  calendarReminders: (fromYmd: string, toYmd: string) =>
    apiRequest<EmsCalendarReminderRow[]>(
      `/ems/calendar-reminders?from=${encodeURIComponent(fromYmd)}&to=${encodeURIComponent(toYmd)}`
    ),
  createCalendarReminder: (data: { dateYmd: string; title: string; note?: string | null }) =>
    apiRequest<EmsCalendarReminderRow>('/ems/calendar-reminders', { method: 'POST', body: JSON.stringify(data) }),
  deleteCalendarReminder: (id: string) =>
    apiRequest<void>(`/ems/calendar-reminders/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  requisitions: () => apiRequest<EmsRequisitionRow[]>('/ems/requisitions'),
  createRequisition: (data: Record<string, unknown>) =>
    apiRequest<EmsRequisitionRow>('/ems/requisitions', { method: 'POST', body: JSON.stringify(data) }),
  updateRequisition: (id: string, data: Record<string, unknown>) =>
    apiRequest<EmsRequisitionRow>(`/ems/requisitions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  candidates: (requisitionId?: string) =>
    apiRequest<EmsCandidateRow[]>(
      requisitionId
        ? `/ems/candidates?requisitionId=${encodeURIComponent(requisitionId)}`
        : '/ems/candidates'
    ),
  createCandidate: (data: Record<string, unknown>) =>
    apiRequest<EmsCandidateRow>('/ems/candidates', { method: 'POST', body: JSON.stringify(data) }),
  updateCandidate: (id: string, data: Record<string, unknown>) =>
    apiRequest<EmsCandidateRow>(`/ems/candidates/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};

export const quotesApi = {
  list: (clientId?: string) =>
    apiRequest<any[]>(clientId ? `/quotes?clientId=${encodeURIComponent(clientId)}` : '/quotes'),
  get: (id: string) => apiRequest<any>(`/quotes/${id}`),
  create: (data: { clientId: string; title?: string }) =>
    apiRequest<any>('/quotes', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Record<string, unknown>) =>
    apiRequest<any>(`/quotes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  convert: (id: string) =>
    apiRequest<any>(`/quotes/${id}/convert-to-invoice`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  pdfUrl: async (id: string): Promise<string | null> => {
    const token = await getDownloadToken();
    if (!token) return null;
    return `${getApiBase()}/quotes/${encodeURIComponent(id)}/pdf?token=${encodeURIComponent(token)}`;
  },
};

export const teamsApi = {
  list: () => apiRequest<any[]>('/teams'),
  searchUsers: (q: string) =>
    apiRequest<any[]>(`/users/search?q=${encodeURIComponent(q)}`),
  create: (data: { name: string; description?: string; memberUserIds?: string[] }) =>
    apiRequest<any>('/teams', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  addMember: (teamId: string, userId: string) =>
    apiRequest<any>(`/teams/${teamId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  updateMemberRole: (teamId: string, userId: string, role: string) =>
    apiRequest<any>(`/teams/${teamId}/members/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
};

export type ColleagueRow = {
  id: string;
  name: string | null;
  email: string;
  displayId: string;
};

export type WorkspaceNotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  taskLocalRef: string | null;
  readAt: string | null;
  createdAt: string;
  actor: { id: string; name: string | null; email: string } | null;
};

export function dmPeerIdFromNotification(n: WorkspaceNotificationRow): string | null {
  const ref = n.taskLocalRef?.trim();
  if (!ref?.startsWith('dm:')) return null;
  const peer = ref.slice(3).trim();
  return peer || null;
}

export function dmUnreadCountsByPeer(rows: WorkspaceNotificationRow[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const n of rows) {
    if (n.readAt || n.type !== 'DIRECT_MESSAGE') continue;
    const peer = dmPeerIdFromNotification(n);
    if (!peer) continue;
    counts[peer] = (counts[peer] ?? 0) + 1;
  }
  return counts;
}

export const workspaceNotificationsApi = {
  list: () => apiRequest<WorkspaceNotificationRow[]>('/workspace-notifications'),
  markRead: (id: string) =>
    apiRequest<void>(`/workspace-notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest<void>('/workspace-notifications/read-all', { method: 'PATCH' }),
  markDmRead: (peerUserId: string) =>
    apiRequest<void>(`/workspace-notifications/read-dm?peerUserId=${encodeURIComponent(peerUserId)}`, {
      method: 'PATCH',
    }),
  unreadCount: async () => {
    const rows = await apiRequest<WorkspaceNotificationRow[]>('/workspace-notifications');
    return rows.filter((n) => !n.readAt).length;
  },
  notifyTaskAssigned: (data: { recipientUserId: string; taskTitle: string; taskLocalRef?: string | null }) =>
    apiRequest<WorkspaceNotificationRow>('/workspace-notifications/task-assigned', {
      method: 'POST',
      body: JSON.stringify({
        recipientUserId: data.recipientUserId,
        taskTitle: data.taskTitle,
        taskLocalRef: data.taskLocalRef ?? undefined,
      }),
    }),
};

export const usersApi = {
  colleagues: () => apiRequest<ColleagueRow[]>('/users/colleagues'),
  list: () => apiRequest<any[]>('/users'),
  create: (data: { name?: string; email: string; password: string; role?: string; teamId: string; teamRole?: string; companyCustomRoleId?: string }) =>
    apiRequest<any>('/users', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  patch: (id: string, data: { companyCustomRoleId: string | null }) =>
    apiRequest<any>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};

export const companyRolesApi = {
  catalog: () => apiRequest<Array<{ key: string; label: string; group: string }>>('/company-custom-roles/catalog'),
  list: () => apiRequest<any[]>('/company-custom-roles'),
  create: (data: { name: string; description?: string; permissionKeys: string[] }) =>
    apiRequest<any>('/company-custom-roles', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: { name?: string; description?: string | null; permissionKeys?: string[] }) =>
    apiRequest<any>(`/company-custom-roles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    apiRequest<void>(`/company-custom-roles/${id}`, {
      method: 'DELETE',
    }),
};

export type HomeSpaceSharingDto = {
  workspaceEnabled: boolean;
  defaultPermission: string;
  users: Record<string, { enabled: boolean; permission: string }>;
  pendingInvites: string[];
};

export type HomeSpaceApiRow = {
  id: string;
  spaceKey: string;
  name: string;
  payload: unknown;
  ownerUserId: string;
  ownerName: string;
  isOwner: boolean;
  workspaceEnabled: boolean;
  defaultPermission: string;
  sharing: HomeSpaceSharingDto;
};

export const homeSpacesApi = {
  list: () => apiRequest<HomeSpaceApiRow[]>('/home-spaces'),
  getSharing: (spaceKey: string) =>
    apiRequest<HomeSpaceSharingDto>(`/home-spaces/${encodeURIComponent(spaceKey)}/sharing`),
  saveSharing: (
    spaceKey: string,
    body: {
      workspaceEnabled: boolean;
      defaultPermission: string;
      users: Record<string, { enabled: boolean; permission: string }>;
      name: string;
      payload?: unknown;
    }
  ) =>
    apiRequest<HomeSpaceSharingDto>(`/home-spaces/${encodeURIComponent(spaceKey)}/sharing`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};

export type TaskAssigneeRef = { userId: string; name: string };

/** A task row from the shared company board (server-backed). */
export type TaskRow = {
  id: string;
  title: string;
  status: string;
  priority: string;
  assigneeName: string;
  assigneeUserId: string | null;
  startDate: string;
  dueDate: string;
  timeEstimate: string;
  trackingActive: boolean;
  tags: string[];
  description: string;
  subtasks: number;
  comments: number;
  attachments: number;
  hasCover: boolean;
  // Project keystone + list-view fields (optional; older callers ignore them).
  projectId?: string | null;
  projectName?: string | null;
  clientName?: string | null;
  type?: string;
  clientVisible?: boolean;
  startAt?: string | null;
  dueAt?: string | null;
  serviceType?: string | null;
  phase?: string | null;
  assignees?: TaskAssigneeRef[];
  timeTrackedSeconds?: number;
  runningTimer?: { entryId: string; startedAt: string } | null;
};

export type TaskWriteInput = Partial<Omit<TaskRow, 'id' | 'assigneeUserId'>> & { title: string; assigneeIds?: string[] };

export const tasksApi = {
  list: (params?: { assignedTo?: string; createdBy?: string }) => {
    const q = new URLSearchParams();
    if (params?.assignedTo) q.set('assignedTo', params.assignedTo);
    if (params?.createdBy) q.set('createdBy', params.createdBy);
    const qs = q.toString();
    return apiRequest<TaskRow[]>(`/tasks${qs ? `?${qs}` : ''}`);
  },
  create: (data: TaskWriteInput) =>
    apiRequest<TaskRow>('/tasks', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Partial<TaskWriteInput>) =>
    apiRequest<TaskRow>(`/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  setAssignees: (id: string, userIds: string[]) =>
    apiRequest<TaskRow>(`/tasks/${encodeURIComponent(id)}/assignees`, {
      method: 'PUT',
      body: JSON.stringify({ userIds }),
    }),
  remove: (id: string) =>
    apiRequest<void>(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export type TimeEntryRow = {
  id: string;
  taskId: string;
  userId: string;
  startedAt: string | null;
  endedAt: string | null;
  durationSeconds: number;
  billable: boolean;
  source: string;
  note: string | null;
  running: boolean;
  userName?: string;
};

export const timeApi = {
  current: () => apiRequest<(TimeEntryRow & { taskTitle: string }) | null>('/time/current'),
  start: (taskId: string) =>
    apiRequest<TimeEntryRow>(`/tasks/${encodeURIComponent(taskId)}/time/start`, { method: 'POST' }),
  stop: () => apiRequest<{ stopped: number }>('/time/stop', { method: 'POST' }),
  addManual: (taskId: string, data: { minutes?: number; seconds?: number; billable?: boolean; note?: string }) =>
    apiRequest<TimeEntryRow>(`/tasks/${encodeURIComponent(taskId)}/time`, { method: 'POST', body: JSON.stringify(data) }),
  list: (taskId: string) => apiRequest<TimeEntryRow[]>(`/tasks/${encodeURIComponent(taskId)}/time`),
  remove: (entryId: string) => apiRequest<void>(`/time/${encodeURIComponent(entryId)}`, { method: 'DELETE' }),
};

/** A real comment on a task. */
export type TaskCommentRow = {
  id: string;
  taskId: string;
  authorUserId: string | null;
  authorName: string;
  body: string;
  createdAt: string;
};

export const taskCommentsApi = {
  list: (taskId: string) =>
    apiRequest<TaskCommentRow[]>(`/tasks/${encodeURIComponent(taskId)}/comments`),
  add: (taskId: string, body: string) =>
    apiRequest<TaskCommentRow>(`/tasks/${encodeURIComponent(taskId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
};

/** A real subtask (checklist item) on a task. */
export type TaskSubtaskRow = {
  id: string;
  taskId: string;
  title: string;
  done: boolean;
};

export const taskSubtasksApi = {
  list: (taskId: string) =>
    apiRequest<TaskSubtaskRow[]>(`/tasks/${encodeURIComponent(taskId)}/subtasks`),
  add: (taskId: string, title: string) =>
    apiRequest<TaskSubtaskRow>(`/tasks/${encodeURIComponent(taskId)}/subtasks`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  update: (taskId: string, subId: string, data: { title?: string; done?: boolean }) =>
    apiRequest<TaskSubtaskRow>(
      `/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(subId)}`,
      { method: 'PATCH', body: JSON.stringify(data) }
    ),
  remove: (taskId: string, subId: string) =>
    apiRequest<void>(
      `/tasks/${encodeURIComponent(taskId)}/subtasks/${encodeURIComponent(subId)}`,
      { method: 'DELETE' }
    ),
};

/** A real file attached to a task. */
export type TaskAttachmentRow = {
  id: string;
  taskId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByUserId: string | null;
  createdAt: string;
  url: string;
};

export const taskAttachmentsApi = {
  list: (taskId: string) =>
    apiRequest<TaskAttachmentRow[]>(`/tasks/${encodeURIComponent(taskId)}/attachments`),
  upload: (taskId: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiRequestForm<TaskAttachmentRow>(`/tasks/${encodeURIComponent(taskId)}/attachments`, fd);
  },
  remove: (attachmentId: string) =>
    apiRequest<void>(`/tasks/attachments/${encodeURIComponent(attachmentId)}`, { method: 'DELETE' }),
  /** URL for opening/downloading an attachment (short-lived download token in query). */
  downloadUrl: async (attachmentId: string): Promise<string> => {
    const token = await getDownloadToken();
    const q = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${getApiBase()}/tasks/attachments/${encodeURIComponent(attachmentId)}${q}`;
  },
};

export type GroupMessageAttachment = {
  name: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
};

export type GroupMessageRow = {
  id: string;
  text: string;
  createdAt: string;
  senderUserId: string;
  senderName: string;
  senderDisplayId: string;
  senderEmail: string;
  attachment: GroupMessageAttachment | null;
};

export const groupChatApi = {
  list: () => apiRequest<GroupMessageRow[]>('/group-messages'),
  send: (text: string, file?: File | null) => {
    if (file) {
      const fd = new FormData();
      fd.append('text', text);
      fd.append('file', file);
      return apiRequestForm<GroupMessageRow>('/group-messages', fd);
    }
    return apiRequest<GroupMessageRow>('/group-messages', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },
  attachmentUrl: async (messageId: string): Promise<string> => {
    const token = await getDownloadToken();
    const q = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${getApiBase()}/group-messages/attachments/${encodeURIComponent(messageId)}${q}`;
  },
  streamUrl: async (): Promise<string> => {
    const token = await getDownloadToken();
    const q = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${getApiBase()}/group-messages/stream${q}`;
  },
};

export type DirectMessageAttachment = {
  name: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
};

export type DirectMessageRow = {
  id: string;
  text: string;
  createdAt: string;
  senderUserId: string;
  recipientUserId: string;
  senderName: string;
  senderDisplayId: string;
  senderEmail: string;
  attachment: DirectMessageAttachment | null;
};

export const directMessagesApi = {
  list: (peerUserId: string) =>
    apiRequest<DirectMessageRow[]>(`/direct-messages?peerUserId=${encodeURIComponent(peerUserId)}`),
  send: (peerUserId: string, text: string, file?: File | null) => {
    if (file) {
      const fd = new FormData();
      fd.append('peerUserId', peerUserId);
      fd.append('text', text);
      fd.append('file', file);
      return apiRequestForm<DirectMessageRow>('/direct-messages', fd);
    }
    return apiRequest<DirectMessageRow>('/direct-messages', {
      method: 'POST',
      body: JSON.stringify({ peerUserId, text }),
    });
  },
  attachmentUrl: async (messageId: string): Promise<string> => {
    const token = await getDownloadToken();
    const q = token ? `&token=${encodeURIComponent(token)}` : '';
    return `${getApiBase()}/direct-messages/attachments/${encodeURIComponent(messageId)}${q.replace('&', '?')}`;
  },
  streamUrl: async (peerUserId: string): Promise<string> => {
    const token = await getDownloadToken();
    const q = token ? `&token=${encodeURIComponent(token)}` : '';
    return `${getApiBase()}/direct-messages/stream?peerUserId=${encodeURIComponent(peerUserId)}${q}`;
  },
};

// ----------------------------------------------------------------- Projects

export type ProjectRow = {
  id: string;
  name: string;
  description: string;
  status: string;
  clientId: string | null;
  clientName: string | null;
  managerUserId: string | null;
  managerName: string | null;
  teamId: string | null;
  teamName: string | null;
  startAt: string | null;
  dueAt: string | null;
  archivedAt: string | null;
  taskCount: number;
  progress: number;
  createdAt: string | null;
};

export type ProjectTaskRow = TaskRow & {
  projectId: string | null;
  projectName: string | null;
  type: string;
  clientVisible: boolean;
  startAt: string | null;
  dueAt: string | null;
  clientDecision: string | null;
  clientDecisionAt: string | null;
  clientDecisionNote: string | null;
};

export type ProjectMessageRow = {
  id: string;
  projectId: string;
  senderType: 'STAFF' | 'CLIENT';
  senderName: string;
  body: string;
  createdAt: string | null;
};

export const projectsApi = {
  list: (params?: { clientId?: string; status?: string; mine?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.clientId) q.set('clientId', params.clientId);
    if (params?.status) q.set('status', params.status);
    if (params?.mine) q.set('mine', '1');
    const qs = q.toString();
    return apiRequest<ProjectRow[]>(`/projects${qs ? `?${qs}` : ''}`);
  },
  forClient: (clientId: string) => apiRequest<ProjectRow[]>(`/clients/${encodeURIComponent(clientId)}/projects`),
  get: (id: string) =>
    apiRequest<ProjectRow & { tasks: ProjectTaskRow[] }>(`/projects/${encodeURIComponent(id)}`),
  create: (data: Record<string, unknown>) =>
    apiRequest<ProjectRow>('/projects', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Record<string, unknown>) =>
    apiRequest<ProjectRow>(`/projects/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) }),
  archive: (id: string) =>
    apiRequest<void>(`/projects/${encodeURIComponent(id)}/archive`, { method: 'POST' }),
  addTask: (projectId: string, data: Record<string, unknown>) =>
    apiRequest<ProjectTaskRow>(`/projects/${encodeURIComponent(projectId)}/tasks`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  messages: (projectId: string) =>
    apiRequest<ProjectMessageRow[]>(`/projects/${encodeURIComponent(projectId)}/messages`),
  sendMessage: (projectId: string, body: string) =>
    apiRequest<ProjectMessageRow>(`/projects/${encodeURIComponent(projectId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  submitTask: (taskId: string, to?: string) =>
    apiRequest<TaskRow>(`/tasks/${encodeURIComponent(taskId)}/submit`, {
      method: 'PATCH',
      body: JSON.stringify({ to }),
    }),
};

export type DepartmentMember = {
  userId: string;
  name: string;
  email: string;
  total: number;
  backlog: number;
  inProgress: number;
  done: number;
};
export type Department = { teamId: string; name: string; members: DepartmentMember[] };

export const departmentsApi = {
  list: () => apiRequest<{ departments: Department[]; unassigned: DepartmentMember[] }>('/departments'),
};

export const requestsApi = {
  list: () => apiRequest<ProjectTaskRow[]>('/requests'),
  convert: (id: string, data: Record<string, unknown>) =>
    apiRequest<ProjectTaskRow>(`/requests/${encodeURIComponent(id)}/convert`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  decline: (id: string, note?: string) =>
    apiRequest<void>(`/requests/${encodeURIComponent(id)}/decline`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
};

export type ClientPortalUserRow = {
  id: string;
  clientId: string;
  email: string;
  name: string;
  disabled: boolean;
  lastLoginAt: string | null;
  createdAt: string | null;
};

export const portalUsersApi = {
  list: (clientId: string) =>
    apiRequest<ClientPortalUserRow[]>(`/clients/${encodeURIComponent(clientId)}/portal-users`),
  create: (clientId: string, data: { email: string; password: string; name?: string }) =>
    apiRequest<ClientPortalUserRow>(`/clients/${encodeURIComponent(clientId)}/portal-users`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: { disabled?: boolean; password?: string }) =>
    apiRequest<ClientPortalUserRow>(`/portal-users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};


// Client services mode — clients whose marketing accounts we manage.
// Separate from billing clients and the CRM.
export type ServiceClientConnection = {
  id: string;
  service: string;
  externalId: string;
  label: string | null;
  status: string;
  lastSyncedAt: string | null;
  lastError: string | null;
};
export type ServiceClientInfoItem = {
  id: string;
  label: string;
  value: string;
  expiresOn: string | null;
};
export type ServiceClientRow = {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
  brandKit?: { colors?: { name: string; hex: string }[]; fonts?: { heading?: string; body?: string } } | null;
  driveFolderId?: string | null;
  adSpendCapCents?: number | null;
  /** The agency (billing) client this profile is linked to, if any. */
  linkedClient?: { id: string; displayName: string; clientNumber: string | null } | null;
  connections: ServiceClientConnection[];
  infoItems?: ServiceClientInfoItem[];
};

export const serviceClientsApi = {
  list: () => apiRequest<ServiceClientRow[]>('/service-clients'),
  get: (id: string) => apiRequest<ServiceClientRow>(`/service-clients/${encodeURIComponent(id)}`),
  create: (data: { name: string; website?: string; industry?: string; linkedClientId?: string | null }) =>
    apiRequest<ServiceClientRow>('/service-clients', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Partial<Pick<ServiceClientRow, 'name' | 'website' | 'industry' | 'notes' | 'status'>>) =>
    apiRequest<ServiceClientRow>(`/service-clients/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  addConnection: (id: string, data: { service: string; externalId: string; label?: string }) =>
    apiRequest<ServiceClientConnection>(`/service-clients/${encodeURIComponent(id)}/connections`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  removeConnection: (id: string, connectionId: string) =>
    apiRequest<void>(`/service-clients/${encodeURIComponent(id)}/connections/${encodeURIComponent(connectionId)}`, {
      method: 'DELETE',
    }),
  addInfoItem: (id: string, data: { label: string; value: string; expiresOn: string | null }) =>
    apiRequest<ServiceClientInfoItem>(`/service-clients/${encodeURIComponent(id)}/info-items`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateInfoItem: (id: string, itemId: string, data: { label: string; value: string; expiresOn: string | null }) =>
    apiRequest<ServiceClientInfoItem>(`/service-clients/${encodeURIComponent(id)}/info-items/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  removeInfoItem: (id: string, itemId: string) =>
    apiRequest<void>(`/service-clients/${encodeURIComponent(id)}/info-items/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    }),
};

/** One data source's numbers, in the shape every Client services section shares. */
export type CsKpi = {
  label: string;
  value: string;
  hint?: string;
  /** Change against the previous period, as a fraction (0.12 = +12%). */
  delta?: number;
  /** False when a rise is bad news (cost per lead, average position); null when it is neither (spend). */
  upIsGood?: boolean | null;
};
export type CsChart = {
  title: string;
  /** "line" = one value per day (labels are YYYY-MM-DD); "bars" = ranked categories. */
  kind: 'line' | 'bars';
  format: 'int' | 'money' | 'fixed1';
  currency?: string;
  /** What is measured; it picks the chart's colour. */
  measure: 'money' | 'results' | 'traffic' | 'reach';
  labels: string[];
  values: number[];
};
export type CsSummary = {
  kpis: CsKpi[];
  charts?: CsChart[];
  tables: { title: string; columns: string[]; rows: string[][] }[];
  numbers: Record<string, number>;
  currency?: string;
};
export type CsAttention = { level: 'red' | 'amber'; message: string };
export type CsBoardRow = {
  id: string;
  name: string;
  website: string | null;
  status: string;
  createdAt: string;
  linkedServices: number;
  health: 'red' | 'amber' | 'green' | 'setup';
  attention: CsAttention[];
  /** The client's own currency; `spendMonth` and `cap` are in it. */
  currency: string;
  spendMonth: number;
  cap: number;
  /** `spendMonth` in US dollars, for the combined total; null if no rate is known. */
  spendMonthUsd: number | null;
  lastSyncedAt: string | null;
};
export type CsClientSummary = CsBoardRow & {
  highlights: (CsKpi & { service: string })[];
  /** The first daily chart of each linked account. */
  trends: (CsChart & { service: string })[];
  capIsDefault: boolean;
  adChangesEnabled: boolean;
};
export type CsSectionData = {
  linked: boolean;
  emptyMessage: string;
  items: {
    id: string;
    label: string;
    service?: string;
    status: string;
    lastError: string | null;
    lastSyncedAt: string | null;
    summary: CsSummary | null;
  }[];
};
export type CsSettings = {
  defaultAdSpendCapCents: number;
  adChangesEnabled: boolean;
  google: { ready: boolean; connected: boolean; email: string | null; lastError: string | null };
  meta: { connected: boolean; lastError: string | null };
};
export type CsDriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size: number | null;
  modifiedTime: string | null;
  webViewLink: string | null;
  isFolder: boolean;
};
export type CsFiles =
  | { ready: false }
  | { ready: true; folders: CsDriveFile[]; currentFolderId: string | null; files: CsDriveFile[]; folderLink: string };
export type CsVaultEntry = { id: string; name: string; username: string; url: string | null; notes: string | null; updatedAt: string };
export type CsVaultLog = { id: string; entryName: string; action: string; userEmail: string; createdAt: string };
export type CsVaultInput = { name: string; username: string; password: string; url: string; notes: string };
export type CsActivityRow = { id: string; actor: string; summary: string; createdAt: string };
export type CsReport = {
  month: string;
  clientName: string;
  sections: { title: string; asOf: string; lines: { label: string; value: string }[] }[];
  work: { date: string; summary: string }[];
  note: string;
};
export type CsMoney =
  | { linked: false }
  | {
      linked: true;
      client: { id: string; displayName: string; clientNumber: string | null };
      currency: string;
      financial: { totalInvoicedCents: number; totalPaidCents: number; outstandingCents: number; overdueCents: number };
      invoices: {
        id: string;
        invoiceNumber: string;
        totalCents: number;
        amountPaidCents: number;
        status: string;
        dueDate: string | null;
        issueDate: string | null;
        currency: string;
      }[];
      quotes: {
        id: string;
        quoteNumber: string;
        title: string | null;
        totalCents: number;
        status: string;
        issueDate: string | null;
        currency: string;
      }[];
    };
export type CsBrandKit = { colors: { name: string; hex: string }[]; fonts: { heading: string; body: string } };

const sc = (id: string) => `/service-clients/${encodeURIComponent(id)}`;

export const csApi = {
  settings: () => apiRequest<CsSettings>('/client-services/settings'),
  saveSettings: (data: { defaultAdSpendCapCents?: number; adChangesEnabled?: boolean; metaToken?: string }) =>
    apiRequest<CsSettings>('/client-services/settings', { method: 'PATCH', body: JSON.stringify(data) }),
  startGoogleSignIn: () =>
    apiRequest<{ url: string }>('/client-services/google/start', {
      method: 'POST',
      body: JSON.stringify({ apiBaseUrl: getAbsoluteApiBase() }),
    }),
  disconnectGoogle: () => apiRequest<CsSettings>('/client-services/google/disconnect', { method: 'POST' }),
  board: () => apiRequest<CsBoardRow[]>('/client-services/board'),
  summary: (id: string) => apiRequest<CsClientSummary>(`${sc(id)}/summary`),
  section: (id: string, section: string) => apiRequest<CsSectionData>(`${sc(id)}/sections/${encodeURIComponent(section)}`),
  sync: (id: string) => apiRequest<{ ok: boolean }>(`${sc(id)}/sync`, { method: 'POST' }),
  saveClient: (
    id: string,
    data: { adSpendCapCents?: number | null; brandKit?: CsBrandKit; website?: string; linkedClientId?: string | null }
  ) =>
    apiRequest<ServiceClientRow>(sc(id), { method: 'PATCH', body: JSON.stringify(data) }),
  money: (id: string) => apiRequest<CsMoney>(`${sc(id)}/money`),
  activity: (id: string) => apiRequest<CsActivityRow[]>(`${sc(id)}/activity`),
  report: (id: string, month: string) => apiRequest<CsReport>(`${sc(id)}/report?month=${encodeURIComponent(month)}`),
  saveReport: (id: string, month: string) =>
    apiRequest<CsDriveFile>(`${sc(id)}/report/save`, { method: 'POST', body: JSON.stringify({ month }) }),
  files: (id: string, folderId?: string) =>
    apiRequest<CsFiles>(`${sc(id)}/files${folderId ? `?folderId=${encodeURIComponent(folderId)}` : ''}`),
  setUpFiles: (id: string) => apiRequest<CsFiles>(`${sc(id)}/files/setup`, { method: 'POST' }),
  uploadFile: (id: string, folderId: string, file: File) => {
    const fd = new FormData();
    fd.append('folderId', folderId);
    fd.append('file', file);
    return apiRequestForm<CsDriveFile>(`${sc(id)}/files/upload`, fd);
  },
  /** Drive images need the session header, so they are fetched and handed back as a local object URL. */
  imageUrl: async (id: string, fileId: string): Promise<string> => {
    const token = getAuthToken();
    const res = await fetch(`${getApiBase()}${sc(id)}/files/${encodeURIComponent(fileId)}/image`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Could not load the image');
    return URL.createObjectURL(await res.blob());
  },
  vault: (id: string) => apiRequest<{ entries: CsVaultEntry[]; log: CsVaultLog[] }>(`${sc(id)}/vault`),
  addVaultEntry: (id: string, data: CsVaultInput) =>
    apiRequest<CsVaultEntry>(`${sc(id)}/vault`, { method: 'POST', body: JSON.stringify(data) }),
  updateVaultEntry: (id: string, entryId: string, data: CsVaultInput) =>
    apiRequest<CsVaultEntry>(`${sc(id)}/vault/${encodeURIComponent(entryId)}`, { method: 'PATCH', body: JSON.stringify(data) }),
  revealVaultEntry: (id: string, entryId: string) =>
    apiRequest<{ password: string }>(`${sc(id)}/vault/${encodeURIComponent(entryId)}/reveal`, { method: 'POST' }),
  removeVaultEntry: (id: string, entryId: string) =>
    apiRequest<void>(`${sc(id)}/vault/${encodeURIComponent(entryId)}`, { method: 'DELETE' }),
};
