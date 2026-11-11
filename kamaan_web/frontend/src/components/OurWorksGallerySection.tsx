import type { CSSProperties } from 'react';
import { useEffect } from 'react';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import type { OurWorksGallerySlot } from '@/lib/api';
import { useLocale } from '@/lib/locale';
import { DE, DE_HIDDEN_TAGS, DE_TAG_NAMES, DE_WORKS_CARDS } from '@/i18n/de';

/** Swap a card's English Admin text for the hand-written German version. */
function toGerman(item: OurWorksGallerySlot): OurWorksGallerySlot {
  const key = String(item.client_name || '').trim().toLowerCase();
  const de = DE_WORKS_CARDS[key];
  const rawTags = de ? de.tags : [String(item.hashtag_1 || ''), String(item.hashtag_2 || '')];
  const tags = rawTags
    .map((t) => t.trim().replace(/^#/, ''))
    .filter((t) => t && !DE_HIDDEN_TAGS.includes(t.toLowerCase()))
    .map((t) => DE_TAG_NAMES[t.toLowerCase()] ?? t);
  return {
    ...item,
    caption_body: de ? de.body : item.caption_body,
    hashtag_1: tags[0] ?? '',
    hashtag_2: tags[1] ?? '',
  };
}

const OUR_WORKS_TITLE_EN = 'Our works';
const SLOT_COUNT = 5;

type OurWorksGallerySectionProps = {
  slots: OurWorksGallerySlot[];
};

function normalizeSlots(slots: OurWorksGallerySlot[] | undefined): OurWorksGallerySlot[] {
  const bySlot = new Map<number, OurWorksGallerySlot>();
  if (Array.isArray(slots)) {
    for (const row of slots) {
      const slot = Number(row.slot);
      if (slot >= 1 && slot <= SLOT_COUNT) bySlot.set(slot, row);
    }
  }
  return Array.from({ length: SLOT_COUNT }, (_, i) => {
    const slot = i + 1;
    const row = bySlot.get(slot);
    const body = String(row?.caption_body ?? row?.caption_text ?? '').trim();
    return {
      slot,
      video_url: String(row?.video_url ?? ''),
      client_name: String(row?.client_name ?? '').trim(),
      caption_body: body,
      hashtag_1: String(row?.hashtag_1 ?? '').trim(),
      hashtag_2: String(row?.hashtag_2 ?? '').trim(),
    };
  });
}

function formatHashtag(raw: string): string {
  const t = raw.trim();
  if (!t) return '';
  return t.startsWith('#') ? t : `#${t}`;
}

function OurWorksCardCaption({
  clientName,
  body,
  hashtag1,
  hashtag2,
}: {
  clientName: string;
  body: string;
  hashtag1: string;
  hashtag2: string;
}) {
  const tags = [hashtag1, hashtag2].map(formatHashtag).filter(Boolean);
  const hasCopy = Boolean(clientName || body || tags.length);

  if (!hasCopy) {
    return (
      <div
        className="our-works__card-caption our-works__card-caption--empty"
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="our-works__card-caption">
      {clientName ? <p className="our-works__card-client">{clientName}</p> : null}
      {body ? <p className="our-works__card-body">{body}</p> : null}
      {tags.length ? (
        <p className="our-works__card-tags">{tags.join(' ')}</p>
      ) : null}
    </div>
  );
}

export function OurWorksGallerySection({ slots }: OurWorksGallerySectionProps) {
  const de = useLocale() === 'de';
  const OUR_WORKS_TITLE = de ? DE.home.ourWorks : OUR_WORKS_TITLE_EN;
  const normalized = normalizeSlots(slots);
  const items = de ? normalized.map(toGerman) : normalized;

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | null = null;

    void Promise.all([
      import('@/motion/motionCoreReady'),
      import('@/motion/ourWorksGallery'),
    ]).then(([core, gallery]) =>
      core.whenMotionCoreReady().then(() => {
        if (cancelled) return;
        dispose = gallery.initOurWorksGallery();
      })
    );

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('kamaan:our-works-rendered'));
  }, [items]);

  return (
    <section
      id="our-works"
      className="our-works-section"
      aria-label="Our works gallery"
      style={{ '--our-works-bg-blend': '0' } as CSSProperties}
    >
      <div className="our-works__inner">
        <div className="our-works__title-wrap" aria-hidden={false}>
          <div className="our-works__title-motion">
            <h2 className="our-works__title">
              <span
                className={`our-works__title-line${OUR_WORKS_TITLE.length > 10 ? ' our-works__title-line--long' : ''}`}
                aria-label={OUR_WORKS_TITLE}
              >
                <span className="sr-only">{OUR_WORKS_TITLE}</span>
                {OUR_WORKS_TITLE.split('').map((ch, i) => (
                  <span key={i} className="our-works__char-clip" aria-hidden="true">
                    <span className="our-works__char-inner">{ch === ' ' ? '\u00a0' : ch}</span>
                  </span>
                ))}
              </span>
            </h2>
          </div>
        </div>

        <div className="our-works__stage">
          <div className="our-works__rail-wrap">
            <div className="our-works__rail">
              {items.map((item) => {
                const videoUrl = resolveMediaUrl(String(item.video_url || '').trim());
                const clientName = String(item.client_name || '').trim();
                const body = String(item.caption_body || '').trim();
                const hashtag1 = String(item.hashtag_1 || '').trim();
                const hashtag2 = String(item.hashtag_2 || '').trim();
                const ariaLabel = [clientName, body, hashtag1, hashtag2].filter(Boolean).join('. ');
                return (
                  <div
                    key={item.slot}
                    className="our-works__card"
                    data-slot={item.slot}
                  >
                    <div className="our-works__card-media">
                      {videoUrl ? (
                        <video
                          className="our-works__card-video"
                          muted
                          playsInline
                          loop
                          preload="metadata"
                          aria-label={ariaLabel || `Our works video ${item.slot}`}
                        >
                          <source src={videoUrl} type="video/mp4" />
                        </video>
                      ) : (
                        <div className="our-works__card-empty" aria-hidden="true" />
                      )}
                    </div>
                    <OurWorksCardCaption
                      clientName={clientName}
                      body={body}
                      hashtag1={hashtag1}
                      hashtag2={hashtag2}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
