/**
 * Ember building blocks — the shared pieces of the dark ops look:
 * glass cards, number cards, tags, letter avatars, the dot chart, the
 * half-circle gauge and the glowing ring.
 */
import React from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, ButtonBase, Typography, type SxProps, type Theme } from "@mui/material";
import { ember } from "../theme/flowUpTheme";

export { ember };

export type Tone = "up" | "dn" | "info" | "gold" | "mute";

const toneStyles: Record<Tone, { bg: string; color: string; border: string }> = {
  up: { bg: "rgba(116,249,213,0.10)", color: ember.mint, border: "rgba(116,249,213,0.22)" },
  dn: { bg: "rgba(255,77,28,0.12)", color: ember.orangeText, border: "rgba(255,77,28,0.28)" },
  info: { bg: "rgba(139,208,255,0.10)", color: ember.sky, border: "rgba(139,208,255,0.22)" },
  gold: { bg: "rgba(187,172,151,0.12)", color: ember.gold, border: "rgba(187,172,151,0.28)" },
  mute: { bg: "rgba(255,255,255,0.05)", color: ember.textSecondary, border: "rgba(255,255,255,0.10)" },
};

/** Text colour for each tone, for plain text (not a tag). */
export const toneColor: Record<Tone, string> = {
  up: ember.mint,
  dn: ember.orangeText,
  info: ember.sky,
  gold: ember.gold,
  mute: ember.textSecondary,
};

export function Tag({ tone = "mute", children, sx }: { tone?: Tone; children: React.ReactNode; sx?: SxProps<Theme> }) {
  const t = toneStyles[tone];
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.5,
        px: 1,
        py: 0.4,
        borderRadius: "7px",
        fontFamily: ember.mono,
        fontSize: "0.68rem",
        fontWeight: 500,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
        bgcolor: t.bg,
        color: t.color,
        border: `1px solid ${t.border}`,
        ...((sx as object) || {}),
      }}
    >
      {children}
    </Box>
  );
}

export function GlassCard({ children, sx, component }: { children: React.ReactNode; sx?: SxProps<Theme>; component?: React.ElementType }) {
  return (
    <Box
      component={component || "section"}
      sx={{
        position: "relative",
        minWidth: 0,
        boxSizing: "border-box",
        p: { xs: 2, sm: 2.75 },
        borderRadius: "22px",
        bgcolor: ember.glass,
        border: `1px solid ${ember.border}`,
        boxShadow: ember.cardShadow,
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        ...((sx as object) || {}),
      }}
    >
      {children}
    </Box>
  );
}

/** A small pill link/button in the card style ("View all"). */
export function PillLink({ to, onClick, children }: { to?: string; onClick?: () => void; children: React.ReactNode }) {
  const sx = {
    height: 34,
    px: 2,
    borderRadius: 999,
    fontSize: "0.8125rem",
    fontWeight: 600,
    whiteSpace: "nowrap" as const,
    color: ember.text,
    bgcolor: ember.soft,
    border: "1px solid rgba(255,255,255,0.12)",
    flexShrink: 0,
    "&:hover": { bgcolor: "rgba(255,255,255,0.09)" },
  };
  if (to) {
    return (
      <ButtonBase component={RouterLink} to={to} sx={sx}>
        {children}
      </ButtonBase>
    );
  }
  return (
    <ButtonBase onClick={onClick} sx={sx}>
      {children}
    </ButtonBase>
  );
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5, flexWrap: "wrap" }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h2" sx={{ fontSize: "1.1rem", fontWeight: 500, color: "#f4f1ea", letterSpacing: "-0.01em" }}>
          {title}
        </Typography>
        {subtitle ? (
          <Typography sx={{ fontSize: "0.8125rem", color: ember.textMuted, mt: 0.25 }}>{subtitle}</Typography>
        ) : null}
      </Box>
      {action}
    </Box>
  );
}

const avatarColors = [ember.mint, "#ff7a47", ember.sky, ember.violet, ember.gold, "#fffddb"];

/** Picks a stable colour for a name, so the same client always gets the same colour. */
export function colorForName(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return avatarColors[h % avatarColors.length];
}

