import { ApiError, apiFetch, type OurWorksGalleryPayload, type ServicesGalleryPayload } from '@/lib/api';
import type {
  BlogArticle,
  CaseStudyAdmin,
  ConfessionReview,
  FooterTheme,
  ServiceOfferingAdmin,
  SiteSettingsPayload,
  TeamIntroPayload,
  TeamPagePayload,
  TrustedFoundersData,
  WorksProject,
} from './types';

async function adminJson<T>(path: string, init?: RequestInit): Promise<T> {
  return apiFetch<T>(path, { credentials: 'include', ...init });
}

async function adminForm<T>(path: string, form: FormData, method = 'POST'): Promise<T> {
  const res = await fetch(path, { method, credentials: 'include', body: form });
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    if (!res.ok) throw new ApiError('Invalid response', res.status);
    throw new ApiError('Response was not JSON', res.status);
  }
  if (!res.ok) {
    const msg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error) +
          (typeof data === 'object' &&
          data !== null &&
          'detail' in data &&
          (data as { detail: unknown }).detail
            ? ` (${String((data as { detail: unknown }).detail)})`
            : '')
        : res.statusText;
    throw new ApiError(msg || 'Request failed', res.status, data);
  }
  return data as T;
}

export const adminAuthApi = {
  check: () => adminJson<{ logged_in: boolean; username?: string }>('/api/admin-auth.php'),
  login: (username: string, password: string) =>
    adminJson<{ ok: boolean; username: string }>('/api/admin-auth.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    }),
  logout: () =>
    fetch('/api/admin-auth.php', { method: 'DELETE', credentials: 'include' }).then(() => undefined),
  resetPassword: (payload: {
    recovery_code: string;
    new_username: string;
    new_password: string;
  }) =>
    adminJson<{ ok: boolean }>('/api/admin-auth.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'forgot-reset', ...payload }),
    }),
};

export const worksApi = {
  list: () => adminJson<WorksProject[]>('/api/works-projects.php?admin=1'),
  getBySlug: (slug: string) =>
    adminJson<WorksProject>(`/api/works-projects.php?admin=1&slug=${encodeURIComponent(slug)}`),
  create: (form: FormData) => adminForm('/api/works-projects.php', form),
  update: (form: FormData) => {
    form.append('action', 'update-project');
    return adminForm('/api/works-projects.php', form);
  },
  deleteProject: (id: string | number) =>
    adminJson(`/api/works-projects.php?entity=project&id=${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
    }),
  addBlock: (form: FormData) => {
    form.append('action', 'add-block');
    return adminForm('/api/works-projects.php', form);
  },
  addBlocksBulk: (form: FormData) => {
    form.append('action', 'add-blocks-bulk');
    return adminForm<{ ok: boolean; count?: number; ids?: string[] }>('/api/works-projects.php', form);
  },
  updateBlock: (payload: Record<string, unknown>) =>
    adminJson('/api/works-projects.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-block', ...payload }),
    }),
  deleteBlock: (id: string | number) =>
    adminJson(`/api/works-projects.php?entity=block&id=${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
    }),
  reorderBlocks: (orderedIds: (string | number)[]) =>
    adminJson('/api/works-projects.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reorder-blocks', ids: orderedIds.map(Number) }),
    }),
  reorderProjects: (orderedIds: (string | number)[]) =>
    adminJson('/api/works-projects.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reorder-projects', ids: orderedIds.map(Number) }),
    }),
  reorderProjectsSwap: (a: WorksProject, b: WorksProject, ordA: number, ordB: number) =>
    Promise.all([
      adminJson('/api/works-projects.php', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-project',
          id: Number(a.id),
          title: a.title,
          slug: a.slug,
          industry: a.industry || '',
          categories: a.categories || '',
          summary: a.summary || '',
          sort_order: ordB,
          is_published: a.is_published,
        }),
      }),
      adminJson('/api/works-projects.php', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-project',
          id: Number(b.id),
          title: b.title,
          slug: b.slug,
          industry: b.industry || '',
          categories: b.categories || '',
          summary: b.summary || '',
          sort_order: ordA,
          is_published: b.is_published,
        }),
      }),
    ]),
};

