import { useRef, useState, type ReactNode } from 'react';

/**
 * Draggable before/after wipe. `before` shows on the left, `after` on the right;
 * dragging the handle reveals more of one or the other. Used to demo
 * "unbranded delivery → delivered as your brand".
 */
export function BeforeAfter({
  before,
  after,
  beforeLabel,
  afterLabel,
  initial = 50,
}: {
  before: ReactNode;
  after: ReactNode;
  beforeLabel?: string;
  afterLabel?: string;
  initial?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [pos, setPos] = useState(initial);

  const setFromClientX = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const p = ((clientX - r.left) / r.width) * 100;
    setPos(Math.max(0, Math.min(100, p)));
  };

  return (
    <div
      ref={ref}
      className="wl-ba"
      onPointerDown={(e) => {
        dragging.current = true;
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        setFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (dragging.current) setFromClientX(e.clientX);
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerCancel={() => {
        dragging.current = false;
      }}
    >
      <div className="wl-ba-panel wl-ba-after">
        {after}
        {afterLabel && <span className="wl-ba-tag wl-ba-tag-after">{afterLabel}</span>}
      </div>

      <div className="wl-ba-panel wl-ba-before" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        {before}
        {beforeLabel && <span className="wl-ba-tag wl-ba-tag-before">{beforeLabel}</span>}
      </div>

      <div
        className="wl-ba-handle"
        style={{ left: `${pos}%` }}
        role="slider"
        aria-label="Drag to reveal the branded version"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - 5));
          if (e.key === 'ArrowRight') setPos((p) => Math.min(100, p + 5));
        }}
      >
        <span className="wl-ba-line" aria-hidden />
        <span className="wl-ba-grip" aria-hidden>
          ⇆
        </span>
      </div>
    </div>
  );
}
