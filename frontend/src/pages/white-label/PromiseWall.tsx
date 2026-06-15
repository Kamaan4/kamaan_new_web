import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * "Cross out the BS" → the white-label promise.
 *
 * A wall of empty partner-promises floats around the headline and gets struck
 * through in orange as you scroll. Two of them ("you'll always own the
 * relationship", "fully white-label") are the very things we keep — they're
 * redeemed below as standing commitments, stamped "NDA · Signed".
 *
 * On-scroll-stagger (not pinned). Reduced-motion → final resolved state, static.
 */

/** Each phrase is split into its visual lines so each line gets its own strike. */
const BS_QUOTES: { lines: string[]; x: string; y: string; r: string }[] = [
  // top band
  { lines: ["We're basically an extension", 'of your team'], x: '13%', y: '8%', r: '-3deg' },
  { lines: ['Senior designers on every project'], x: '42%', y: '5%', r: '2deg' },
  { lines: ["Your client will never know it's us"], x: '70%', y: '6%', r: '-2deg' },
  { lines: ['We never miss a deadline'], x: '89%', y: '13%', r: '3deg' },
  { lines: ['We treat your brand like our own'], x: '27%', y: '17%', r: '-2deg' },
  { lines: ['24/7 support, we promise'], x: '58%', y: '15%', r: '2deg' },
  { lines: ['Like having an in-house team'], x: '82%', y: '23%', r: '-3deg' },
  { lines: ['Pixel-perfect, every time'], x: '94%', y: '20%', r: '2deg' },
  // upper sides
  { lines: ['Unlimited revisions, always'], x: '8%', y: '24%', r: '2deg' },
  { lines: ['A dedicated team, just for you'], x: '92%', y: '33%', r: '-2deg' },
  { lines: ['We’re obsessed with your success'], x: '15%', y: '35%', r: '-3deg' },
  { lines: ['Industry-leading turnaround'], x: '85%', y: '44%', r: '3deg' },
  // mid sides (avoid the centre)
  { lines: ['We speak your brand fluently'], x: '6%', y: '48%', r: '2deg' },
  { lines: ["Revisions until you're thrilled"], x: '90%', y: '54%', r: '-2deg' },
  { lines: ["You'll always own the relationship"], x: '9%', y: '60%', r: '-2deg' },
  { lines: ['We’ve got you covered'], x: '89%', y: '64%', r: '3deg' },
  { lines: ['We deliver, every single time'], x: '79%', y: '57%', r: '-2deg' },
  // lower sides
  { lines: ['On-brand, on-time, on-budget'], x: '17%', y: '70%', r: '-3deg' },
  { lines: ['Your deadlines are sacred to us'], x: '80%', y: '73%', r: '2deg' },
  { lines: ['World-class talent on tap'], x: '7%', y: '74%', r: '2deg' },
  { lines: ['Quality you can count on'], x: '56%', y: '73%', r: '-2deg' },
  // bottom band
  { lines: ['Fully white-label, guaranteed'], x: '30%', y: '82%', r: '-2deg' },
  { lines: ['Total transparency, every step'], x: '61%', y: '81%', r: '2deg' },
  { lines: ['We scale with you, seamlessly'], x: '14%', y: '87%', r: '3deg' },
  { lines: ['No surprises, ever'], x: '46%', y: '93%', r: '-3deg' },
  { lines: ['We’ll make you look great'], x: '74%', y: '90%', r: '-2deg' },
  { lines: ['Communication is our priority'], x: '90%', y: '84%', r: '2deg' },
  { lines: ['We never go dark'], x: '24%', y: '95%', r: '2deg' },
];

const COMMITMENTS = [
  'A signed NDA on every engagement',
  'Every deliverable shipped fully unbranded',
  'We never contact or market to your client',
  'You own the relationship — always',
];

export function PromiseWall() {
  const stageRef = useRef<HTMLDivElement>(null);
  const commitRef = useRef<HTMLDivElement>(null);
  const punchRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const commits = commitRef.current;
    if (!stage || !commits) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const quotes = gsap.utils.toArray<HTMLElement>('.wl-bs-quote', stage);
      const strikes = gsap.utils.toArray<HTMLElement>('.wl-bs-strike', stage);
      const commitItems = gsap.utils.toArray<HTMLElement>('.wl-commit-item', commits);

      // Initial (motion only): promises faint, un-struck; punch hidden.
      gsap.set(quotes, { autoAlpha: 0 });
      gsap.set(strikes, { scaleX: 0, transformOrigin: 'left center' });
      if (punchRef.current) gsap.set(punchRef.current, { autoAlpha: 0, y: 14 });

      const tl = gsap.timeline({
        scrollTrigger: { trigger: stage, start: 'top 75%', end: 'bottom 60%', scrub: 0.6 },
      });
      tl.to(quotes, { autoAlpha: 0.92, duration: 0.4, stagger: 0.015 })
        .to(strikes, { scaleX: 1, duration: 0.4, stagger: 0.025, ease: 'power1.inOut' }, 0.2)
        .to(punchRef.current, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.78);

      gsap.from(commitItems, {
        autoAlpha: 0,
        y: 24,
        duration: 0.6,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: { trigger: commits, start: 'top 82%' },
      });
    });

    return () => mm.revert();
  }, []);

  return (
    <section className="wl-section wl-promise2">
      <div ref={stageRef} className="wl-promise-stage">
        {BS_QUOTES.map((q) => (
          <span
            key={q.lines.join(' ')}
            className="wl-bs-quote"
            aria-hidden="true"
            style={{ '--x': q.x, '--y': q.y, '--r': q.r } as CSSProperties}
          >
            {q.lines.map((line, i) => (
              <span key={i} className="wl-bs-line">
                {i === 0 ? '“' : ''}
                {line}
                {i === q.lines.length - 1 ? '”' : ''}
                <span className="wl-bs-strike" />
              </span>
            ))}
          </span>
        ))}

        <div className="wl-promise-center">
          <p className="wl-eyebrow wl-eyebrow-dark">The white-label promise</p>
          <h2 className="wl-h2 wl-promise-h2">
            <span className="wl-ph-line">Every partner promises</span>
            <span className="wl-ph-line">the world.</span>
            <span ref={punchRef} className="wl-promise-punch">
              <span className="wl-ph-line">We put ours</span>
              <span className="wl-ph-line">in writing.</span>
            </span>
          </h2>
        </div>
      </div>

      <div ref={commitRef} className="wl-commitments">
        <span className="wl-commit-stamp">NDA · Signed</span>
        <p className="wl-commit-kicker">Not claims. Commitments.</p>
        <ul className="wl-commit-list">
          {COMMITMENTS.map((c) => (
            <li key={c} className="wl-commit-item">
              <span className="wl-commit-check" aria-hidden>
                ✓
              </span>
              {c}
            </li>
          ))}
        </ul>
        <p className="wl-commit-close">We stay invisible. You take the credit.</p>
      </div>
    </section>
  );
}
