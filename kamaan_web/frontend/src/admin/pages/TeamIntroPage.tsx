import { FormEvent, useEffect, useState } from 'react';
import { teamIntroApi } from '../api';
import type { TeamIntroPayload, TeamMember } from '../types';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
} from '../components/ui';

export function TeamIntroPage() {
  const [payload, setPayload] = useState<TeamIntroPayload>({});
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({
    eyebrow: '',
    headline_line_1: '',
    headline_line_2: '',
    cta_label: '',
    cta_href: '',
  });
  const [memberForm, setMemberForm] = useState({
    member_name: '',
    member_role: '',
    profile_url: '',
    alt_text: '',
    sort_order: '0',
    image: null as File | null,
  });
  const [editMember, setEditMember] = useState<TeamMember | null>(null);
  const [editImage, setEditImage] = useState<File | null>(null);

  const load = () => {
    setLoading(true);
    teamIntroApi
      .get()
      .then((d) => {
        setPayload(d);
        const s = d.settings || {};
        setSettings({
          eyebrow: s.eyebrow || '',
          headline_line_1: s.headline_line_1 || '',
          headline_line_2: s.headline_line_2 || '',
          cta_label: s.cta_label || '',
          cta_href: s.cta_href || '',
        });
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const saveSettings = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(settings).forEach(([k, v]) => fd.append(k, v));
    try {
      await teamIntroApi.saveSettings(fd);
      load();
      window.alert('Team intro text saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save settings.');
    }
  };

  const addMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!memberForm.image) {
      window.alert('Photo is required.');
      return;
    }
    const fd = new FormData();
    fd.append('member_name', memberForm.member_name);
    fd.append('member_role', memberForm.member_role);
    fd.append('profile_url', memberForm.profile_url);
    fd.append('alt_text', memberForm.alt_text);
    fd.append('sort_order', memberForm.sort_order);
    fd.append('image', memberForm.image);
    try {
      await teamIntroApi.addMember(fd);
      setMemberForm({
        member_name: '',
        member_role: '',
        profile_url: '',
        alt_text: '',
        sort_order: '0',
        image: null,
      });
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not upload member.');
    }
  };

  const saveEditMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!editMember) return;
    try {
      if (editImage) {
        const fd = new FormData();
        fd.append('id', String(editMember.id));
        fd.append('member_name', editMember.member_name || '');
        fd.append('member_role', editMember.member_role || '');
        fd.append('profile_url', editMember.profile_url || '');
        fd.append('alt_text', editMember.alt_text || '');
        fd.append('sort_order', String(editMember.sort_order ?? 0));
        fd.append('is_active', Number(editMember.is_active) === 0 ? '0' : '1');
        fd.append('image', editImage);
        await teamIntroApi.updateMember(fd);
      } else {
        await teamIntroApi.updateMember({
          id: Number(editMember.id),
          member_name: editMember.member_name || '',
          member_role: editMember.member_role || '',
          profile_url: editMember.profile_url || '',
          alt_text: editMember.alt_text || '',
          sort_order: editMember.sort_order || 0,
          is_active: Number(editMember.is_active) === 0 ? 0 : 1,
        });
      }
      setEditMember(null);
      setEditImage(null);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not update member.');
    }
  };

  const toggleMember = async (m: TeamMember) => {
    try {
      await teamIntroApi.updateMember({
        id: Number(m.id),
        member_name: m.member_name || '',
        member_role: m.member_role || '',
        profile_url: m.profile_url || '',
        alt_text: m.alt_text || '',
        sort_order: m.sort_order || 0,
        is_active: Number(m.is_active) === 0 ? 1 : 0,
      });
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not update member.');
    }
  };

  const deleteMember = async (id: string | number) => {
    if (!window.confirm('Delete this team member photo?')) return;
    try {
      await teamIntroApi.deleteMember(id);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not delete member.');
    }
  };

  const reorder = async (idx: number, dir: -1 | 1) => {
    const members = payload.members || [];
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
    try {
      await Promise.all([
        teamIntroApi.updateMember({
          id: Number(a.id),
          member_name: a.member_name || '',
          member_role: a.member_role || '',
          profile_url: a.profile_url || '',
          alt_text: a.alt_text || '',
          sort_order: ordB,
          is_active: Number(a.is_active) === 0 ? 0 : 1,
        }),
        teamIntroApi.updateMember({
          id: Number(b.id),
          member_name: b.member_name || '',
          member_role: b.member_role || '',
          profile_url: b.profile_url || '',
          alt_text: b.alt_text || '',
          sort_order: ordA,
          is_active: Number(b.is_active) === 0 ? 0 : 1,
        }),
      ]);
      load();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not reorder.');
    }
  };

  if (loading) return <p className="k-admin__loading">Loading…</p>;

  const members = payload.members || [];

  return (
    <>
      <AdminPageHeader
        title="Team intro orbit"
        hint={'Homepage “Small team, big results” section under Trust by Founders.'}
      />
      <AdminCard title="Section text">
        <form onSubmit={(e) => void saveSettings(e)}>
          {(
            [
              ['eyebrow', 'Eyebrow text'],
              ['headline_line_1', 'Headline line 1'],
              ['headline_line_2', 'Headline line 2'],
              ['cta_label', 'CTA label'],
              ['cta_href', 'CTA link'],
            ] as const
          ).map(([key, label]) => (
            <AdminField key={key} label={label}>
              <input
                value={settings[key]}
                onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.value }))}
                required={key !== 'cta_label' && key !== 'cta_href'}
              />
            </AdminField>
          ))}
          <AdminActions>
            <AdminButton type="submit">Save section text</AdminButton>
          </AdminActions>
        </form>
      </AdminCard>

      {editMember ? (
        <AdminCard title="Edit member" highlight>
          <form onSubmit={(e) => void saveEditMember(e)}>
            <AdminField label="Name">
              <input
                value={editMember.member_name || ''}
                onChange={(e) =>
                  setEditMember((m) => (m ? { ...m, member_name: e.target.value } : m))
                }
                required
              />
            </AdminField>
            <AdminField label="Role">
              <input
                value={editMember.member_role || ''}
                onChange={(e) =>
                  setEditMember((m) => (m ? { ...m, member_role: e.target.value } : m))
                }
              />
            </AdminField>
            <AdminField label="Profile URL">
              <input
                value={editMember.profile_url || ''}
                onChange={(e) =>
                  setEditMember((m) => (m ? { ...m, profile_url: e.target.value } : m))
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
              <input type="file" accept="image/*" onChange={(e) => setEditImage(e.target.files?.[0] ?? null)} />
            </AdminField>
            <AdminActions>
              <AdminButton type="submit">Save</AdminButton>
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
          <AdminField label="Member name">
            <input
              value={memberForm.member_name}
              onChange={(e) => setMemberForm((f) => ({ ...f, member_name: e.target.value }))}
              required
            />
          </AdminField>
          <AdminField label="Member role">
            <input
              value={memberForm.member_role}
              onChange={(e) => setMemberForm((f) => ({ ...f, member_role: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Profile URL">
            <input
              value={memberForm.profile_url}
              onChange={(e) => setMemberForm((f) => ({ ...f, profile_url: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Image alt text">
            <input
              value={memberForm.alt_text}
              onChange={(e) => setMemberForm((f) => ({ ...f, alt_text: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Sort order">
            <input
              type="number"
              value={memberForm.sort_order}
              onChange={(e) => setMemberForm((f) => ({ ...f, sort_order: e.target.value }))}
            />
          </AdminField>
          <AdminField label="Photo">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) =>
                setMemberForm((f) => ({ ...f, image: e.target.files?.[0] || null }))
              }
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
