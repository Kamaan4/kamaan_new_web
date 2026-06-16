import { FormEvent, useEffect, useState } from 'react';
import { confessionsApi } from '../api';
import type { ConfessionReview } from '../types';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
} from '../components/ui';

export function ReviewsAdminPage() {
  const [items, setItems] = useState<ConfessionReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ConfessionReview | null>(null);
  const [form, setForm] = useState({ text: '', cite: '', variant: 'cream' as 'cream' | 'red' });

  const load = () => {
    setLoading(true);
    confessionsApi
      .list()
      .then((rows) => setItems(Array.isArray(rows) ? rows : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setEditing({ id: '', text: '', cite: '', variant: 'cream' });
    setForm({ text: '', cite: '', variant: 'cream' });
  };

  const openEdit = (item: ConfessionReview) => {
    setEditing(item);
    setForm({ text: item.text, cite: item.cite, variant: item.variant });
  };

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.text.trim() || !form.cite.trim()) return;
    try {
      const payload = {
        id: editing?.id || '',
        text: form.text.trim(),
        cite: form.cite.trim(),
        variant: form.variant,
      };
      if (editing?.id) await confessionsApi.update(payload as ConfessionReview);
      else await confessionsApi.create(payload);
      setEditing(null);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save confession.');
    }
  };

  const onDelete = async (id: string) => {
    if (!window.confirm('Delete this confession?')) return;
    try {
      await confessionsApi.delete(id);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not delete.');
    }
  };

  return (
    <>
      <AdminPageHeader
        title="Client confessions"
        hint="Quotes on the Services page marquee. Changes go live immediately."
      />
      <AdminActions>
        <AdminButton onClick={openNew}>Add confession</AdminButton>
      </AdminActions>

      {editing ? (
        <AdminCard title={editing.id ? 'Edit confession' : 'New confession'} highlight>
          <form onSubmit={(e) => void onSave(e)}>
            <AdminField label="Quote">
              <textarea
                rows={5}
                value={form.text}
                onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))}
                required
              />
            </AdminField>
            <AdminField label="Attribution">
              <input
                value={form.cite}
                onChange={(e) => setForm((f) => ({ ...f, cite: e.target.value }))}
                placeholder="Alex Kim — VP Marketing, Acme"
                required
              />
            </AdminField>
            <AdminField label="Card style">
              <select
                value={form.variant}
                onChange={(e) =>
                  setForm((f) => ({ ...f, variant: e.target.value as 'cream' | 'red' }))
                }
              >
                <option value="cream">Cream</option>
                <option value="red">Red</option>
              </select>
            </AdminField>
            <AdminActions>
              <AdminButton type="submit">Save</AdminButton>
              <AdminButton variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </AdminButton>
            </AdminActions>
          </form>
        </AdminCard>
      ) : null}

      {loading ? (
        <p className="k-admin__loading">Loading…</p>
      ) : (
        <div className="k-admin__table-wrap">
          <table className="k-admin__table">
            <thead>
              <tr>
                <th>Quote</th>
                <th>Attribution</th>
                <th>Card</th>
                <th className="k-admin__table-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td>{it.text.slice(0, 72)}{it.text.length > 72 ? '…' : ''}</td>
                  <td>{it.cite}</td>
                  <td>{it.variant === 'red' ? 'Red' : 'Cream'}</td>
                  <td className="k-admin__table-actions">
                    <AdminButton size="sm" variant="secondary" onClick={() => openEdit(it)}>
                      Edit
                    </AdminButton>{' '}
                    <AdminButton size="sm" variant="danger" onClick={() => void onDelete(it.id)}>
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
  );
}
