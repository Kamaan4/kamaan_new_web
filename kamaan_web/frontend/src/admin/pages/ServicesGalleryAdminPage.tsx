import { FormEvent, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  SERVICES_GALLERY_CATEGORIES,
  SERVICES_GALLERY_SLOT_COUNT,
  normalizeServicesGalleryTiles,
  type ServicesGalleryCategory,
  type ServicesGalleryTile,
} from '@/data/servicesGalleryDefaults';
import { servicesGalleryApi } from '../api';
import {
  AdminActions,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
} from '../components/ui';

const ALT_MAX = 220;
const GRADIENT_MAX = 512;

const GRADIENT_PRESETS = [
  'linear-gradient(135deg, #be123c 0%, #9f1239 100%)',
  'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
  'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)',
  'linear-gradient(135deg, #4c1d95 0%, #5b21b6 100%)',
  'linear-gradient(135deg, #0f766e 0%, #115e59 100%)',
  'linear-gradient(135deg, #334155 0%, #1e293b 100%)',
  'linear-gradient(135deg, #475569 0%, #334155 100%)',
  'linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%)',
  'linear-gradient(135deg, #78716c 0%, #57534e 100%)',
  'linear-gradient(135deg, #292524 0%, #44403c 100%)',
];

type SlotState = {
  media_type: 'image' | 'gradient';
  image_url: string;
  alt_text: string;
  gradient_css: string;
  tile_size: 'lg' | 'sm';
  file: File | null;
};

const emptySlot = (): SlotState => ({
  media_type: 'image',
  image_url: '',
  alt_text: '',
  gradient_css: GRADIENT_PRESETS[0],
  tile_size: 'sm',
  file: null,
});

const CATEGORY_LABELS: Record<ServicesGalleryCategory, string> = {
  design: 'Design',
  develop: 'Develop',
  market: 'Market',
  manage: 'Manage',
};

function tileToSlot(tile: ServicesGalleryTile | undefined): SlotState {
  if (!tile) return emptySlot();
  return {
    media_type: tile.media_type === 'gradient' ? 'gradient' : 'image',
    image_url: tile.image_url || '',
    alt_text: String(tile.alt_text ?? '').slice(0, ALT_MAX),
    gradient_css: tile.gradient_css || GRADIENT_PRESETS[0],
    tile_size: tile.tile_size === 'lg' ? 'lg' : 'sm',
    file: null,
  };
}

