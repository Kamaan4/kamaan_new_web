import { FormEvent, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { trustedFoundersApi } from '../api';
import type { TrustedFoundersData } from '../types';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
} from '../components/ui';

const SLOT_COUNT = 5;

type SlotState = { url: string; label: string; file: File | null };

export function TrustedFoundersPage() {
  const queryClient = useQueryClient();
  const [data, setData] = useState<TrustedFoundersData>({});
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({ main_title: '', stat_line: '' });
  const [slots, setSlots] = useState<SlotState[]>(
    Array.from({ length: SLOT_COUNT }, () => ({ url: '', label: '', file: null })),
  );

  const load = () => {
    setLoading(true);
    trustedFoundersApi
      .get()
      .then((d) => {
        setData(d);
        setSettings({
          main_title: d.settings?.main_title || d.main_title || '',
          stat_line: d.settings?.stat_line || d.stat_line || '',
        });
        const videos = d.videos || [];
        setSlots(
          Array.from({ length: SLOT_COUNT }, (_, i) => {
            const slot = videos.find((v) => Number(v.slot) === i + 1);
            return {
              url: slot?.video_url || '',
              label: slot?.label || '',
              file: null,
            };
          }),
        );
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
    fd.append('main_title', settings.main_title);
    fd.append('stat_line', settings.stat_line);
    try {
      await trustedFoundersApi.saveSettings(fd);
      void queryClient.invalidateQueries({ queryKey: ['trusted-founders'] });
      load();
      window.alert('Title and stat saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save.');
    }
  };

  const saveVideos = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('action', 'save_videos');
    slots.forEach((slot, i) => {
      const n = i + 1;
      fd.append(`video_url_${n}`, slot.url);
      fd.append(`label_${n}`, slot.label);
      if (slot.file) fd.append(`video_file_${n}`, slot.file);
    });
    try {
      await trustedFoundersApi.saveVideos(fd);
      void queryClient.invalidateQueries({ queryKey: ['trusted-founders'] });
      load();
      window.alert('Videos saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save videos.');
    }
  };

  if (loading) return <p className="k-admin__loading">Loading…</p>;

  return (
    <>
      <AdminPageHeader
        title="Trust by founders"
        hint="Homepage fan — slot 3 is center when all five are filled. Upload MP4/WEBM/MOV; optional label shows on the card and in the video lightbox. Empty slots are hidden on the site."
      />
      <AdminCard title="Section text">
        <form onSubmit={(e) => void saveSettings(e)}>
          <AdminField label="Main title">
            <input
              value={settings.main_title}
              onChange={(e) => setSettings((s) => ({ ...s, main_title: e.target.value }))}
              required
            />
          </AdminField>
          <AdminField label="Stat line">
            <input
              value={settings.stat_line}
              onChange={(e) => setSettings((s) => ({ ...s, stat_line: e.target.value }))}
              required
            />
          </AdminField>
          <AdminActions>
            <AdminButton type="submit">Save title & stat</AdminButton>
          </AdminActions>
        </form>
      </AdminCard>

      <AdminCard title="Five video slots">
        <form onSubmit={(e) => void saveVideos(e)}>
          <div className="k-admin__table-wrap">
            <table className="k-admin__table">
              <thead>
                <tr>
                  <th>Slot</th>
                  <th>Label (optional)</th>
                  <th>Video URL</th>
                  <th>Replace with file</th>
                </tr>
              </thead>
              <tbody>
                {slots.map((slot, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>
                      <input
                        value={slot.label}
                        placeholder="e.g. Jane Doe, CEO"
                        onChange={(e) =>
                          setSlots((prev) => {
                            const next = [...prev];
                            next[i] = { ...next[i], label: e.target.value };
                            return next;
                          })
                        }
                      />
                    </td>
                    <td>
                      <input
                        value={slot.url}
                        placeholder="Leave empty to hide this slot"
                        onChange={(e) =>
                          setSlots((prev) => {
                            const next = [...prev];
                            next[i] = { ...next[i], url: e.target.value };
                            return next;
                          })
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setSlots((prev) => {
                            const next = [...prev];
                            next[i] = { ...next[i], file: f };
                            return next;
                          });
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminActions>
            <AdminButton type="submit">Save all videos</AdminButton>
          </AdminActions>
        </form>
      </AdminCard>
      {data.settings?.main_title || data.main_title ? (
        <p className="k-admin__hint">Current title: {data.settings?.main_title || data.main_title}</p>
      ) : null}
    </>
  );
}
