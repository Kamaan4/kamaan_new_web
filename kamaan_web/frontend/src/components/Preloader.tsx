import { useEffect, useRef, useState } from 'react';

const WORD1 = ['K', 'a', 'm', 'a', 'a', 'n'];
const WORD2 = ['S', 'o', 'l', 'u', 't', 'i', 'o', 'n', 's'];
const ALL_LETTERS = [...WORD1, ...WORD2];

// Tuned so the full intro (letter stagger → hold → slide-out) runs ~1.5s.
// initialDelay(120) + 15 letters * STAGGER(40) + HOLD(300) + EXIT(480) = 1500ms.
const STAGGER_MS = 40;
const HOLD_MS = 300;
const EXIT_MS = 480;

function hasSeenPreloader() {
  try { return sessionStorage.getItem('kamaan_preloader') === '1'; } catch { return false; }
}
function markPreloaderSeen() {
  try { sessionStorage.setItem('kamaan_preloader', '1'); } catch {}
}

export function shouldShowPreloader() {
  return !hasSeenPreloader();
}

export function Preloader({ onDone }: { onDone: () => void }) {
  const [revealed, setRevealed] = useState<boolean[]>(
    new Array(ALL_LETTERS.length).fill(false)
  );
  const [exiting, setExiting] = useState(false);
  const doneRef = useRef(false);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const initialDelay = 120;

    ALL_LETTERS.forEach((_, i) => {
      timers.push(
        setTimeout(() => {
          setRevealed((prev) => {
            const next = [...prev];
            next[i] = true;
            return next;
          });
        }, initialDelay + i * STAGGER_MS)
      );
    });

    const exitAt = initialDelay + ALL_LETTERS.length * STAGGER_MS + HOLD_MS;

    timers.push(setTimeout(() => setExiting(true), exitAt));

    timers.push(
      setTimeout(() => {
        if (!doneRef.current) {
          doneRef.current = true;
          markPreloaderSeen();
          onDone();
        }
      }, exitAt + EXIT_MS)
    );

    return () => timers.forEach(clearTimeout);
  }, [onDone]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--brand-ink, #0a0a0a)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.05em',
        pointerEvents: 'none',
        transform: exiting ? 'translateY(-100%)' : 'translateY(0)',
        transition: exiting
          ? `transform ${EXIT_MS}ms cubic-bezier(0.77, 0, 0.175, 1)`
          : 'none',
      }}
    >
      <div style={{ display: 'flex', overflow: 'hidden' }}>
        {WORD1.map((letter, i) => (
          <span
            key={i}
            style={{
              display: 'inline-block',
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: 'clamp(56px, 12vw, 128px)',
              lineHeight: 1,
              color: i === 0 ? '#ff4d1c' : '#fffddb',
              letterSpacing: '0.08em',
              opacity: revealed[i] ? 1 : 0,
              transform: revealed[i] ? 'translateY(0)' : 'translateY(80px)',
              transition: revealed[i]
                ? 'opacity 0.3s ease, transform 0.55s cubic-bezier(0.16, 1, 0.3, 1)'
                : 'none',
            }}
          >
            {letter}
          </span>
        ))}
      </div>

      <div style={{ display: 'flex', overflow: 'hidden' }}>
        {WORD2.map((letter, i) => (
          <span
            key={i}
            style={{
              display: 'inline-block',
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: 'clamp(22px, 4.5vw, 52px)',
              lineHeight: 1,
              color: '#fffddb',
              letterSpacing: '0.42em',
              opacity: revealed[WORD1.length + i] ? 1 : 0,
              transform: revealed[WORD1.length + i] ? 'translateY(0)' : 'translateY(60px)',
              transition: revealed[WORD1.length + i]
                ? 'opacity 0.3s ease, transform 0.55s cubic-bezier(0.16, 1, 0.3, 1)'
                : 'none',
            }}
          >
            {letter}
          </span>
        ))}
      </div>
    </div>
  );
}
