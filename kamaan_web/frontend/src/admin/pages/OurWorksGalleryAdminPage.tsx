import { FormEvent, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ourWorksGalleryApi } from '../api';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
} from '../components/ui';

const SLOT_COUNT = 5;
const CLIENT_MAX = 64;
const BODY_MAX = 200;
const HASHTAG_MAX = 40;

type SlotState = {
  video_url: string;
  client_name: string;
  caption_body: string;
  hashtag_1: string;
  hashtag_2: string;
  file: File | null;
};

const emptySlot = (): SlotState => ({
  video_url: '',
  client_name: '',
  caption_body: '',
  hashtag_1: '',
  hashtag_2: '',
  file: null,
});

export function OurWorksGalleryAdminPage() {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);
  const [slots, setSlots] = useState<SlotState[]>(
    Array.from({ length: SLOT_COUNT }, () => emptySlot()),
  );

  const load = () => {
    setLoading(true);
    ourWorksGalleryApi
      .get()
      .then((data) => {
        const rows = Array.isArray(data.slots) ? data.slots : [];
        setSlots(
          Array.from({ length: SLOT_COUNT }, (_, i) => {
            const slot = rows.find((r) => Number(r.slot) === i + 1);
            const body = String(slot?.caption_body ?? slot?.caption_text ?? '').trim();
            return {
              video_url: slot?.video_url || '',
              client_name: String(slot?.client_name ?? '').slice(0, CLIENT_MAX),
              caption_body: body.slice(0, BODY_MAX),
              hashtag_1: String(slot?.hashtag_1 ?? '').slice(0, HASHTAG_MAX),
              hashtag_2: String(slot?.hashtag_2 ?? '').slice(0, HASHTAG_MAX),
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

  const patchSlot = (index: number, patch: Partial<SlotState>) => {
    setSlots((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      return next;
    });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    slots.forEach((slot, i) => {
      const n = i + 1;
      fd.append(`video_url_${n}`, slot.video_url);
      fd.append(`client_name_${n}`, slot.client_name.slice(0, CLIENT_MAX));
      fd.append(`caption_body_${n}`, slot.caption_body.slice(0, BODY_MAX));
      fd.append(`hashtag_1_${n}`, slot.hashtag_1.slice(0, HASHTAG_MAX));
      fd.append(`hashtag_2_${n}`, slot.hashtag_2.slice(0, HASHTAG_MAX));
      if (slot.file) fd.append(`video_file_${n}`, slot.file);
    });
    try {
      await ourWorksGalleryApi.save(fd);
      void queryClient.invalidateQueries({ queryKey: ['our-works-gallery'] });
      load();
      window.alert('Our works gallery saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save.');
    }
  };

  if (loading) return <p className="k-admin__loading">Loading…</p>;

  return (
    <>
      <AdminPageHeader
        title="Our works gallery"
        hint="Five portrait reel stops. Client = bold name above the copy. Body = 2–3 lines max (200 chars). Up to two plain-text hashtags per slot (# added on the site if omitted)."
      />
      <form onSubmit={(e) => void save(e)}>
        {slots.map((slot, i) => (
          <AdminCard key={i} title={`Slot ${i + 1}`}>
            <AdminField label="Client name" hint={`Bold line — max ${CLIENT_MAX} characters`}>
              <input
                value={slot.client_name}
                maxLength={CLIENT_MAX}
                placeholder="e.g. HappyKelli"
                onChange={(e) => patchSlot(i, { client_name: e.target.value })}
              />
            </AdminField>
            <AdminField label="Caption body" hint={`${slot.caption_body.length}/${BODY_MAX} characters`}>
              <textarea
                rows={3}
                value={slot.caption_body}
                maxLength={BODY_MAX}
                placeholder="TO CREATE CONTENT FOR OUTSHINE SNACKS"
                onChange={(e) => patchSlot(i, { caption_body: e.target.value })}
              />
            </AdminField>
            <div className="k-admin__row">
              <AdminField label="Hashtag 1" hint="Optional">
                <input
                  value={slot.hashtag_1}
                  maxLength={HASHTAG_MAX}
                  placeholder="foodandbev"
                  onChange={(e) => patchSlot(i, { hashtag_1: e.target.value })}
                />
              </AdminField>
              <AdminField label="Hashtag 2" hint="Optional">
                <input
                  value={slot.hashtag_2}
                  maxLength={HASHTAG_MAX}
                  placeholder=""
                  onChange={(e) => patchSlot(i, { hashtag_2: e.target.value })}
                />
              </AdminField>
            </div>
            <AdminField label="Video URL" hint="Optional if uploading a file">
              <input
                value={slot.video_url}
                placeholder="/media/..."
                onChange={(e) => patchSlot(i, { video_url: e.target.value })}
              />
            </AdminField>
            <AdminField label="Replace video file" hint="Portrait MP4 / WEBM / MOV (9:16)">
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => patchSlot(i, { file: e.target.files?.[0] ?? null })}
              />
            </AdminField>
          </AdminCard>
        ))}
        <AdminActions>
          <AdminButton type="submit">Save gallery</AdminButton>
        </AdminActions>
      </form>
    </>
  );
}