export function ServicesGalleryAdminPage() {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<ServicesGalleryCategory>('design');
  const [slotsByCategory, setSlotsByCategory] = useState<
    Record<ServicesGalleryCategory, SlotState[]>
  >(() =>
    Object.fromEntries(
      SERVICES_GALLERY_CATEGORIES.map((c) => [
        c,
        Array.from({ length: SERVICES_GALLERY_SLOT_COUNT }, () => emptySlot()),
      ]),
    ) as Record<ServicesGalleryCategory, SlotState[]>,
  );

  const load = () => {
    setLoading(true);
    servicesGalleryApi
      .get()
      .then((data) => {
        const tiles = normalizeServicesGalleryTiles(data.tiles);
        const next = {} as Record<ServicesGalleryCategory, SlotState[]>;
        for (const category of SERVICES_GALLERY_CATEGORIES) {
          next[category] = Array.from({ length: SERVICES_GALLERY_SLOT_COUNT }, (_, i) => {
            const slot = i + 1;
            const tile = tiles.find((t) => t.category === category && t.slot === slot);
            return tileToSlot(tile);
          });
        }
        setSlotsByCategory(next);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const slots = slotsByCategory[activeCategory];

  const patchSlot = (index: number, patch: Partial<SlotState>) => {
    setSlotsByCategory((prev) => {
      const categorySlots = [...prev[activeCategory]];
      categorySlots[index] = { ...categorySlots[index], ...patch };
      return { ...prev, [activeCategory]: categorySlots };
    });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    for (const category of SERVICES_GALLERY_CATEGORIES) {
      const prefix = `${category}_`;
      slotsByCategory[category].forEach((slot, i) => {
        const n = i + 1;
        fd.append(`${prefix}media_type_${n}`, slot.media_type);
        fd.append(`${prefix}image_url_${n}`, slot.image_url);
        fd.append(`${prefix}alt_text_${n}`, slot.alt_text.slice(0, ALT_MAX));
        fd.append(`${prefix}gradient_css_${n}`, slot.gradient_css.slice(0, GRADIENT_MAX));
        fd.append(`${prefix}tile_size_${n}`, slot.tile_size);
        if (slot.file) fd.append(`${prefix}image_file_${n}`, slot.file);
      });
    }
    try {
      await servicesGalleryApi.save(fd);
      void queryClient.invalidateQueries({ queryKey: ['services-gallery'] });
      load();
      window.alert('Services gallery saved.');
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Could not save.');
    }
  };

  if (loading) return <p className="k-admin__loading">Loading…</p>;

  return (
    <>
      <AdminPageHeader
        title="Services gallery"
        hint="Four category columns on /services, six tiles each. Uploading an image auto-generates a blur preview for faster loading. Re-upload existing tiles once to add previews to images uploaded before this update."
      />
      <div className="k-admin__tabs" role="tablist" aria-label="Gallery category">
        {SERVICES_GALLERY_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={activeCategory === category}
            className={`k-admin__tab${activeCategory === category ? ' is-active' : ''}`}
            onClick={() => setActiveCategory(category)}
          >
            {CATEGORY_LABELS[category]}
          </button>
        ))}
      </div>
      <form onSubmit={(e) => void save(e)}>
        {slots.map((slot, i) => (
          <AdminCard key={`${activeCategory}-${i}`} title={`${CATEGORY_LABELS[activeCategory]}: slot ${i + 1}`}>
            <div className="k-admin__row">
              <AdminField label="Tile type">
                <select
                  value={slot.media_type}
                  onChange={(e) =>
                    patchSlot(i, {
                      media_type: e.target.value === 'gradient' ? 'gradient' : 'image',
                    })
                  }
                >
                  <option value="image">Image</option>
                  <option value="gradient">Gradient block</option>
                </select>
              </AdminField>
              <AdminField label="Tile size">
                <select
                  value={slot.tile_size}
                  onChange={(e) =>
                    patchSlot(i, { tile_size: e.target.value === 'lg' ? 'lg' : 'sm' })
                  }
                >
                  <option value="lg">Large</option>
                  <option value="sm">Small</option>
                </select>
              </AdminField>
            </div>
            {slot.media_type === 'gradient' ? (
              <>
                <AdminField label="Gradient CSS" hint="Must start with linear-gradient(…)">
                  <input
                    value={slot.gradient_css}
                    maxLength={GRADIENT_MAX}
                    onChange={(e) => patchSlot(i, { gradient_css: e.target.value })}
                  />
                </AdminField>
                <AdminField label="Presets">
                  <div className="k-admin__preset-row">
                    {GRADIENT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="k-admin__gradient-swatch"
                        style={{ background: preset }}
                        title={preset}
                        onClick={() => patchSlot(i, { gradient_css: preset })}
                      />
                    ))}
                  </div>
                </AdminField>
              </>
            ) : (
              <>
                <AdminField label="Image URL" hint="Optional if uploading a file">
                  <input
                    value={slot.image_url}
                    placeholder="/media/... or https://..."
                    onChange={(e) => patchSlot(i, { image_url: e.target.value })}
                  />
                </AdminField>
                <AdminField label="Alt text" hint={`${slot.alt_text.length}/${ALT_MAX} characters`}>
                  <input
                    value={slot.alt_text}
                    maxLength={ALT_MAX}
                    onChange={(e) => patchSlot(i, { alt_text: e.target.value })}
                  />
                </AdminField>
                <AdminField label="Replace image" hint="JPG, PNG, WEBP, or GIF (max 12MB)">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => patchSlot(i, { file: e.target.files?.[0] ?? null })}
                  />
                </AdminField>
              </>
            )}
          </AdminCard>
        ))}
        <AdminActions>
          <AdminButton type="submit">Save all categories</AdminButton>
        </AdminActions>
      </form>
    </>
  );
}
