import { FormEvent, useEffect, useMemo, useState } from 'react';
import { caseStudyApi, worksApi } from '../api';
import type { CaseStudyAdmin, WorksBlock, WorksProject } from '../types';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminHint,
  AdminPageHeader,
} from '../components/ui';
import { slugifyTitle } from '@/lib/slugify';
import { WORKS_TYPES, normalizeWorksType } from '@/lib/worksTypes';

type View = 'list' | 'edit';

const EMPTY_CASE: CaseStudyAdmin = {
  slug: '',
  title: '',
  year: new Date().getFullYear(),
  industry: '',
  hero_color: '#0a0a0a',
  hero_initials: '',
  tagline: '',
  hero_intro: '',
  promo_badge: '',
  promo_kicker: '',
  promo_headline: '',
  promo_video_poster_url: '',
  launch_project_url: '',
  launch_project_label: '',
  client_name: '',
  client_country_code: '',
  location_label: '',
  timezone: 'UTC',
  case_study_video_title: '',
  case_study_video_title_color: '#ffffff',
  promo_overlay_label: '',
  promo_video_url: '',
  post_video_heading: '',
  post_video_description: '',
  is_published: 1,
};

export function WorksAdminPage() {
  const [projects, setProjects] = useState<WorksProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<View>('list');
  const [editId, setEditId] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [blocks, setBlocks] = useState<WorksBlock[]>([]);
  const [caseStudy, setCaseStudy] = useState<CaseStudyAdmin>(EMPTY_CASE);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [blockFiles, setBlockFiles] = useState<File[]>([]);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [editBlock, setEditBlock] = useState<WorksBlock | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    industry: '',
    categories: '',
    summary: '',
    main_media_type: 'image',
    sort_order: '0',
    is_published: '1',
  });

  const blockPreviewUrl = (url?: string) => {
    if (!url) return '';
    const s = url.trim();
    if (/^https?:\/\//i.test(s)) return s;
    if (s.startsWith('./media/')) return `/media/${s.slice('./media/'.length)}`;
    if (s.startsWith('media/')) return `/${s}`;
    if (s.startsWith('/')) return s;
    return s;
  };

  const loadProjects = () => {
    setLoading(true);
    worksApi
      .list()
      .then((rows) => setProjects(Array.isArray(rows) ? rows : []))
      .catch(() => setProjects([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) =>
      `${p.title || ''} ${p.slug || ''}`.toLowerCase().includes(q),
    );
  }, [projects, search]);

  const previewUrl = editSlug
    ? `/works/${encodeURIComponent(editSlug)}`
    : form.title.trim()
      ? `/works/${encodeURIComponent(slugifyTitle(form.title))}`
      : '/works/…';

  const resetForm = () => {
    setEditId('');
    setEditSlug('');
    setMediaFile(null);
    setBlocks([]);
    setCaseStudy(EMPTY_CASE);
    setForm({
      title: '',
      industry: '',
      categories: '',
      summary: '',
      main_media_type: 'image',
      sort_order: '0',
      is_published: '1',
    });
  };

  const openEdit = async (project: WorksProject) => {
    setEditId(String(project.id));
    setEditSlug(project.slug || '');
    setForm({
      title: project.title || '',
      industry: project.industry || '',
      categories: project.categories || '',
      summary: project.summary || '',
      main_media_type: project.main_media_type || 'image',
      sort_order: String(project.sort_order ?? 0),
      is_published: Number(project.is_published) ? '1' : '0',
    });
    setView('edit');
    if (!project.slug) return;
    try {
      const full = await worksApi.getBySlug(project.slug);
      setBlocks(full.blocks || []);
      const cs = await caseStudyApi.get(project.slug);
      setCaseStudy({ ...EMPTY_CASE, ...cs, slug: project.slug, title: project.title || cs.title });
    } catch {
      setBlocks([]);
      setCaseStudy({
        ...EMPTY_CASE,
        slug: project.slug || '',
        title: project.title || '',
        industry: project.industry || '',
      });
    }
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.industry || !normalizeWorksType(form.industry)) {
      window.alert('Select a type: Design, Development, Marketing, or Management.');
      return;
    }
    if (!editId && !mediaFile) {
      window.alert('Cover image or video is required for new case studies.');
      return;
    }
    setSaving(true);
    const wasEdit = Boolean(editId);
    try {
      const fd = new FormData();
      if (editId) fd.append('id', editId);
      fd.append('title', form.title);
      fd.append('industry', form.industry);
      fd.append('categories', form.categories);
      fd.append('summary', form.summary);
      fd.append('main_media_type', form.main_media_type);
      fd.append('sort_order', form.sort_order);
      fd.append('is_published', form.is_published);
      if (mediaFile) fd.append('main_media', mediaFile);

      let slug = editSlug;
      if (wasEdit) {
        await worksApi.update(fd);
      } else {
        fd.append('action', 'create-project');
        const created = (await worksApi.create(fd)) as { slug?: string; id?: string };
        slug = created.slug || slugifyTitle(form.title);
        setEditId(String(created.id || ''));
        setEditSlug(slug);
      }

      const published = form.is_published === '1' ? 1 : 0;
      await caseStudyApi.save({
        ...caseStudy,
        slug,
        title: form.title,
        industry: form.industry,
        is_published: published,
      });

      setMediaFile(null);
      loadProjects();
      window.alert(
        wasEdit
          ? 'Saved. Add more gallery images below if needed.'
          : 'Created. You can now add gallery images below.',
      );
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save case study.');
    } finally {
      setSaving(false);
    }
  };

  const onDeleteProject = async (id: string | number) => {
    if (!window.confirm('Delete this case study and all its gallery media?')) return;
    try {
      await worksApi.deleteProject(id);
      loadProjects();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not delete.');
    }
  };

  const onBulkUpload = async () => {
    if (!editId) {
      window.alert('Save the case study first (title, type, cover), then upload gallery images.');
      return;
    }
    if (!blockFiles.length) {
      window.alert('Choose one or more images to upload.');
      return;
    }
    setUploadingGallery(true);
    const fd = new FormData();
    fd.append('project_id', editId);
    for (const file of blockFiles) {
      fd.append('media', file);
    }
    try {
      await worksApi.addBlocksBulk(fd);
      setBlockFiles([]);
      if (editSlug) {
        const full = await worksApi.getBySlug(editSlug);
        setBlocks(full.blocks || []);
      }
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not upload images.');
    } finally {
      setUploadingGallery(false);
    }
  };

  const onSaveBlockEdit = async () => {
    if (!editBlock) return;
    try {
      await worksApi.updateBlock({
        id: Number(editBlock.id),
        media_type: editBlock.media_type,
        layout_type: editBlock.layout_type,
        caption: editBlock.caption,
        sort_order: editBlock.sort_order,
      });
      setEditBlock(null);
      if (editSlug) {
        const full = await worksApi.getBySlug(editSlug);
        setBlocks(full.blocks || []);
      }
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not update block.');
    }
  };

  const reorderBlock = async (blockId: string | number, dir: -1 | 1) => {
    const idx = blocks.findIndex((b) => String(b.id) === String(blockId));
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= blocks.length) return;
    const next = [...blocks];
    const tmp = next[idx];
    next[idx] = next[swap];
    next[swap] = tmp;
    try {
      await worksApi.reorderBlocks(next.map((b) => b.id));
      setBlocks(next);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not reorder.');
    }
  };

  const reorder = async (projectId: string | number, dir: -1 | 1) => {
    const idx = filtered.findIndex((p) => String(p.id) === String(projectId));
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= filtered.length) return;
    const next = [...filtered];
    const tmp = next[idx];
    next[idx] = next[swap];
    next[swap] = tmp;
    try {
      await worksApi.reorderProjects(next.map((p) => p.id));
      loadProjects();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not reorder.');
    }
  };

  if (view === 'edit') {
    return (
      <>
        <AdminPageHeader
          title={editId ? 'Edit case study' : 'New case study'}
          hint={`Public URL: ${previewUrl}`}
        />
        <form onSubmit={(e) => void onSave(e)}>
          <AdminCard title="Basics">
            <AdminField label="Title" hint="URL is set once from the title when you create this item.">
              <input
                value={form.title}
                onChange={(e) => {
                  setForm((f) => ({ ...f, title: e.target.value }));
                  setCaseStudy((c) => ({ ...c, title: e.target.value }));
                }}
                required
              />
            </AdminField>
            {editSlug ? (
              <AdminField label="Public URL">
                <input value={previewUrl} readOnly disabled />
              </AdminField>
            ) : null}
            <AdminField label="Type" hint="Shown on the Our Works filter.">
              <select
                value={form.industry}
                onChange={(e) => {
                  setForm((f) => ({ ...f, industry: e.target.value }));
                  setCaseStudy((c) => ({ ...c, industry: e.target.value }));
                }}
                required
              >
                <option value="">Select type…</option>
                {WORKS_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Categories" hint="comma separated">
              <input
                value={form.categories}
                onChange={(e) => setForm((f) => ({ ...f, categories: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Sort order">
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Published">
              <select
                value={form.is_published}
                onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.value }))}
              >
                <option value="1">Yes — visible on /works and {previewUrl}</option>
                <option value="0">No — hidden</option>
              </select>
            </AdminField>
          </AdminCard>

          <AdminCard title="Cover (Our Works card)">
            <AdminField label="Media type">
              <select
                value={form.main_media_type}
                onChange={(e) => setForm((f) => ({ ...f, main_media_type: e.target.value }))}
              >
                <option value="image">Image</option>
                <option value="video">Video</option>
              </select>
            </AdminField>
            <AdminField label="Cover file" hint={editId ? 'Leave empty to keep current cover.' : 'Required.'}>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                required={!editId}
              />
            </AdminField>
            <AdminField label="Short description">
              <textarea
                rows={3}
                value={form.summary}
                onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              />
            </AdminField>
          </AdminCard>

          <AdminCard title="Detail page copy">
            <AdminField label="Intro paragraph">
              <textarea
                rows={6}
                value={caseStudy.hero_intro || ''}
                onChange={(e) => setCaseStudy((c) => ({ ...c, hero_intro: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Services" hint="comma separated">
              <input
                value={caseStudy.promo_badge || ''}
                onChange={(e) => setCaseStudy((c) => ({ ...c, promo_badge: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Launch project URL">
              <input
                value={caseStudy.launch_project_url || ''}
                onChange={(e) => setCaseStudy((c) => ({ ...c, launch_project_url: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Launch button label">
              <input
                value={caseStudy.launch_project_label || ''}
                onChange={(e) => setCaseStudy((c) => ({ ...c, launch_project_label: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Page background">
              <input
                type="color"
                value={caseStudy.hero_color || '#0a0a0a'}
                onChange={(e) => setCaseStudy((c) => ({ ...c, hero_color: e.target.value }))}
              />
            </AdminField>
          </AdminCard>

          <AdminActions>
            <AdminButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save case study'}
            </AdminButton>
            <AdminButton
              variant="secondary"
              type="button"
              onClick={() => {
                setView('list');
                resetForm();
              }}
            >
              Back to list
            </AdminButton>
          </AdminActions>
        </form>

        <AdminCard title="Gallery images (detail page)">
          <AdminHint>
            Bulk upload images for the scroll gallery on the case study page. The cover image above is only used on
            the Our Works grid — upload it here too if you want it inside the case study.
          </AdminHint>
          {!editId ? (
            <p className="k-admin__hint">Save the case study once (title, type, cover), then upload images here.</p>
          ) : (
            <>
              <AdminField label="Images" hint="Select multiple files, then upload.">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => setBlockFiles(Array.from(e.target.files || []))}
                />
              </AdminField>
              {blockFiles.length > 0 ? (
                <p className="k-admin__hint">{blockFiles.length} file(s) selected</p>
              ) : null}
              <AdminActions>
                <AdminButton
                  type="button"
                  disabled={uploadingGallery || blockFiles.length === 0}
                  onClick={() => void onBulkUpload()}
                >
                  {uploadingGallery ? 'Uploading…' : 'Upload images'}
                </AdminButton>
              </AdminActions>

              {blocks.length === 0 ? (
                <p className="k-admin__hint">No gallery images yet.</p>
              ) : (
                <div className="k-admin__table-wrap">
                  <table className="k-admin__table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Preview</th>
                        <th>Caption</th>
                        <th className="k-admin__table-actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {blocks.map((b, idx) => (
                        <tr key={String(b.id)}>
                          <td>{idx + 1}</td>
                          <td>
                            {b.media_url ? (
                              <img
                                src={blockPreviewUrl(b.media_url)}
                                alt=""
                                width={72}
                                height={48}
                                style={{ objectFit: 'cover', borderRadius: 4 }}
                              />
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>{b.caption || '—'}</td>
                          <td className="k-admin__table-actions">
                            <AdminButton
                              size="sm"
                              variant="secondary"
                              disabled={idx === 0}
                              onClick={() => void reorderBlock(b.id, -1)}
                            >
                              ▲
                            </AdminButton>{' '}
                            <AdminButton
                              size="sm"
                              variant="secondary"
                              disabled={idx === blocks.length - 1}
                              onClick={() => void reorderBlock(b.id, 1)}
                            >
                              ▼
                            </AdminButton>{' '}
                            <AdminButton size="sm" variant="secondary" onClick={() => setEditBlock({ ...b })}>
                              Edit caption
                            </AdminButton>{' '}
                            <AdminButton
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                if (!window.confirm('Delete this image?')) return;
                                void worksApi.deleteBlock(b.id).then(async () => {
                                  if (editSlug) {
                                    const full = await worksApi.getBySlug(editSlug);
                                    setBlocks(full.blocks || []);
                                  }
                                });
                              }}
                            >
                              Delete
                            </AdminButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </AdminCard>

        {editBlock ? (
          <AdminCard title="Edit gallery caption" highlight>
            <AdminField label="Caption">
              <input
                value={editBlock.caption || ''}
                onChange={(e) => setEditBlock((b) => (b ? { ...b, caption: e.target.value } : b))}
              />
            </AdminField>
            <AdminActions>
              <AdminButton type="button" onClick={() => void onSaveBlockEdit()}>
                Save
              </AdminButton>
              <AdminButton variant="secondary" type="button" onClick={() => setEditBlock(null)}>
                Cancel
              </AdminButton>
            </AdminActions>
          </AdminCard>
        ) : null}
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        title="Case studies"
        hint="Manage Our Works cards and detail pages at /works and /works/:name."
      />
      <AdminActions>
        <input
          className="k-admin__search"
          placeholder="Search case studies…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <AdminButton
          onClick={() => {
            resetForm();
            setView('edit');
          }}
        >
          Add case study
        </AdminButton>
      </AdminActions>
      {loading ? (
        <p className="k-admin__loading">Loading…</p>
      ) : (
        filtered.map((p, idx) => (
          <div key={String(p.id)} className="k-admin__list-item">
            <div>
              <strong>{p.title}</strong>
              <span className="k-admin__hint">
                /works/{p.slug}
                {Number(p.is_published) ? '' : ' · draft'}
              </span>
            </div>
            <div className="k-admin__table-actions">
              <AdminButton
                size="sm"
                variant="secondary"
                disabled={idx === 0}
                onClick={() => void reorder(p.id, -1)}
              >
                ▲
              </AdminButton>{' '}
              <AdminButton
                size="sm"
                variant="secondary"
                disabled={idx === filtered.length - 1}
                onClick={() => void reorder(p.id, 1)}
              >
                ▼
              </AdminButton>{' '}
              <AdminButton size="sm" variant="secondary" onClick={() => void openEdit(p)}>
                Edit
              </AdminButton>{' '}
              <AdminButton size="sm" variant="danger" onClick={() => void onDeleteProject(p.id)}>
                Delete
              </AdminButton>
            </div>
          </div>
        ))
      )}
    </>
  );
}