export function LetterAvatar({ name, color, size = 34, square }: { name: string; color?: string; size?: number; square?: boolean }) {
  const letter = (name.trim()[0] || "?").toUpperCase();
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: square ? "11px" : "50%",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: size * 0.4,
        color: "#0a0a0a",
        bgcolor: color || colorForName(name),
      }}
    >
      {letter}
    </Box>
  );
}

/** Round tinted icon chip, as in the corner of the number cards. */
export function IconChip({ children, color, size = 36 }: { children: React.ReactNode; color: string; size?: number }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: "50%",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        color,
        bgcolor: `${color}1f`,
        border: `1px solid ${color}40`,
        "& svg": { fontSize: 18 },
      }}
    >
      {children}
    </Box>
  );
}

export function StatCard({
  label,
  value,
  icon,
  color,
  tag,
  note,
  to,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
  tag?: { text: string; tone: Tone };
  note?: string;
  to?: string;
}) {
  const body = (
    <>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
        <Typography sx={{ fontSize: "0.95rem", color: "#e6e2d9" }}>{label}</Typography>
        <IconChip color={color}>{icon}</IconChip>
      </Box>
      <Typography sx={{ fontSize: { xs: "1.8rem", md: "2.1rem" }, fontWeight: 500, color: "#fff", letterSpacing: "-0.02em", lineHeight: 1.1 }}>
        {value}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 24 }}>
        {tag ? <Tag tone={tag.tone}>{tag.text}</Tag> : null}
        {note ? <Typography sx={{ fontSize: "0.75rem", color: ember.textMuted }} noWrap>{note}</Typography> : null}
        {to ? <Box component="span" aria-hidden sx={{ ml: "auto", color: ember.textMuted }}>↗</Box> : null}
      </Box>
    </>
  );
  const card = <GlassCard sx={{ display: "flex", flexDirection: "column", gap: 1.75, height: "100%" }}>{body}</GlassCard>;
  if (!to) return card;
  return (
    <Box
      component={RouterLink}
      to={to}
      sx={{
        textDecoration: "none",
        color: "inherit",
        display: "block",
        minWidth: 0,
        borderRadius: "22px",
        "& > section": { transition: "border-color .15s" },
        "&:hover > section": { borderColor: "rgba(255,255,255,0.18)" },
      }}
    >
      {card}
    </Box>
  );
}

/** A row in a list card: avatar, two lines of text, then whatever goes on the right. */
export function ListRow({
  lead,
  title,
  sub,
  right,
  to,
  faded,
}: {
  lead?: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  right?: React.ReactNode;
  to?: string;
  faded?: boolean;
}) {
  const inner = (
    <>
      {lead}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ color: "#fff", fontSize: "0.9rem", fontWeight: 500 }} noWrap>{title}</Typography>
        {sub ? <Typography sx={{ fontSize: "0.75rem", color: ember.textMuted, mt: 0.25 }} noWrap>{sub}</Typography> : null}
      </Box>
      {right}
    </>
  );
  const sx = {
    display: "flex",
    alignItems: "center",
    gap: 1.75,
    px: 1.75,
    py: 1.5,
    borderRadius: "14px",
    bgcolor: "rgba(255,255,255,0.025)",
    border: "1px solid rgba(255,255,255,0.05)",
    textDecoration: "none",
    color: "inherit",
    opacity: faded ? 0.45 : 1,
  };
  if (to) {
    return (
      <Box component={RouterLink} to={to} sx={{ ...sx, "&:hover": { borderColor: "rgba(255,255,255,0.14)" } }}>
        {inner}
      </Box>
    );
  }
  return <Box sx={sx}>{inner}</Box>;
}

export type DotColumn = { label: string; value: number; tooltip?: React.ReactNode };

/**
 * Dot chart: each column is a stack of dots, three wide, filled from the bottom.
 * One dot = `unit`. The highlighted column glows orange and shows its tooltip.
 */
