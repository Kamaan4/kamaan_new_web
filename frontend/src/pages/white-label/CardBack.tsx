/**
 * Clean, branded Kamaan card-back for the "deal & reveal" deck.
 * Art-deco-lite: a double frame, corner marks, a central medallion with the
 * Kamaan "K" monogram. Colours come from brand tokens so it stays on-theme.
 */
export function CardBack({ label }: { label?: string }) {
  return (
    <svg className="wl-cardback-svg" viewBox="0 0 300 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={label ? `${label} card` : 'Kamaan card'}>
      <rect width="300" height="420" fill="var(--brand-ink)" />

      {/* frames */}
      <rect x="12" y="12" width="276" height="396" rx="14" fill="none" stroke="var(--brand-gold)" strokeWidth="1.5" opacity="0.85" />
      <rect x="22" y="22" width="256" height="376" rx="10" fill="none" stroke="var(--brand-graphite)" strokeWidth="1" />

      {/* corner marks */}
      {[
        [30, 30, 1, 1],
        [270, 30, -1, 1],
        [30, 390, 1, -1],
        [270, 390, -1, -1],
      ].map(([x, y, sx, sy], i) => (
        <path key={i} d={`M ${x} ${y + 18 * sy} L ${x} ${y} L ${x + 18 * sx} ${y}`} fill="none" stroke="var(--brand-gold)" strokeWidth="1.5" />
      ))}

      {/* faint rays */}
      <g stroke="var(--brand-graphite)" strokeWidth="1" opacity="0.6">
        <line x1="150" y1="40" x2="150" y2="120" />
        <line x1="150" y1="300" x2="150" y2="380" />
        <line x1="48" y1="210" x2="100" y2="210" />
        <line x1="200" y1="210" x2="252" y2="210" />
      </g>

      {/* central diamond + medallion */}
      <g transform="translate(150 210)">
        <rect x="-66" y="-66" width="132" height="132" transform="rotate(45)" fill="none" stroke="var(--brand-gold)" strokeWidth="1.5" opacity="0.85" />
        <rect x="-50" y="-50" width="100" height="100" transform="rotate(45)" fill="none" stroke="var(--brand-graphite)" strokeWidth="1" />
        <circle r="46" fill="var(--brand-ink)" stroke="var(--brand-orange)" strokeWidth="2.5" />
        <text x="0" y="20" textAnchor="middle" fontFamily="var(--brand-font-impact)" fontSize="58" fill="var(--brand-orange)" letterSpacing="1">K</text>
        {/* medallion dots */}
        {[-1, 1].map((s) => (
          <circle key={s} cx={s * 60} cy="0" r="2.5" fill="var(--brand-gold)" />
        ))}
      </g>

      {/* wordmark top + bottom (mirrored, like a playing card) */}
      <text x="150" y="58" textAnchor="middle" fontFamily="var(--brand-font-label)" fontSize="11" letterSpacing="4" fill="var(--brand-slate)">KAMAAN</text>
      <text x="150" y="58" textAnchor="middle" transform="rotate(180 150 210)" fontFamily="var(--brand-font-label)" fontSize="11" letterSpacing="4" fill="var(--brand-slate)">KAMAAN</text>

      {/* area label in opposite corners */}
      {label && (
        <>
          <text x="40" y="80" textAnchor="middle" fontFamily="var(--brand-font-impact)" fontSize="16" fill="var(--brand-gold)">{label.charAt(0)}</text>
          <text x="40" y="80" textAnchor="middle" transform="rotate(180 150 210)" fontFamily="var(--brand-font-impact)" fontSize="16" fill="var(--brand-gold)">{label.charAt(0)}</text>
        </>
      )}
    </svg>
  );
}
