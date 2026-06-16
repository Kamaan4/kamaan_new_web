import { FormEvent, useEffect, useMemo, useState } from 'react';
import { serviceOfferingsApi, servicesLandingApi } from '../api';
import type { ServiceOfferingAdmin } from '../types';
import { SERVICE_OFFERINGS } from '@/lib/serviceOfferings';
import servicesMainHtml from '@/markup/services-main.html?raw';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
} from '../components/ui';

type View = 'landing' | 'list' | 'offering';

const EMPTY_OFFERING: ServiceOfferingAdmin = {
  category: 'design',
  slug: '',
  title: '',
  summary: '',
  intro: '',
  body: [''],
  deliverables: [''],
  sort_order: 0,
  is_published: 1,
};

export function ServicesAdminPage() {
  const [view, setView] = useState<View>('landing');
  const [landingHtml, setLandingHtml] = useState(servicesMainHtml);
  const [offerings, setOfferings] = useState<ServiceOfferingAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<ServiceOfferingAdmin>(EMPTY_OFFERING);
  const [editId, setEditId] = useState<number | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([servicesLandingApi.get(), serviceOfferingsApi.list()])
      .then(([landing, list]) => {
        setLandingHtml(landing.html_content || servicesMainHtml);
        setOfferings(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        setLandingHtml(servicesMainHtml);
        setOfferings([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return offerings;
    return offerings.filter(
      (o) =>
        o.title.toLowerCase().includes(q) ||
        o.slug.toLowerCase().includes(q) ||
        o.category.toLowerCase().includes(q),
    );
  }, [offerings, search]);

  const onSaveLanding = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await servicesLandingApi.save(landingHtml);
      window.alert('Services landing page saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save landing HTML.');
    }
  };

  const onSeedDefaults = async () => {
    if (!window.confirm('Import bundled service offerings into the database? Existing rows are kept.')) return;
    try {
      const items = SERVICE_OFFERINGS.map((o, i) => ({
        category: o.category,
        slug: o.slug,
        title: o.title,
        summary: o.summary,
        intro: o.intro,
        body: o.body,
        deliverables: o.deliverables,
        page: o.page,
        sort_order: i,
        is_published: 1,
      }));
      await serviceOfferingsApi.seedDefaults(items);
      if (!landingHtml.trim()) {
        await servicesLandingApi.save(servicesMainHtml);
      }
      load();
      window.alert('Imported default services catalog.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not seed defaults.');
    }
  };

  const onSaveOffering = async (e: FormEvent) => {
    e.preventDefault();
    const body = form.body.filter((line) => line.trim());
    const deliverables = form.deliverables.filter((line) => line.trim());
    const payload = { ...form, body, deliverables };
    try {
      if (editId) {
        await serviceOfferingsApi.update({ ...payload, id: editId });
      } else {
        await serviceOfferingsApi.create(payload);
      }
      setView('list');
      setForm(EMPTY_OFFERING);
      setEditId(null);
      load();
      window.alert(editId ? 'Offering updated.' : 'Offering created.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save offering.');
    }
  };

  const onDeleteOffering = async (id: number) => {
    if (!window.confirm('Delete this service offering?')) return;
    try {
      await serviceOfferingsApi.delete(id);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not delete offering.');
    }
  };

  if (view === 'landing') {
    return (
      <>
        <AdminPageHeader
          title="Services — landing page"
          hint="HTML for /services. Confessions marquee is managed under Client confessions."
        />
        <AdminActions>
          <AdminButton variant="secondary" onClick={() => setView('list')}>
            Manage offerings
          </AdminButton>
          <AdminButton variant="secondary" onClick={() => void onSeedDefaults()}>
            Import defaults from code
          </AdminButton>
        </AdminActions>
        <AdminCard title="Services landing HTML">
          <form onSubmit={(e) => void onSaveLanding(e)}>
            <AdminField label="HTML content">
              <textarea
                rows={24}
                value={landingHtml}
                onChange={(e) => setLandingHtml(e.target.value)}
                style={{ fontFamily: 'monospace', fontSize: 13 }}
              />
            </AdminField>
            <AdminActions>
              <AdminButton type="submit">Save landing page</AdminButton>
            </AdminActions>
          </form>
        </AdminCard>
      </>
    );
  }

  if (view === 'offering') {
    return (
      <>
        <AdminPageHeader
          title={editId ? 'Edit service offering' : 'New service offering'}
          hint="Detail pages live at /services/:category/:slug"
        />
        <form onSubmit={(e) => void onSaveOffering(e)}>
          <AdminCard title="Basics">
            <AdminField label="Category">
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                <option value="design">design</option>
                <option value="develop">develop</option>
                <option value="market">market</option>
                <option value="manage">manage</option>
              </select>
            </AdminField>
            <AdminField label="Slug">
              <input
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                required
              />
            </AdminField>
            <AdminField label="Title">
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                required
              />
            </AdminField>
            <AdminField label="Summary (SEO)">
              <textarea
                rows={2}
                value={form.summary}
                onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Intro">
              <textarea
                rows={3}
                value={form.intro}
                onChange={(e) => setForm((f) => ({ ...f, intro: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Sort order">
              <input
                type="number"
                value={form.sort_order ?? 0}
                onChange={(e) =>
                  setForm((f) => ({ ...f, sort_order: Number.parseInt(e.target.value, 10) || 0 }))
                }
              />
            </AdminField>
            <AdminField label="Published">
              <select
                value={Number(form.is_published) ? '1' : '0'}
                onChange={(e) =>
                  setForm((f) => ({ ...f, is_published: e.target.value === '1' ? 1 : 0 }))
                }
              >
                <option value="1">Yes</option>
                <option value="0">No</option>
              </select>
            </AdminField>
          </AdminCard>
          <AdminCard title="Body paragraphs (one per line)">
            <textarea
              rows={8}
              value={form.body.join('\n')}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value.split('\n') }))}
            />
          </AdminCard>
          <AdminCard title="Deliverables (one per line)">
            <textarea
              rows={6}
              value={form.deliverables.join('\n')}
              onChange={(e) => setForm((f) => ({ ...f, deliverables: e.target.value.split('\n') }))}
            />
          </AdminCard>
          <AdminCard title="Page template (JSON)">
            <textarea
              rows={12}
              value={form.page ? JSON.stringify(form.page, null, 2) : ''}
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) {
                  setForm((f) => ({ ...f, page: undefined }));
                  return;
                }
                try {
                  setForm((f) => ({ ...f, page: JSON.parse(raw) as Record<string, unknown> }));
                } catch {
                  /* keep typing */
                }
              }}
              style={{ fontFamily: 'monospace', fontSize: 13 }}
            />
          </AdminCard>
          <AdminActions>
            <AdminButton type="submit">Save offering</AdminButton>
            <AdminButton variant="secondary" onClick={() => setView('list')}>
              Cancel
            </AdminButton>
          </AdminActions>
        </form>
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        title="Services — offerings"
        hint="Catalog for /services/:category/:slug. Import defaults once, then edit here."
      />
      <AdminActions>
        <AdminButton variant="secondary" onClick={() => setView('landing')}>
          Edit landing HTML
        </AdminButton>
        <AdminButton variant="secondary" onClick={() => void onSeedDefaults()}>
          Import defaults
        </AdminButton>
        <AdminButton
          onClick={() => {
            setForm(EMPTY_OFFERING);
            setEditId(null);
            setView('offering');
          }}
        >
          New offering
        </AdminButton>
      </AdminActions>
      <input
        className="k-admin__search"
        placeholder="Search offerings…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {loading ? (
        <p className="k-admin__loading">Loading…</p>
      ) : (
        filtered.map((o) => (
          <div key={String(o.id ?? `${o.category}-${o.slug}`)} className="k-admin__list-item">
            <div>
              <strong>{o.title}</strong>
              <span className="k-admin__hint">
                {o.category}/{o.slug}
                {Number(o.is_published) ? '' : ' · draft'}
              </span>
            </div>
            <div className="k-admin__table-actions">
              <AdminButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditId(Number(o.id));
                  setForm({
                    ...o,
                    body: o.body?.length ? o.body : [''],
                    deliverables: o.deliverables?.length ? o.deliverables : [''],
                  });
                  setView('offering');
                }}
              >
                Edit
              </AdminButton>{' '}
              {o.id ? (
                <AdminButton size="sm" variant="danger" onClick={() => void onDeleteOffering(Number(o.id))}>
                  Delete
                </AdminButton>
              ) : null}
            </div>
          </div>
        ))
      )}
    </>
  );
}