export function DotChart({
  columns,
  hotIndex,
  formatUnit,
  ariaLabel,
}: {
  columns: DotColumn[];
  hotIndex?: number;
  formatUnit: (value: number) => string;
  ariaLabel: string;
}) {
  const perRow = 3;
  const maxRows = 12;
  const max = Math.max(0, ...columns.map((c) => c.value));
  const unit = niceStep(max / (perRow * maxRows) || 1);
  const rowsNeeded = Math.max(1, Math.ceil(Math.ceil(max / unit) / perRow));
  const dot = 9;
  const gap = 4;
  const chartH = rowsNeeded * (dot + gap) - gap;
  const hot = hotIndex ?? columns.length - 1;

  return (
    <Box>
      <Box sx={{ display: "flex", gap: 1.75 }}>
        <Box
          aria-hidden
          sx={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            height: chartH,
            mt: "64px",
            fontSize: "0.75rem",
            color: ember.textMuted,
            textAlign: "right",
            minWidth: 44,
            flexShrink: 0,
          }}
        >
          <span>{formatUnit(rowsNeeded * perRow * unit)}</span>
          <span>{formatUnit((rowsNeeded * perRow * unit) / 2)}</span>
          <span>0</span>
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box
            role="img"
            aria-label={ariaLabel}
            sx={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", pt: "64px", overflow: "hidden", position: "relative" }}
          >
            {columns.map((c, i) => {
              const n = c.value > 0 ? Math.max(1, Math.round(c.value / unit)) : 0;
              const isHot = i === hot;
              const color = isHot ? ember.orange : c.value > 0 ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.08)";
              const rows: number[] = [];
              for (let left = Math.max(n, 1); left > 0; left -= perRow) rows.push(Math.min(perRow, left));
              return (
                <Box key={c.label + i} sx={{ position: "relative", display: "flex", flexDirection: "column-reverse", gap: `${gap}px` }}>
                  {rows.map((count, r) => (
                    <Box key={r} sx={{ display: "flex", gap: `${gap}px` }}>
                      {Array.from({ length: perRow }).map((_, k) => (
                        <Box
                          key={k}
                          sx={{
                            width: dot,
                            height: dot,
                            borderRadius: "50%",
                            bgcolor: k < count ? color : "transparent",
                            boxShadow: k < count && isHot ? "0 0 10px rgba(255,77,28,0.85)" : "none",
                          }}
                        />
                      ))}
                    </Box>
                  ))}
                  {isHot && c.tooltip ? (
                    <>
                      <Box aria-hidden sx={{ position: "absolute", top: 4, right: "100%", width: 2000, borderTop: "1.5px dashed rgba(255,77,28,0.7)" }} />
                      <Box
                        sx={{
                          position: "absolute",
                          bottom: "calc(100% + 12px)",
                          right: 0,
                          px: 1.4,
                          py: 0.9,
                          borderRadius: "10px",
                          bgcolor: "rgba(40,40,44,0.96)",
                          border: `1px solid ${ember.borderStrong}`,
                          whiteSpace: "nowrap",
                          fontSize: "0.75rem",
                          color: ember.textSecondary,
                          lineHeight: 1.35,
                        }}
                      >
                        {c.tooltip}
                      </Box>
                    </>
                  ) : null}
                </Box>
              );
            })}
          </Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", mt: 1.5, fontSize: "0.8125rem", color: ember.textMuted }}>
            {columns.map((c, i) => (
              <Box component="span" key={c.label + i} sx={{ width: perRow * dot + (perRow - 1) * gap, textAlign: "center", color: i === hot ? "#fff" : undefined }}>
                {c.label}
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
      <Typography sx={{ mt: 1.25, fontSize: "0.75rem", color: ember.textMuted }}>1 dot = {formatUnit(unit)}</Typography>
    </Box>
  );
}

function niceStep(raw: number) {
  if (raw <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

export type GaugeSegment = { label: string; value: number; color: string; display?: string };

/** Three-quarter circle gauge split into coloured segments, with a big number in the middle. */
export function ArcGauge({
  segments,
  center,
  centerLabel,
  ariaLabel,
}: {
  segments: GaugeSegment[];
  center: string;
  centerLabel: string;
  ariaLabel: string;
}) {
  const r = 80;
  const arc = 2 * Math.PI * r * 0.75; // 270°
  const shown = segments.filter((s) => s.value > 0);
  const total = shown.reduce((s, x) => s + x.value, 0);
  const gapLen = shown.length > 1 ? 4 : 0;
  const usable = arc - gapLen * shown.length;
  let offset = 0;
  return (
    <Box>
      <Box sx={{ position: "relative", width: 220, height: 192, mx: "auto", mt: 1 }}>
        <svg role="img" aria-label={ariaLabel} viewBox="0 0 200 180" width="220" height="198">
          <g transform="rotate(135 100 100)" fill="none" strokeWidth={13}>
            {total === 0 ? (
              <circle cx={100} cy={100} r={r} stroke="rgba(255,255,255,0.08)" strokeDasharray={`${arc} 1000`} />
            ) : (
              shown.map((s) => {
                const len = (s.value / total) * usable;
                const el = (
                  <circle
                    key={s.label}
                    cx={100}
                    cy={100}
                    r={r}
                    stroke={s.color}
                    strokeDasharray={`${len} 1000`}
                    strokeDashoffset={-offset}
                  />
                );
                offset += len + gapLen;
                return el;
              })
            )}
          </g>
        </svg>
        <Box sx={{ position: "absolute", left: 0, right: 0, top: 62, textAlign: "center" }}>
          <Typography sx={{ fontSize: center.length > 7 ? "1.9rem" : "2.6rem", fontWeight: 600, color: "#fff", letterSpacing: "-0.02em", lineHeight: 1.1 }}>
            {center}
          </Typography>
          <Typography sx={{ fontSize: "0.85rem", color: ember.textSecondary }}>{centerLabel}</Typography>
        </Box>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(segments.length, 4) > 3 ? 2 : segments.length}, minmax(0, 1fr))`, gap: 1.5, mt: 1 }}>
        {segments.map((s) => (
          <Box key={s.label}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.9, fontSize: "0.8125rem", color: ember.textSecondary }}>
              <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: s.color, flexShrink: 0 }} />
              {s.label}
            </Box>
            <Typography sx={{ fontSize: "1.15rem", color: "#fff", mt: 0.4 }}>{s.display ?? s.value}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** Full ring with a glow, for one percentage (collection rate, health). */
export function GlowRing({
  pct,
  value,
  label,
  tone = "orange",
  ariaLabel,
}: {
  pct: number;
  value: string;
  label: string;
  tone?: "orange" | "mint";
  ariaLabel: string;
}) {
  const c = 2 * Math.PI * 50;
  const clamped = Math.max(0, Math.min(100, pct));
  const id = React.useId().replace(/:/g, "");
  const stops = tone === "mint" ? ["#2fb894", "#b8ffec"] : ["#c2280e", "#ffb08f"];
  const glow = tone === "mint" ? "rgba(116,249,213,0.45)" : "rgba(255,77,28,0.6)";
  return (
    <Box sx={{ position: "relative", width: 200, height: 200, mx: "auto" }}>
      <svg role="img" aria-label={ariaLabel} viewBox="0 0 120 120" width="200" height="200" style={{ filter: `drop-shadow(0 0 14px ${glow})` }}>
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor={stops[0]} />
            <stop offset="1" stopColor={stops[1]} />
          </linearGradient>
        </defs>
        <circle cx={60} cy={60} r={50} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={12} />
        {clamped > 0 ? (
          <circle
            cx={60}
            cy={60}
            r={50}
            fill="none"
            stroke={`url(#g${id})`}
            strokeWidth={12}
            strokeLinecap="round"
            strokeDasharray={`${(clamped / 100) * c} ${c}`}
            transform="rotate(-90 60 60)"
          />
        ) : null}
        <circle cx={60} cy={60} r={38} fill="#121214" />
      </svg>
      <Box sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <Typography sx={{ fontSize: "2.8rem", fontWeight: 400, color: "#fff", letterSpacing: "-0.03em", lineHeight: 1 }}>{value}</Typography>
        <Typography sx={{ fontSize: "0.85rem", color: ember.textSecondary, mt: 0.5 }}>{label}</Typography>
      </Box>
    </Box>
  );
}

/** Page title block used at the top of redesigned pages. */
export function PageHeading({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 2, mb: 2.5 }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h1" sx={{ m: 0, fontSize: { xs: "1.9rem", md: "2.5rem" }, fontWeight: 500, letterSpacing: "-0.02em", color: "#fff", lineHeight: 1.15 }}>
          {title}
        </Typography>
        {subtitle ? <Typography sx={{ mt: 0.75, fontSize: "0.95rem", color: "#e6d7cc" }}>{subtitle}</Typography> : null}
      </Box>
      {actions ? <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>{actions}</Box> : null}
    </Box>
  );
}
