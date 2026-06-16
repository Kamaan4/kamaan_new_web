import { FormEvent, useEffect, useMemo, useState } from 'react';
import { caseStudyApi, worksApi } from '../api';
import type { CaseStudyAdmin, WorksBlock, WorksProject } from '../types';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
} from '../components/ui';

type View = 'list' | 'project' | 'template';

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
  book_call_url: '',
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
  const [activeProjectId, setActiveProjectId] = useState('');
  const [blocks, setBlocks] = useState<WorksBlock[]>([]);
  const [caseSlugs, setCaseSlugs] = useState<{ slug: string; title?: string }[]>([]);
  const [caseStudy, setCaseStudy] = useState<CaseStudyAdmin>(EMPTY_CASE);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [blockFile, setBlockFile] = useState<File | null>(null);
  const [editBlock, setEditBlock] = useState<WorksBlock | null>(null);
  const [projectForm, setProjectForm] = useState({
    title: '',
    slug: '',
    industry: '',
    categories: '',
    summary: '',
    main_media_type: 'image',
    sort_order: '0',
    is_published: '1',
  });
  const [blockForm, setBlockForm] = useState({
    media_type: 'image',
    layout_type: 'long',
    caption: '',
    sort_order: '0',
  });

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
    caseStudyApi
      .listSlugs()
      .then((rows) => setCaseSlugs(Array.isArray(rows) ? rows : []))
      .catch(() => setCaseSlugs([]));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) =>
      `${p.title || ''} ${p.slug || ''}`.toLowerCase().includes(q),
    );
  }, [projects, search]);

  const resetProjectForm = () => {
    setEditId('');
    setMediaFile(null);
    setProjectForm({
      title: '',
      slug: '',
      industry: '',
      categories: '',
      summary: '',
      main_media_type: 'image',
      sort_order: '0',
      is_published: '1',
    });
  };

  const openTemplate = async (projectId: string) => {
    setActiveProjectId(projectId);
    setEditId(projectId);
    setView('template');
    const project = projects.find((p) => String(p.id) === String(projectId));
    if (!project?.slug) return;
    try {
      const full = await worksApi.getBySlug(project.slug);
      setBlocks(full.blocks || []);
      if (caseStudy.slug !== project.slug) {
        const cs = await caseStudyApi.get(project.slug);
        setCaseStudy({ ...EMPTY_CASE, ...cs, slug: project.slug });
      }
    } catch {
      setBlocks([]);
    }
  };

  const onSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    if (editId) fd.append('id', editId);
    fd.append('title', projectForm.title);
    fd.append('slug', projectForm.slug);
    fd.append('industry', projectForm.industry);
    fd.append('categories', projectForm.categories);
    fd.append('summary', projectForm.summary);
    fd.append('main_media_type', projectForm.main_media_type);
    fd.append('sort_order', projectForm.sort_order);
    fd.append('is_published', projectForm.is_published);
    if (mediaFile) fd.append('main_media', mediaFile);
    try {
      if (editId) await worksApi.update(fd);
      else {
        fd.append('action', 'create-project');
        await worksApi.create(fd);
      }
      setView('list');
      resetProjectForm();
      loadProjects();
      window.alert(editId ? 'Project updated.' : 'Project created.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save project.');
    }
  };

  const onDeleteProject = async (id: string | number) => {
    if (!window.confirm('Delete this work project and its template media blocks?')) return;
    try {
      await worksApi.deleteProject(id);
      loadProjects();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not delete project.');
    }
  };

  const onAddBlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeProjectId) {
      window.alert('Select a project first.');
      return;
    }
    if (!blockFile) {
      window.alert('Upload a media file.');
      return;
    }
    const fd = new FormData();
    fd.append('project_id', activeProjectId);
    fd.append('media_type', blockForm.media_type);
    fd.append('layout_type', blockForm.layout_type);
    fd.append('caption', blockForm.caption);
    fd.append('sort_order', blockForm.sort_order);
    fd.append('media', blockFile);
    try {
      await worksApi.addBlock(fd);
      setBlockFile(null);
      setBlockForm({ media_type: 'image', layout_type: 'long', caption: '', sort_order: '0' });
      await openTemplate(activeProjectId);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not add media block.');
    }
  };

  const onSaveBlockEdit = async (e: FormEvent) => {
    e.preventDefault();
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
      await openTemplate(activeProjectId);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not update block.');
    }
  };

  const onSaveCaseStudy = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await caseStudyApi.save(caseStudy);
      window.alert('Case study saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save case study.');
    }
  };

  const onCaseSlugChange = async (slug: string) => {
    setCaseStudy((c) => ({ ...c, slug }));
    try {
      const data = await caseStudyApi.get(slug);
      setCaseStudy({ ...EMPTY_CASE, ...data, slug });
    } catch {
      setCaseStudy({ ...EMPTY_CASE, slug });
    }
  };

  const reorder = async (idx: number, dir: -1 | 1) => {
    const swap = idx + dir;
    if (swap < 0 || swap >= projects.length) return;
    const a = projects[idx];
    const b = projects[swap];
    let ordA = Number(a.sort_order) || idx;
    let ordB = Number(b.sort_order) || swap;
    if (ordA === ordB) {
      ordA = idx;
      ordB = swap;
    }
    try {
      await worksApi.reorderProjects(a, b, ordA, ordB);
      loadProjects();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not reorder.');
    }
  };

  if (view === 'project') {
    return (
      <>
        <AdminPageHeader title={editId ? 'Edit work project' : 'Create work project'} />
        <form onSubmit={(e) => void onSaveProject(e)}>
          <AdminField label="Main media type">
            <select
              value={projectForm.main_media_type}
              onChange={(e) => setProjectForm((f) => ({ ...f, main_media_type: e.target.value }))}
            >
              <option value="image">Image</option>
              <option value="video">Video</option>
            </select>
          </AdminField>
          <AdminField label="Main media file">
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
            />
          </AdminField>
          <AdminField label="Title">
            <input
              value={projectForm.title}
              onChange={(e) => setProjectForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </AdminField>
          <AdminField label="Slug">
            <input
              value={projectForm.slug}
              onChange={(e) => setProjectForm((f) => ({ ...f, slug: e.target.value }))}
              required
            />
          </AdminField>
          <AdminField label="Industry">
            <input
              value={projectForm.industry}
              onChange={(e) => setProjectForm((f) => ({ ...f, industry: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Categories" hint="comma separated">
            <input
              value={projectForm.categories}
              onChange={(e) => setProjectForm((f) => ({ ...f, categories: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Sort order">
            <input
              type="number"
              value={projectForm.sort_order}
              onChange={(e) => setProjectForm((f) => ({ ...f, sort_order: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Published">
            <select
              value={projectForm.is_published}
              onChange={(e) => setProjectForm((f) => ({ ...f, is_published: e.target.value }))}
            >
              <option value="1">Yes</option>
              <option value="0">No</option>
            </select>
          </AdminField>
          <AdminField label="Short description">
            <textarea
              rows={3}
              value={projectForm.summary}
              onChange={(e) => setProjectForm((f) => ({ ...f, summary: e.target.value }))}
            />
          </AdminField>
          <AdminActions>
            <AdminButton type="submit">Save</AdminButton>
            <AdminButton
              variant="secondary"
              onClick={() => {
                setView('list');
                resetProjectForm();
              }}
            >
              Cancel
            </AdminButton>
          </AdminActions>
        </form>
      </>
    );
  }

  if (view === 'template') {
    const activeProject = projects.find((p) => String(p.id) === String(activeProjectId));
    return (
      <>
        <AdminPageHeader
          title="Template editor"
          hint={activeProject ? `Project: ${activeProject.title}` : undefined}
        />
        <AdminActions>
          <AdminButton
            variant="secondary"
            onClick={() => {
              setView('list');
              setActiveProjectId('');
            }}
          >
            Back to list
          </AdminButton>
          <select
            value={activeProjectId}
            onChange={(e) => void openTemplate(e.target.value)}
            className="k-admin__search"
          >
            <option value="">Select project…</option>
            {projects.map((p) => (
              <option key={String(p.id)} value={String(p.id)}>
                {p.title}
              </option>
            ))}
          </select>
        </AdminActions>

        <AdminCard title="Template media blocks">
          <form onSubmit={(e) => void onAddBlock(e)}>
            <AdminField label="Media type">
              <select
                value={blockForm.media_type}
                onChange={(e) => setBlockForm((f) => ({ ...f, media_type: e.target.value }))}
              >
                <option value="image">Image</option>
                <option value="video">Video</option>
              </select>
            </AdminField>
            <AdminField label="Layout type">
              <select
                value={blockForm.layout_type}
                onChange={(e) => setBlockForm((f) => ({ ...f, layout_type: e.target.value }))}
              >
                <option value="long">Long</option>
                <option value="short">Short</option>
              </select>
            </AdminField>
            <AdminField label="Upload file">
              <input
                type="file"
                accept="image/*,video/*"
                onChange={(e) => setBlockFile(e.target.files?.[0] || null)}
                required
              />
            </AdminField>
            <AdminField label="Caption">
              <input
                value={blockForm.caption}
                onChange={(e) => setBlockForm((f) => ({ ...f, caption: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Sort order">
              <input
                type="number"
                value={blockForm.sort_order}
                onChange={(e) => setBlockForm((f) => ({ ...f, sort_order: e.target.value }))}
              />
            </AdminField>
            <AdminActions>
              <AdminButton type="submit">Add media block</AdminButton>
            </AdminActions>
          </form>

          <div className="k-admin__table-wrap">
            <table className="k-admin__table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Layout</th>
                  <th>Caption</th>
                  <th>Order</th>
                  <th className="k-admin__table-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {blocks.map((b) => (
                  <tr key={String(b.id)}>
                    <td>{b.media_type}</td>
                    <td>{b.layout_type}</td>
                    <td>{b.caption}</td>
                    <td>{b.sort_order}</td>
                    <td className="k-admin__table-actions">
                      <AdminButton size="sm" variant="secondary" onClick={() => setEditBlock({ ...b })}>
                        Edit
                      </AdminButton>{' '}
                      <AdminButton
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          if (!window.confirm('Delete this media block?')) return;
                          void worksApi.deleteBlock(b.id).then(() => openTemplate(activeProjectId));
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
        </AdminCard>

        {editBlock ? (
          <AdminCard title="Edit media block" highlight>
            <form onSubmit={(e) => void onSaveBlockEdit(e)}>
              <AdminField label="Media type">
                <select
                  value={editBlock.media_type || 'image'}
                  onChange={(e) =>
                    setEditBlock((b) => (b ? { ...b, media_type: e.target.value } : b))
                  }
                >
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                </select>
              </AdminField>
              <AdminField label="Layout type">
                <select
                  value={editBlock.layout_type || 'short'}
                  onChange={(e) =>
                    setEditBlock((b) => (b ? { ...b, layout_type: e.target.value } : b))
                  }
                >
                  <option value="short">Short</option>
                  <option value="long">Long</option>
                </select>
              </AdminField>
              <AdminField label="Caption">
                <input
                  value={editBlock.caption || ''}
                  onChange={(e) =>
                    setEditBlock((b) => (b ? { ...b, caption: e.target.value } : b))
                  }
                />
              </AdminField>
              <AdminField label="Sort order">
                <input
                  type="number"
                  value={editBlock.sort_order ?? 0}
                  onChange={(e) =>
                    setEditBlock((b) =>
                      b ? { ...b, sort_order: Number.parseInt(e.target.value, 10) || 0 } : b,
                    )
                  }
                />
              </AdminField>
              <AdminActions>
                <AdminButton type="submit">Save changes</AdminButton>
                <AdminButton variant="secondary" onClick={() => setEditBlock(null)}>
                  Cancel
                </AdminButton>
              </AdminActions>
            </form>
          </AdminCard>
        ) : null}

        <AdminCard title="Case study (public page)">
          <form onSubmit={(e) => void onSaveCaseStudy(e)}>
            <AdminField label="Case study slug">
              <select
                value={caseStudy.slug}
                onChange={(e) => void onCaseSlugChange(e.target.value)}
                required
              >
                <option value="">Select slug…</option>
                {caseSlugs.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.title || s.slug}
                  </option>
                ))}
              </select>
            </AdminField>
            {(
              [
                ['title', 'Project title'],
                ['industry', 'Industry'],
                ['hero_intro', 'Intro paragraph'],
                ['promo_badge', 'Services (comma-separated)'],
                ['promo_kicker', 'Optional kicker'],
                ['promo_headline', 'Promo headline'],
                ['tagline', 'Short tagline'],
                ['hero_initials', 'Hero initials (2 chars, optional)'],
                ['launch_project_url', 'Launch project URL'],
                ['launch_project_label', 'Launch button text'],
                ['book_call_url', "Let's talk URL"],
                ['promo_video_poster_url', 'Main image URL'],
                ['post_video_heading', 'Optional section heading'],
              ] as const
            ).map(([key, label]) => (
              <AdminField key={key} label={label}>
                {key === 'hero_intro' || key === 'post_video_description' ? (
                  <textarea
                    rows={key === 'hero_intro' ? 6 : 4}
                    value={String(caseStudy[key as keyof CaseStudyAdmin] ?? '')}
                    onChange={(e) =>
                      setCaseStudy((c) => ({ ...c, [key]: e.target.value }))
                    }
                  />
                ) : (
                  <input
                    value={String(caseStudy[key as keyof CaseStudyAdmin] ?? '')}
                    onChange={(e) =>
                      setCaseStudy((c) => ({ ...c, [key]: e.target.value }))
                    }
                  />
                )}
              </AdminField>
            ))}
            <AdminField label="Year">
              <input
                type="number"
                value={caseStudy.year ?? ''}
                onChange={(e) =>
                  setCaseStudy((c) => ({ ...c, year: Number.parseInt(e.target.value, 10) || 0 }))
                }
              />
            </AdminField>
            <AdminField label="Page background">
              <input
                type="color"
                value={caseStudy.hero_color || '#0a0a0a'}
                onChange={(e) => setCaseStudy((c) => ({ ...c, hero_color: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Optional section body">
              <textarea
                rows={4}
                value={caseStudy.post_video_description || ''}
                onChange={(e) =>
                  setCaseStudy((c) => ({ ...c, post_video_description: e.target.value }))
                }
              />
            </AdminField>

            <AdminCard title="Promo video">
              {(
                [
                  ['promo_video_url', 'Video URL'],
                  ['promo_overlay_label', 'Video overlay label'],
                  ['case_study_video_title', 'Video section title'],
                ] as const
              ).map(([key, label]) => (
                <AdminField key={key} label={label}>
                  <input
                    value={String(caseStudy[key] ?? '')}
                    onChange={(e) => setCaseStudy((c) => ({ ...c, [key]: e.target.value }))}
                  />
                </AdminField>
              ))}
              <AdminField label="Video title color">
                <input
                  type="color"
                  value={caseStudy.case_study_video_title_color || '#ffffff'}
                  onChange={(e) =>
                    setCaseStudy((c) => ({ ...c, case_study_video_title_color: e.target.value }))
                  }
                />
              </AdminField>
            </AdminCard>

            <AdminCard title="Client & location">
              {(
                [
                  ['client_name', 'Client name'],
                  ['client_country_code', 'Country code (e.g. US)'],
                  ['location_label', 'Location label'],
                  ['timezone', 'Timezone'],
                ] as const
              ).map(([key, label]) => (
                <AdminField key={key} label={label}>
                  <input
                    value={String(caseStudy[key] ?? '')}
                    onChange={(e) => setCaseStudy((c) => ({ ...c, [key]: e.target.value }))}
                  />
                </AdminField>
              ))}
            </AdminCard>

            <AdminField label="Case study published">
              <select
                value={Number(caseStudy.is_published) ? '1' : '0'}
                onChange={(e) =>
                  setCaseStudy((c) => ({ ...c, is_published: e.target.value === '1' ? 1 : 0 }))
                }
              >
                <option value="1">Yes — visible at /case-study/:slug</option>
                <option value="0">No — hidden from public</option>
              </select>
            </AdminField>

            <AdminActions>
              <AdminButton type="submit">Save case study</AdminButton>
            </AdminActions>
          </form>
        </AdminCard>
      </>
    );
  }

  return (
    <>
      <AdminPageHeader
        title="Works portfolio"
        hint="Manage works cards and case-study template media for /works and /case-study/:slug."
      />
      <AdminActions>
        <input
          className="k-admin__search"
          placeholder="Search projects…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <AdminButton
          onClick={() => {
            resetProjectForm();
            setView('project');
          }}
        >
          Create new work project
        </AdminButton>
      </AdminActions>
      {loading ? (
        <p className="k-admin__loading">Loading…</p>
      ) : (
        filtered.map((p, idx) => (
          <div key={String(p.id)} className="k-admin__list-item">
            <div>
              <strong>{p.title}</strong>
              <span className="k-admin__hint">{p.slug}</span>
            </div>
            <div className="k-admin__table-actions">
              <AdminButton size="sm" variant="secondary" disabled={idx === 0} onClick={() => void reorder(idx, -1)}>
                ▲
              </AdminButton>{' '}
              <AdminButton
                size="sm"
                variant="secondary"
                disabled={idx === filtered.length - 1}
                onClick={() => void reorder(idx, 1)}
              >
                ▼
              </AdminButton>{' '}
              <AdminButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditId(String(p.id));
                  setProjectForm({
                    title: p.title || '',
                    slug: p.slug || '',
                    industry: p.industry || '',
                    categories: p.categories || '',
                    summary: p.summary || '',
                    main_media_type: p.main_media_type || 'image',
                    sort_order: String(p.sort_order ?? 0),
                    is_published: Number(p.is_published) ? '1' : '0',
                  });
                  setView('project');
                }}
              >
                Edit
              </AdminButton>{' '}
              <AdminButton size="sm" variant="secondary" onClick={() => void openTemplate(String(p.id))}>
                Template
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
