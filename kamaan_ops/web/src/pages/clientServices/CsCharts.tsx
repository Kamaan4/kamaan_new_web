import React from "react";
import { Box, Button, Card, CardContent, Stack, Table, TableBody, TableCell, TableRow, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { ArrowDownward, ArrowUpward } from "@mui/icons-material";
import type { CsChart, CsKpi } from "../../utils/api";

/**
 * Charts for Client services. Colour follows what is measured, so the same kind
 * of number is the same colour on every page; all text stays in the normal text
 * colours. Each palette was checked for colour-blind separation and contrast on
 * the card surface of its mode.
 */
const MEASURE_COLOR: Record<CsChart["measure"], { light: string; dark: string; name: string }> = {
  money: { light: "#2a78d6", dark: "#8bd0ff", name: "Spend" },
  results: { light: "#eb6834", dark: "#ff7a47", name: "Results" },
  traffic: { light: "#1baf7a", dark: "#74f9d5", name: "Clicks & visits" },
  reach: { light: "#eda100", dark: "#d8cbb6", name: "Reach" },
};
const DELTA_COLOR = { good: { light: "#006300", dark: "#74f9d5" }, bad: { light: "#c0322f", dark: "#ff8a66" } };

function useMode(): "light" | "dark" {
  return useTheme().palette.mode;
}

function formatValue(v: number, chart: Pick<CsChart, "format" | "currency">, compact = false): string {
  const opts: Intl.NumberFormatOptions = compact ? { notation: "compact", maximumFractionDigits: 1 } : {};
  try {
    if (chart.format === "money") {
      return v.toLocaleString("en-US", { style: "currency", currency: chart.currency || "USD", ...(compact ? opts : {}) });
    }
  } catch {
    // Unknown currency code: fall through to a plain number.
  }
  if (chart.format === "fixed1" && !compact) return v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return v.toLocaleString("en-US", { maximumFractionDigits: chart.format === "int" ? 0 : 1, ...opts });
}

function dayLabel(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });
}

/** A round upper bound and about four even steps for the value axis. Counts never get fractional steps. */
function axisTicks(max: number, format: CsChart["format"]): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const smallest = format === "int" ? 1 : format === "fixed1" ? 0.5 : 0;
  const step = Math.max(smallest, [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? 10 * pow);
  const ticks: number[] = [];
  for (let v = 0; v < max + step * 0.999; v += step) ticks.push(Number(v.toPrecision(12)));
  return ticks;
}

/** A headline number with its change against the previous period. */
export function StatTile({ kpi, caption }: { kpi: CsKpi; caption?: string }) {
  const mode = useMode();
  const delta = kpi.delta;
  const flat = delta === undefined || Math.abs(delta) < 0.005;
  // Spend going up or down is neither good nor bad on its own, so it stays in the text colour.
  const neutral = kpi.upIsGood === null;
  const good = !flat && (delta! > 0) === (kpi.upIsGood !== false);
  const Arrow = !flat && delta! > 0 ? ArrowUpward : ArrowDownward;
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent sx={{ "&:last-child": { pb: 2 } }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontWeight: 600 }}>
          {caption ? `${caption} · ` : ""}{kpi.label}
        </Typography>
        <Typography sx={{ mt: 0.5, fontSize: "1.6rem", fontWeight: 700, lineHeight: 1.2, wordBreak: "break-word" }}>{kpi.value}</Typography>
        {delta !== undefined && (
          <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.75 }}>
            {flat ? (
              <Typography variant="caption" color="text.secondary" fontWeight={700}>No change</Typography>
            ) : (
              <Stack direction="row" alignItems="center" sx={{ color: neutral ? "text.primary" : DELTA_COLOR[good ? "good" : "bad"][mode] }}>
                <Arrow sx={{ fontSize: 15 }} />
                <Typography variant="caption" fontWeight={700} color="inherit">
                  {delta! > 0 ? "+" : "−"}{Math.abs(delta! * 100).toFixed(Math.abs(delta!) >= 1 ? 0 : 1)}%
                </Typography>
              </Stack>
            )}
            <Typography variant="caption" color="text.secondary">vs previous period</Typography>
          </Stack>
        )}
        {kpi.hint && <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>{kpi.hint}</Typography>}
      </CardContent>
    </Card>
  );
}

