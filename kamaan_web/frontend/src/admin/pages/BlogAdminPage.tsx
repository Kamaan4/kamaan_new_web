import { FormEvent, useEffect, useMemo, useState } from 'react';
import { normalizeBlogCategorySlug } from '@/lib/blogCategories';
import { blogSlugFromInput } from '@/lib/slugify';
import { blogApi } from '../api';
import { BLOG_CATEGORIES, type BlogArticle } from '../types';
import { BlogRichTextEditor } from '../components/BlogRichTextEditor';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
} from '../components/ui';

type View = 'list' | 'form';

function categoriesToString(cats: Record<string, boolean>): string {
  return BLOG_CATEGORIES.filter((c) => cats[c.key])
    .map((c) => c.key)
    .join(',');
}

function parseCategories(raw?: string): Record<string, boolean> {
  const set = new Set(
    String(raw || '')
      .split(',')
      .map((s) => normalizeBlogCategorySlug(s))
      .filter(Boolean),
  );
  return Object.fromEntries(BLOG_CATEGORIES.map((c) => [c.key, set.has(c.key)])) as Record<
    string,
    boolean
  >;
}

export function BlogAdminPage() {
  const [items, setItems] = useState<BlogArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>('list');
  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    title: '',
    meta_title: '',
    meta_keywords: '',
    meta_excerpt: '',
    author: '',
    published_at: '',
    slug: '',
    content_html: '',
    is_featured: false,
    is_published: '1',
    sort_order: '0',
    categories: Object.fromEntries(BLOG_CATEGORIES.map((c) => [c.key, false])) as Record<
      string,
      boolean
    >,
  });

  const load = () => {
    setLoading(true);
    blogApi
      .list()
      .then((rows) => setItems(Array.isArray(rows) ? rows : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) =>
      `${it.title || ''} ${it.slug || ''} ${it.categories || ''}`.toLowerCase().includes(q),
    );
  }, [items, search]);

  const resetForm = () => {
    setEditId('');
    setSlugTouched(false);
    setPreviewUrl('');
    setImageFile(null);
    setForm({
      title: '',
      meta_title: '',
      meta_keywords: '',
      meta_excerpt: '',
      author: '',
      published_at: '',
      slug: '',
      content_html: '',
      is_featured: false,
      is_published: '1',
      sort_order: '0',
      categories: parseCategories(''),
    });
  };

  const openNew = () => {
    resetForm();
    setView('form');
  };

  const openEdit = (item: BlogArticle) => {
    setEditId(String(item.id));
    setSlugTouched(true);
    setPreviewUrl(item.image_url || '');
    setImageFile(null);
    setForm({
      title: item.title || '',
      meta_title: item.meta_title || '',
      meta_keywords: item.meta_keywords || '',
      meta_excerpt: item.meta_excerpt || '',
      author: item.author || '',
      published_at: item.published_at ? String(item.published_at).slice(0, 10) : '',
      slug: item.slug || '',
      content_html: item.content_html || '',
      is_featured: Number(item.is_featured) === 1,
      is_published: Number(item.is_published) === 0 ? '0' : '1',
      sort_order: String(item.sort_order ?? 0),
      categories: parseCategories(item.categories),
    });
    setView('form');
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    if (editId) fd.append('id', editId);
    fd.append('title', form.title);
    fd.append('meta_title', form.meta_title);
    fd.append('meta_keywords', form.meta_keywords);
    fd.append('meta_excerpt', form.meta_excerpt);
    fd.append('author', form.author);
    fd.append('published_at', form.published_at);
    fd.append('slug', form.slug);
    fd.append('content_html', form.content_html);
    fd.append('is_featured', form.is_featured ? '1' : '0');
    fd.append('is_published', form.is_published);
    fd.append('sort_order', form.sort_order);
    fd.append('categories', categoriesToString(form.categories));
    if (imageFile) fd.append('blog_image', imageFile);
    try {
      if (editId) await blogApi.update(fd);
      else await blogApi.create(fd);
      setView('list');
      resetForm();
      load();
      window.alert('Saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save post.');
    }
  };

  const onDelete = async (id: string | number) => {
    if (!window.confirm('Delete this blog post permanently?')) return;
    try {
      await blogApi.delete(id);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not delete.');
    }
  };

  if (view === 'form') {
    return (
      <>
        <AdminPageHeader title={editId ? 'Edit blog post' : 'New blog post'} />
        <form onSubmit={(e) => void onSave(e)}>
          <AdminField label="Featured image">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setImageFile(f || null);
                if (f) setPreviewUrl(URL.createObjectURL(f));
              }}
            />
            {previewUrl ? <img src={previewUrl} alt="" className="k-admin__preview-img" /> : null}
          </AdminField>
          <AdminField label="Title">
            <input
              value={form.title}
              onChange={(e) => {
                const title = e.target.value;
                setForm((f) => ({
                  ...f,
                  title,
                  slug: !slugTouched && !editId ? blogSlugFromInput(title) : f.slug,
                }));
              }}
              required
            />
          </AdminField>
          <AdminField label="Meta title" hint="max 60 chars">
            <input
              value={form.meta_title}
              maxLength={60}
              onChange={(e) => setForm((f) => ({ ...f, meta_title: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Meta keywords" hint="max 160 chars">
            <input
              value={form.meta_keywords}
              maxLength={160}
              onChange={(e) => setForm((f) => ({ ...f, meta_keywords: e.target.value }))}
            />
          </AdminField>
          <div className="k-admin__inline-checks">
            {BLOG_CATEGORIES.map((cat) => (
              <label key={cat.key}>
                <input
                  type="checkbox"
                  checked={!!form.categories[cat.key]}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      categories: { ...f.categories, [cat.key]: e.target.checked },
                    }))
                  }
                />
                {cat.label}
              </label>
            ))}
          </div>
          <AdminField label="Author">
            <input
              value={form.author}
              onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Published date">
            <input
              type="date"
              value={form.published_at}
              onChange={(e) => setForm((f) => ({ ...f, published_at: e.target.value }))}
            />
          </AdminField>
          <AdminField
            label="Slug"
            hint={
              form.slug
                ? `Public URL: /blog/${form.slug}`
                : 'Auto-generated from title — use lowercase words separated by hyphens.'
            }
          >
            <input
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setForm((f) => ({ ...f, slug: blogSlugFromInput(e.target.value) }));
              }}
              required
            />
          </AdminField>
          <AdminField label="Meta excerpt" hint="max 160 chars">
            <textarea
              rows={3}
              maxLength={160}
              value={form.meta_excerpt}
              onChange={(e) => setForm((f) => ({ ...f, meta_excerpt: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Content" hint="Rich text — paste from Word without losing formatting.">
            <BlogRichTextEditor
              key={editId || 'new'}
              value={form.content_html}
              onChange={(content_html) => setForm((f) => ({ ...f, content_html }))}
            />
          </AdminField>
          <label className="k-admin__inline-checks">
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))}
            />
            Featured on blog home
          </label>
          <AdminField label="Published">
            <select
              value={form.is_published}
              onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.value }))}
            >
              <option value="1">Yes</option>
              <option value="0">No</option>
            </select>
          </AdminField>
          <AdminField label="Sort order">
            <input
              type="number"
              value={form.sort_order}
              onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
            />
          </AdminField>
          <AdminActions>
            <AdminButton type="submit">Save post</AdminButton>
            <AdminButton
              variant="secondary"
              type="button"
              onClick={() => {
                setView('list');
                resetForm();
                load();
              }}
            >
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
        title="Blog posts"
        hint="Public blog at /blog. Use the editor toolbar for links, colors, and Word paste."
      />
      <AdminActions>
        <input
          className="k-admin__search"
          placeholder="Search posts…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <AdminButton onClick={openNew}>New blog post</AdminButton>
      </AdminActions>
      {loading ? (
        <p className="k-admin__loading">Loading…</p>
      ) : filtered.length === 0 ? (
        <p className="k-admin__hint">No posts yet.</p>
      ) : (
        filtered.map((it) => (
          <div key={String(it.id)} className="k-admin__list-item">
            <div>
              <strong>{it.title}</strong>
              <span className="k-admin__hint">
                {it.slug}
                {Number(it.is_featured) ? ' · featured' : ''}
                {Number(it.is_published) ? '' : ' · draft'}
              </span>
            </div>
            <div className="k-admin__table-actions">
              <AdminButton size="sm" variant="secondary" onClick={() => openEdit(it)}>
                Edit
              </AdminButton>{' '}
              <AdminButton size="sm" variant="danger" onClick={() => void onDelete(it.id)}>
                Delete
              </AdminButton>
            </div>
          </div>
        ))
      )}
    </>
  );
}
