import { FormEvent, useEffect, useState } from 'react';
import { teamPageApi } from '../api';
import type { TeamMember } from '../types';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
} from '../components/ui';

export function TeamPageAdmin() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [editMember, setEditMember] = useState<TeamMember | null>(null);
  const [editImage, setEditImage] = useState<File | null>(null);
  const [addForm, setAddForm] = useState({
    member_name: '',
    member_role: '',
    alt_text: '',
    sort_order: '0',
    image: null as File | null,
  });

  const load = () => {
    setLoading(true);
    teamPageApi
      .get()
      .then((d) => setMembers(d.members || []))
      .catch(() => setMembers([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const addMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!addForm.image) {
      window.alert('Photo is required.');
      return;
    }
    const fd = new FormData();
    fd.append('member_name', addForm.member_name);
    fd.append('member_role', addForm.member_role);
    fd.append('alt_text', addForm.alt_text);
    fd.append('sort_order', addForm.sort_order);
    fd.append('image', addForm.image);
    try {
      await teamPageApi.addMember(fd);
      setAddForm({
        member_name: '',
        member_role: '',
        alt_text: '',
        sort_order: '0',
        image: null,
      });
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not upload member.');
    }
  };

  const saveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editMember) return;
    const fd = new FormData();
    fd.append('id', String(editMember.id));
    fd.append('member_name', editMember.member_name || '');
    fd.append('member_role', editMember.member_role || '');
    fd.append('alt_text', editMember.alt_text || '');
    fd.append('sort_order', String(editMember.sort_order ?? 0));
    fd.append('is_active', Number(editMember.is_active) !== 0 ? 'true' : 'false');
    if (editImage) fd.append('image', editImage);
    try {
      await teamPageApi.updateMember(fd);
      setEditMember(null);
      setEditImage(null);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save changes.');
    }
  };

  const toggleMember = async (m: TeamMember) => {
    const fd = new FormData();
    fd.append('id', String(m.id));
    fd.append('member_name', m.member_name || '');
    fd.append('member_role', m.member_role || '');
    fd.append('alt_text', m.alt_text || '');
    fd.append('sort_order', String(m.sort_order ?? 0));
    fd.append('is_active', Number(m.is_active) === 0 ? 'true' : 'false');
    try {
      await teamPageApi.updateMember(fd);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not update member.');
    }
  };

  const deleteMember = async (id: string | number) => {
    if (!window.confirm('Delete this team member?')) return;
    try {
      await teamPageApi.deleteMember(id);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not delete member.');
    }
  };

  const reorder = async (idx: number, dir: -1 | 1) => {
    const swap = idx + dir;
    if (swap < 0 || swap >= members.length) return;
    const a = members[idx];
    const b = members[swap];
    let ordA = Number(a.sort_order) || idx;
    let ordB = Number(b.sort_order) || swap;
    if (ordA === ordB) {
      ordA = idx;
      ordB = swap;
    }
    const put = (m: TeamMember, sort: number) => {
      const fd = new FormData();
      fd.append('id', String(m.id));
      fd.append('member_name', m.member_name || '');
      fd.append('member_role', m.member_role || '');
      fd.append('alt_text', m.alt_text || '');
      fd.append('sort_order', String(sort));
      fd.append('is_active', Number(m.is_active) !== 0 ? 'true' : 'false');
      return teamPageApi.updateMember(fd);
    };
    try {
      await Promise.all([put(a, ordB), put(b, ordA)]);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not reorder.');
    }
  };

  if (loading) return <p className="k-admin__loading">Loading…</p>;

  return (
    <>
      <AdminPageHeader
        title="Team page"
        hint="Members on /team. First person links to /team/founder; others are display only."
      />

      {editMember ? (
        <AdminCard title="Edit member" highlight>
          <form onSubmit={(e) => void saveEdit(e)}>
            <AdminField label="Name">
              <input
                value={editMember.member_name || ''}
                onChange={(e) =>
                  setEditMember((m) => (m ? { ...m, member_name: e.target.value } : m))
                }
                required
              />
            </AdminField>
            <AdminField label="Role / title">
              <input
                value={editMember.member_role || ''}
                onChange={(e) =>
                  setEditMember((m) => (m ? { ...m, member_role: e.target.value } : m))
                }
              />
            </AdminField>
            <AdminField label="Image alt text">
              <input
                value={editMember.alt_text || ''}
                onChange={(e) =>
                  setEditMember((m) => (m ? { ...m, alt_text: e.target.value } : m))
                }
              />
            </AdminField>
            <AdminField label="Replace photo">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => setEditImage(e.target.files?.[0] || null)}
              />
            </AdminField>
            <AdminActions>
              <AdminButton type="submit">Save changes</AdminButton>
              <AdminButton
                variant="secondary"
                onClick={() => {
                  setEditMember(null);
                  setEditImage(null);
                }}
              >
                Cancel
              </AdminButton>
            </AdminActions>
          </form>
        </AdminCard>
      ) : null}

      <AdminCard title="Add team member">
        <form onSubmit={(e) => void addMember(e)}>
          <AdminField label="Name">
            <input
              value={addForm.member_name}
              onChange={(e) => setAddForm((f) => ({ ...f, member_name: e.target.value }))}
              required
            />
          </AdminField>
          <AdminField label="Role / title">
            <input
              value={addForm.member_role}
              onChange={(e) => setAddForm((f) => ({ ...f, member_role: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Image alt text">
            <input
              value={addForm.alt_text}
              onChange={(e) => setAddForm((f) => ({ ...f, alt_text: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Sort order">
            <input
              type="number"
              value={addForm.sort_order}
              onChange={(e) => setAddForm((f) => ({ ...f, sort_order: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Photo">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => setAddForm((f) => ({ ...f, image: e.target.files?.[0] || null }))}
              required
            />
          </AdminField>
          <AdminActions>
            <AdminButton type="submit">Upload member</AdminButton>
          </AdminActions>
        </form>
      </AdminCard>

      <div className="k-admin__table-wrap">
        <table className="k-admin__table">
          <thead>
            <tr>
              <th>Photo</th>
              <th>Name</th>
              <th>Role</th>
              <th>Order</th>
              <th>Status</th>
              <th className="k-admin__table-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m, idx) => (
              <tr key={String(m.id)}>
                <td>
                  {m.image_url ? (
                    <img src={m.image_url} alt="" className="k-admin__thumb" />
                  ) : null}
                </td>
                <td>{m.member_name}</td>
                <td>{m.member_role}</td>
                <td>{m.sort_order}</td>
                <td>{Number(m.is_active) === 0 ? 'Hidden' : 'Active'}</td>
                <td className="k-admin__table-actions">
                  <AdminButton size="sm" variant="secondary" disabled={idx === 0} onClick={() => void reorder(idx, -1)}>
                    ▲
                  </AdminButton>{' '}
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={idx === members.length - 1}
                    onClick={() => void reorder(idx, 1)}
                  >
                    ▼
                  </AdminButton>{' '}
                  <AdminButton size="sm" variant="secondary" onClick={() => setEditMember({ ...m })}>
                    Edit
                  </AdminButton>{' '}
                  <AdminButton size="sm" variant="secondary" onClick={() => void toggleMember(m)}>
                    {Number(m.is_active) === 0 ? 'Show' : 'Hide'}
                  </AdminButton>{' '}
                  <AdminButton size="sm" variant="danger" onClick={() => void deleteMember(m.id)}>
                    Delete
                  </AdminButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