export function TileGrid({ children }: { children: React.ReactNode }) {
  return <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 2 }}>{children}</Box>;
}

const PLOT_H = 190;
const PAD = { top: 12, right: 18, bottom: 26, left: 52 };

/** One value per day: a line with a light wash, a crosshair and a readout on hover or arrow keys. */
function LinePlot({ chart, color }: { chart: CsChart; color: string }) {
  const theme = useTheme();
  const wrap = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(0);
  const [active, setActive] = React.useState<number | null>(null);

  React.useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = chart.values.length;
  const ticks = axisTicks(Math.max(...chart.values, 0), chart.format);
  const top = ticks[ticks.length - 1];
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const x = (i: number) => PAD.left + (n > 1 ? (i / (n - 1)) * innerW : innerW / 2);
  const y = (v: number) => PAD.top + PLOT_H - (v / top) * PLOT_H;
  const line = chart.values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const grid = theme.palette.divider;
  const surface = theme.palette.background.paper;
  const shown = active ?? n - 1;

  const pick = (clientX: number) => {
    const rect = wrap.current?.getBoundingClientRect();
    if (!rect || n < 2 || innerW <= 0) return;
    setActive(Math.max(0, Math.min(n - 1, Math.round(((clientX - rect.left - PAD.left) / innerW) * (n - 1)))));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setActive((cur) => Math.max(0, Math.min(n - 1, (cur ?? n - 1) + (e.key === "ArrowLeft" ? -1 : 1))));
  };
  const xLabels = n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : Array.from({ length: n }, (_, i) => i);
  const tipLeft = Math.max(70, Math.min(width - 70, x(shown)));

  return (
    <Box
      ref={wrap}
      tabIndex={0}
      role="img"
      aria-label={`${chart.title}. ${dayLabel(chart.labels[0])} to ${dayLabel(chart.labels[n - 1])}. Latest ${formatValue(chart.values[n - 1], chart)}. Use the left and right arrow keys to read each day.`}
      onPointerMove={(e) => pick(e.clientX)}
      onPointerLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
      onKeyDown={onKey}
      sx={{ position: "relative", width: "100%", height: PAD.top + PLOT_H + PAD.bottom, outlineOffset: 2, touchAction: "pan-y" }}
    >
      {width > 0 && (
        <svg width={width} height={PAD.top + PLOT_H + PAD.bottom} aria-hidden="true" style={{ display: "block" }}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={grid} strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill={theme.palette.text.secondary} style={{ fontVariantNumeric: "tabular-nums" }}>
                {formatValue(t, chart, true)}
              </text>
            </g>
          ))}
          {xLabels.map((i) => (
            <text key={i} x={x(i)} y={PAD.top + PLOT_H + 18} fontSize={11} fill={theme.palette.text.secondary} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>
              {dayLabel(chart.labels[i])}
            </text>
          ))}
          <path d={area} fill={color} opacity={0.1} />
          <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {active !== null && <line x1={x(shown)} x2={x(shown)} y1={PAD.top} y2={PAD.top + PLOT_H} stroke={theme.palette.text.secondary} strokeWidth={1} />}
          <circle cx={x(shown)} cy={y(chart.values[shown])} r={4.5} fill={color} stroke={surface} strokeWidth={2} />
        </svg>
      )}
      {active !== null && width > 0 && (
        <Box
          sx={{
            position: "absolute", top: 0, left: tipLeft, transform: "translateX(-50%)", pointerEvents: "none",
            bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 1.5, px: 1.25, py: 0.75, boxShadow: 3, whiteSpace: "nowrap",
          }}
        >
          <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", lineHeight: 1.2 }}>{formatValue(chart.values[shown], chart)}</Typography>
          <Typography variant="caption" color="text.secondary">{dayLabel(chart.labels[shown])}</Typography>
        </Box>
      )}
    </Box>
  );
}

