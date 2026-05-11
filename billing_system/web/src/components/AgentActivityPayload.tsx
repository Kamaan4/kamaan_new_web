import React from "react";
import { Box, Chip, Stack, Tooltip, Typography } from "@mui/material";
import {
  formatDurationSeconds,
  isRecord,
  isStatsWindowPayload,
  readNumberMap,
  shortenAppKey,
} from "../utils/appKeyDisplay";

/** @deprecated import from ../utils/appKeyDisplay */
export { shortenAppKey } from "../utils/appKeyDisplay";

function StatsWindowView({
  data,
  windowStart,
  windowEnd,
}: {
  data: Record<string, unknown>;
  windowStart?: string | null;
  windowEnd?: string | null;
}) {
  const keystrokes = typeof data.keystrokes === "number" ? data.keystrokes : Number(data.keystrokes) || 0;
  const mouseClicks = typeof data.mouse_clicks === "number" ? data.mouse_clicks : Number(data.mouse_clicks) || 0;
  const byButton = readNumberMap(data.mouse_clicks_by_button);
  const focus = readNumberMap(data.focus_time_seconds);
  const launches = readNumberMap(data.process_launches);

  const focusRows = Object.entries(focus)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
  const launchRows = Object.entries(launches)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  const rangeLabel =
    windowStart && windowEnd
      ? `${new Date(windowStart).toLocaleString()} → ${new Date(windowEnd).toLocaleString()}`
      : null;

  return (
    <Stack spacing={1.25} sx={{ py: 0.25, minWidth: 0 }}>
      {rangeLabel && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.4 }}>
          Window: {rangeLabel}
        </Typography>
      )}
      <Stack direction="row" flexWrap="wrap" gap={0.75} alignItems="center">
        <Chip size="small" color="primary" variant="outlined" label={`${keystrokes} keystrokes`} />
        <Chip size="small" color="primary" variant="outlined" label={`${mouseClicks} mouse clicks`} />
        {Object.entries(byButton).map(([btn, n]) => (
          <Chip key={btn} size="small" variant="filled" label={`${btn}: ${n}`} sx={{ fontWeight: 600 }} />
        ))}
      </Stack>

      {launchRows.length > 0 && (
        <Box>
          <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ letterSpacing: "0.04em" }}>
            New processes
          </Typography>
          <Stack component="ul" sx={{ m: 0, mt: 0.5, pl: 2.25, listStyle: "disc" }}>
            {launchRows.map(([path, count]) => (
              <Typography component="li" key={path} variant="body2" sx={{ py: 0.15, wordBreak: "break-word" }}>
                <Tooltip title={path} placement="top-start" enterDelay={400}>
                  <Box component="span" sx={{ cursor: "default", borderBottom: "1px dotted", borderColor: "divider" }}>
                    {shortenAppKey(path)}
                  </Box>
                </Tooltip>
                <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 0.75 }}>
                  ×{count}
                </Typography>
              </Typography>
            ))}
          </Stack>
        </Box>
      )}

      {focusRows.length > 0 && (
        <Box>
          <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ letterSpacing: "0.04em" }}>
            Focus time (this period)
          </Typography>
          <Stack spacing={0.35} sx={{ mt: 0.5 }}>
            {focusRows.map(([path, sec]) => (
              <Stack
                key={path}
                direction="row"
                alignItems="baseline"
                justifyContent="space-between"
                gap={1}
                sx={{ fontSize: 13 }}
              >
                <Tooltip title={path} placement="top-start" enterDelay={400}>
                  <Typography
                    variant="body2"
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      cursor: "default",
                    }}
                  >
                    {shortenAppKey(path)}
                  </Typography>
                </Tooltip>
                <Typography variant="body2" color="primary.main" fontWeight={700} sx={{ flexShrink: 0 }}>
                  {formatDurationSeconds(sec)}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Box>
      )}

      {launchRows.length === 0 && focusRows.length === 0 && keystrokes === 0 && mouseClicks === 0 && (
        <Typography variant="caption" color="text.secondary">
          No detailed metrics in this row.
        </Typography>
      )}
    </Stack>
  );
}

function GenericJsonPayload({ value }: { value: unknown }) {
  let text: string;
  try {
    text = JSON.stringify(value, null, 2);
  } catch {
    text = String(value);
  }
  return (
    <Box
      component="pre"
      sx={{
        m: 0,
        p: 1.25,
        bgcolor: "grey.50",
        borderRadius: 1,
        border: 1,
        borderColor: "divider",
        fontSize: 12,
        maxHeight: 220,
        overflow: "auto",
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        lineHeight: 1.45,
      }}
    >
      {text}
    </Box>
  );
}

export function AgentActivityPayload({
  type,
  payload,
  startedAt,
  endedAt,
}: {
  type: string;
  payload: unknown;
  startedAt?: string | null;
  endedAt?: string | null;
}) {
  if (payload == null) {
    return (
      <Typography variant="body2" color="text.secondary">
        —
      </Typography>
    );
  }

  if (type === "stats_window" && isStatsWindowPayload(payload)) {
    return <StatsWindowView data={payload} windowStart={startedAt} windowEnd={endedAt} />;
  }

  if (type === "shift_state" && isRecord(payload)) {
    return (
      <Stack spacing={0.75}>
        {Object.entries(payload).map(([k, v]) => (
          <Stack key={k} direction="row" gap={1.5} alignItems="baseline" flexWrap="wrap">
            <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: "capitalize" }}>
              {k.replace(/_/g, " ")}
            </Typography>
            <Typography variant="body2" sx={{ wordBreak: "break-word" }}>
              {typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)}
            </Typography>
          </Stack>
        ))}
      </Stack>
    );
  }

  return <GenericJsonPayload value={payload} />;
}
