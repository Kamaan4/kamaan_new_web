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

type SlotState = {
  url: string;
  label: string;
  file: File | null;
  poster: string;
  posterFile: File | null;
  posterPreview: string;
  capturing: boolean;
};

/**
 * Grab the first frame of a video as a JPEG, so the homepage can show a cover image
 * and only load the heavy video when a visitor clicks. `source` is a local File
 * (fresh upload) or a remote URL (existing slot video).
 */
function captureFirstFrame(source: File | string): Promise<File> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    let objUrl: string | null = null;
    if (typeof source === 'string') {
      video.crossOrigin = 'anonymous';
      video.src = source;
    } else {
      objUrl = URL.createObjectURL(source);
      video.src = objUrl;
    }
    const cleanup = () => {
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
    const fail = (msg: string) => {
      cleanup();
      reject(new Error(msg));
    };
    video.onloadeddata = () => {
      const target = Math.min(0.1, (video.duration || 1) * 0.1);
      const grab = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx || !canvas.width || !canvas.height) return fail('Could not read a frame.');
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              cleanup();
              if (!blob) return reject(new Error('Could not create cover image.'));
              resolve(new File([blob], 'cover.jpg', { type: 'image/jpeg' }));
            },
            'image/jpeg',
            0.82,
          );
        } catch {
          fail('Cover capture blocked (cross-origin video).');
        }
      };
      video.onseeked = grab;
      try {
        video.currentTime = target;
      } catch {
        grab();
      }
    };
    video.onerror = () => fail('Could not load the video to capture a cover.');
  });
}

export function TrustedFoundersPage() {
  const queryClient = useQueryClient();
  const [data, setData] = useState<TrustedFoundersData>({});
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({ main_title: '', stat_line: '' });
  const [slots, setSlots] = useState<SlotState[]>(
    Array.from({ length: SLOT_COUNT }, () => ({
      url: '',
      label: '',
      file: null,
      poster: '',
      posterFile: null,
      posterPreview: '',
      capturing: false,
    })),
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
              poster: slot?.poster_url || '',
              posterFile: null,
              posterPreview: '',
              capturing: false,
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
      fd.append(`poster_url_${n}`, slot.poster);
      if (slot.posterFile) fd.append(`poster_file_${n}`, slot.posterFile);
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

  const setSlot = (i: number, patch: Partial<SlotState>) =>
    setSlots((prev) => {
      const next = [...prev];
      next[i] = { ...next[i], ...patch };
      return next;
    });

  // Pick a video file → store it and auto-capture its first frame as the cover.
  const onVideoFile = async (i: number, file: File | null) => {
    setSlot(i, { file });
    if (!file) return;
    setSlot(i, { capturing: true });
    try {
      const poster = await captureFirstFrame(file);
      setSlot(i, { posterFile: poster, posterPreview: URL.createObjectURL(poster), capturing: false });
    } catch {
      setSlot(i, { capturing: false });
    }
  };

  // Generate a cover from the already-saved video (existing slots).
  const onAutoCover = async (i: number) => {
    const slot = slots[i];
    if (!slot.url) {
      window.alert('Add or upload a video first.');
      return;
    }
    setSlot(i, { capturing: true });
    try {
      const poster = await captureFirstFrame(slot.url);
      setSlot(i, { posterFile: poster, posterPreview: URL.createObjectURL(poster), capturing: false });
    } catch (err) {
      setSlot(i, { capturing: false });
      window.alert(
        err instanceof Error
          ? `${err.message} Try re-uploading the video file to capture a cover.`
          : 'Could not capture a cover.',
      );
    }
  };

  if (loading) return <p className="k-admin__loading">Loading…</p>;

  return (
    <>
      <AdminPageHeader
        title="Trust by founders"
        hint="Homepage fan: slot 3 is center when all five are filled. Upload MP4/WEBM/MOV; optional label shows on the card and in the video lightbox. Empty slots are hidden on the site."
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
                  <th>Cover</th>
                </tr>
              </thead>
              <tbody>
                {slots.map((slot, i) => {
                  const coverSrc = slot.posterPreview || slot.poster;
                  return (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>
                      <input
                        value={slot.label}
                        placeholder="e.g. Jane Doe, CEO"
                        onChange={(e) => setSlot(i, { label: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        value={slot.url}
                        placeholder="Leave empty to hide this slot"
                        onChange={(e) => setSlot(i, { url: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        onChange={(e) => void onVideoFile(i, e.target.files?.[0] || null)}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {coverSrc ? (
                          <img
                            src={coverSrc}
                            alt=""
                            style={{ width: 40, height: 52, objectFit: 'cover', borderRadius: 4, background: '#0002' }}
                          />
                        ) : (
                          <span style={{ fontSize: 11, opacity: 0.6 }}>none</span>
                        )}
                        <AdminButton
                          type="button"
                          variant="secondary"
                          onClick={() => void onAutoCover(i)}
                          disabled={slot.capturing}
                        >
                          {slot.capturing ? '…' : 'Auto cover'}
                        </AdminButton>
                      </div>
                    </td>
                  </tr>
                  );
                })}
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