/** Ranked categories: a thin bar per row with the value written beside it. */
function BarRows({ chart, color }: { chart: CsChart; color: string }) {
  const max = Math.max(...chart.values, 0);
  return (
    <Stack spacing={1.25} sx={{ mt: 0.5 }}>
      {chart.labels.map((label, i) => (
        <Box
          key={`${label}-${i}`}
          title={`${label}: ${formatValue(chart.values[i], chart)}`}
          sx={{ display: "grid", gridTemplateColumns: "minmax(90px, 38%) 1fr auto", alignItems: "center", gap: 1.5, borderRadius: 1, px: 0.5, "&:hover": { bgcolor: "action.hover" } }}
        >
          <Typography variant="body2" noWrap>{label || "—"}</Typography>
          <Box sx={{ height: 10 }}>
            <Box sx={{ width: `${max > 0 ? Math.max(1.5, (chart.values[i] / max) * 100) : 0}%`, height: "100%", bgcolor: color, borderRadius: "0 4px 4px 0" }} />
          </Box>
          <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: "tabular-nums" }}>{formatValue(chart.values[i], chart)}</Typography>
        </Box>
      ))}
    </Stack>
  );
}

/** One chart in a card, with a switch to read the same numbers as a table. */
export function ChartCard({ chart, caption }: { chart: CsChart; caption?: string }) {
  const mode = useMode();
  const color = MEASURE_COLOR[chart.measure][mode];
  const [asTable, setAsTable] = React.useState(false);
  const empty = chart.values.length === 0 || chart.values.every((v) => v === 0);
  const total = chart.values.reduce((a, b) => a + b, 0);

  return (
    <Card sx={{ height: "100%" }}>
      <CardContent sx={{ "&:last-child": { pb: 2 } }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1} sx={{ mb: 1 }}>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" alignItems="center" gap={1}>
              <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />
              <Typography fontWeight={700} noWrap>{chart.title}</Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {caption ? `${caption} · ` : ""}
              {chart.kind === "line" && chart.format !== "fixed1" && !empty ? `Total ${formatValue(total, chart)}` : chart.kind === "line" ? `${chart.values.length} days` : "Largest first"}
            </Typography>
          </Box>
          {!empty && (
            <Button size="small" color="inherit" onClick={() => setAsTable((v) => !v)} sx={{ flexShrink: 0, color: "text.secondary" }}>
              {asTable ? "Chart" : "Table"}
            </Button>
          )}
        </Stack>

        {empty ? (
          <Box sx={{ height: 120, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Typography color="text.secondary" variant="body2">No activity in this period.</Typography>
          </Box>
        ) : asTable ? (
          <Box sx={{ maxHeight: PAD.top + PLOT_H + PAD.bottom, overflowY: "auto" }}>
            <Table size="small">
              <TableBody>
                {chart.labels.map((label, i) => (
                  <TableRow key={`${label}-${i}`}>
                    <TableCell>{chart.kind === "line" ? dayLabel(label) : label}</TableCell>
                    <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>{formatValue(chart.values[i], chart)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        ) : chart.kind === "line" ? (
          <LinePlot chart={chart} color={color} />
        ) : (
          <BarRows chart={chart} color={color} />
        )}
      </CardContent>
    </Card>
  );
}

export function ChartGrid({ children }: { children: React.ReactNode }) {
  return <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>{children}</Box>;
}

/** What each chart colour stands for; shown once per page. */
export function MeasureKey({ charts }: { charts: CsChart[] }) {
  const mode = useMode();
  const used = (Object.keys(MEASURE_COLOR) as CsChart["measure"][]).filter((m) => charts.some((c) => c.measure === m));
  if (used.length < 2) return null;
  return (
    <Stack direction="row" flexWrap="wrap" gap={2}>
      {used.map((m) => (
        <Stack key={m} direction="row" alignItems="center" gap={0.75}>
          <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: MEASURE_COLOR[m][mode] }} />
          <Typography variant="caption" color="text.secondary">{MEASURE_COLOR[m].name}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}