export const caseStudyApi = {
  listSlugs: () => adminJson<{ slug: string; title?: string }[]>('/api/case-study-admin.php'),
  get: (slug: string) =>
    adminJson<CaseStudyAdmin>(`/api/case-study-admin.php?slug=${encodeURIComponent(slug)}`),
  save: (payload: CaseStudyAdmin) =>
    adminJson('/api/case-study-admin.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
};

export const blogApi = {
  list: () => adminJson<BlogArticle[]>('/api/blog-posts.php?admin=1'),
  create: (form: FormData) => {
    form.append('action', 'create-article');
    return adminForm('/api/blog-posts.php', form);
  },
  update: (form: FormData) => {
    form.append('action', 'update-article');
    return adminForm('/api/blog-posts.php', form);
  },
  delete: (id: string | number) =>
    adminJson(`/api/blog-posts.php?entity=article&id=${encodeURIComponent(String(id))}`, {
      method: 'DELETE',
    }),
  uploadInlineImage: (file: Blob, filename: string) => {
    const form = new FormData();
    form.append('action', 'upload-inline-image');
    form.append('file', file, filename || 'image.jpg');
    return adminForm<{ location: string }>('/api/blog-posts.php', form);
  },
};

export const siteSettingsApi = {
  get: () => adminJson<SiteSettingsPayload>('/api/site-settings.php'),
  save: (payload: SiteSettingsPayload) =>
    adminJson<SiteSettingsPayload>('/api/site-settings.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
};

export const servicesLandingApi = {
  get: () => adminJson<{ html_content: string }>('/api/services-landing.php'),
  save: (html_content: string) =>
    adminJson('/api/services-landing.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ html_content }),
    }),
};

export const serviceOfferingsApi = {
  list: () => adminJson<ServiceOfferingAdmin[]>('/api/service-offerings.php?admin=1'),
  create: (payload: ServiceOfferingAdmin) =>
    adminJson('/api/service-offerings.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  update: (payload: ServiceOfferingAdmin & { id: number | string }) =>
    adminJson('/api/service-offerings.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  delete: (id: string | number) =>
    adminJson(`/api/service-offerings.php?id=${encodeURIComponent(String(id))}`, { method: 'DELETE' }),
  seedDefaults: (items: ServiceOfferingAdmin[]) =>
    adminJson('/api/service-offerings.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'seed-defaults', items }),
    }),
};

export const footerThemeApi = {
  get: () => adminJson<FooterTheme>('/api/footer-theme.php'),
  save: (theme: FooterTheme) => {
    const params = new URLSearchParams(theme as Record<string, string>);
    return fetch('/api/footer-theme.php', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    }).then(async (res) => {
      const data = await res.json();
      if (!res.ok) throw new ApiError(data?.error || 'Save failed', res.status, data);
      return data as FooterTheme;
    });
  },
};

export const confessionsApi = {
  list: () => adminJson<ConfessionReview[]>('/api/confessions.php'),
  create: (entry: Omit<ConfessionReview, 'id'> & { id?: string }) =>
    adminJson('/api/confessions.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }),
  update: (entry: ConfessionReview) =>
    adminJson('/api/confessions.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }),
  delete: (id: string) =>
    adminJson(`/api/confessions.php?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export const ourWorksGalleryApi = {
  get: () => adminJson<OurWorksGalleryPayload>('/api/our-works-gallery.php'),
  save: (form: FormData) => adminForm('/api/our-works-gallery.php', form),
};

export const servicesGalleryApi = {
  get: () => adminJson<ServicesGalleryPayload>('/api/services-gallery.php'),
  save: (form: FormData) => adminForm('/api/services-gallery.php', form),
};

export const trustedFoundersApi = {
  get: () => adminJson<TrustedFoundersData>('/api/trusted-founders.php'),
  saveSettings: (form: FormData) => {
    form.append('action', 'settings');
    return adminForm('/api/trusted-founders.php', form);
  },
  saveVideos: (form: FormData) => {
    if (!form.get('action')) form.append('action', 'save_videos');
    return adminForm('/api/trusted-founders.php', form);
  },
};

export const teamIntroApi = {
  get: () => adminJson<TeamIntroPayload>('/api/team-intro.php'),
  saveSettings: (form: FormData) => {
    form.append('action', 'settings');
    return adminForm('/api/team-intro.php', form);
  },
  addMember: (form: FormData) => {
    form.append('action', 'member');
    return adminForm('/api/team-intro.php', form);
  },
  updateMember: (payload: Record<string, unknown> | FormData) => {
    if (payload instanceof FormData) {
      return adminForm('/api/team-intro.php', payload, 'PUT');
    }
    return adminJson('/api/team-intro.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
  deleteMember: (id: string | number) =>
    adminJson(`/api/team-intro.php?id=${encodeURIComponent(String(id))}`, { method: 'DELETE' }),
};

export const teamPageApi = {
  get: () => adminJson<TeamPagePayload>('/api/team-page.php'),
  addMember: (form: FormData) => adminForm('/api/team-page.php', form),
  updateMember: (form: FormData) => adminForm('/api/team-page.php', form, 'PUT'),
  deleteMember: (id: string | number) =>
    adminJson(`/api/team-page.php?id=${encodeURIComponent(String(id))}`, { method: 'DELETE' }),
};
