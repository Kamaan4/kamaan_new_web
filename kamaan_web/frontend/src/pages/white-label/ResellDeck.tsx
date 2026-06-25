import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CardBack } from './CardBack';

gsap.registerPlugin(ScrollTrigger);

type Item = { key: string; body: string; items: readonly string[] };

/**
 * "Deal & reveal" deck — the What-you-can-resell cards.
 *
 * Desktop (no reduced-motion): the section pins and a scroll-scrubbed timeline
 * deals the deck out from a stacked centre into four columns, then flips each
 * card from its branded back to its content face.
 *
 * Mobile-lite: each card simply flips in from its back as it scrolls into view
 * (no pinning — bulletproof on touch).
 *
 * Reduced-motion / no-JS: the four content cards render statically.
 */
export function ResellDeck({ items }: { items: readonly Item[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const deck = deckRef.current;
    if (!root || !deck) return;

    const mm = gsap.matchMedia();

    mm.add(
      {
        isDesktop: '(min-width: 769px) and (prefers-reduced-motion: no-preference)',
        isMobile: '(max-width: 768px) and (prefers-reduced-motion: no-preference)',
      },
      (ctx) => {
        const inners = gsap.utils.toArray<HTMLElement>('.wl-card-inner', deck);
        if (!inners.length) return;
        const { isDesktop } = ctx.conditions as { isDesktop: boolean; isMobile: boolean };

        if (isDesktop) {
          const n = inners.length;
          const center = deck.getBoundingClientRect().width / 2;

          inners.forEach((inner, i) => {
            const card = inner.parentElement as HTMLElement;
            const slotCenter = card.offsetLeft + card.offsetWidth / 2;
            const dx = center - slotCenter;
            const fan = i - (n - 1) / 2;
            // Initial: stacked, fanned deck at centre, showing the back.
            gsap.set(inner, {
              x: dx + fan * 12,
              y: Math.abs(fan) * 10,
              rotateZ: fan * 5,
              rotateY: 180,
              transformPerspective: 1500,
              transformOrigin: '50% 50%',
              zIndex: i,
            });
          });

          // Pin below the fixed site header so the section heading is not
          // clipped by it. Read the nav height from its CSS var (+ a little
          // breathing room) and recompute on refresh/resize.
          const pinStart = () => {
            const navH =
              parseFloat(
                getComputedStyle(document.documentElement).getPropertyValue('--site-nav-height'),
              ) || 64;
            return `top top+=${navH + 40}`;
          };

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: root,
              start: pinStart,
              end: '+=2200',
              pin: true,
              scrub: 1,
              anticipatePin: 1,
              invalidateOnRefresh: true,
            },
          });
          // 1) deal out into columns, 2) flip each to its face
          tl.to(inners, { x: 0, y: 0, rotateZ: 0, duration: 1, stagger: 0.1, ease: 'power3.out' })
            .to(inners, { rotateY: 0, duration: 1, stagger: 0.18, ease: 'power2.inOut' }, '>-0.3');
        } else {
          // Mobile-lite: flip each card in as it scrolls into view.
          inners.forEach((inner) => {
            gsap.set(inner, { transformPerspective: 1000, transformOrigin: '50% 50%' });
            gsap.fromTo(
              inner,
              { rotateY: 180, y: 40, autoAlpha: 0 },
              {
                rotateY: 0,
                y: 0,
                autoAlpha: 1,
                duration: 0.9,
                ease: 'power2.out',
                scrollTrigger: { trigger: inner.parentElement as HTMLElement, start: 'top 82%' },
              },
            );
          });
        }
      },
    );

    return () => mm.revert();
  }, [items.length]);

  return (
    <div ref={rootRef} className="wl-resell">
      <div className="wl-section-head">
        <p className="wl-eyebrow wl-eyebrow-dark">What you can resell</p>
        <h2 className="wl-h2">Four areas, one team behind you</h2>
        <p className="wl-section-lead">Scroll. We deal you the full hand.</p>
      </div>

      <div ref={deckRef} className="wl-deck">
        {items.map((it) => (
          <div key={it.key} className="wl-deck-card">
            <div className="wl-card-inner">
              <div className="wl-card-face wl-card-front">
                <h3 className="wl-cap-title">{it.key}</h3>
                <p className="wl-cap-body">{it.body}</p>
                <ul className="wl-cap-list">
                  {it.items.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
              <div className="wl-card-face wl-card-back">
                <CardBack label={it.key} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
