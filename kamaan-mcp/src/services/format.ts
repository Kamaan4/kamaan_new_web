/** Response formatting + truncation helpers shared by all tools. */

import { CHARACTER_LIMIT } from "../constants.js";

export enum ResponseFormat {
  MARKDOWN = "markdown",
  JSON = "json",
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** One-line summary of a value for markdown lists. */
function inlineValue(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `[${v.length} item(s)]`;
  if (isPlainObject(v)) {
    // Prefer a human-friendly label if present.
    const label = v.name ?? v.title ?? v.displayName ?? v.email ?? v.id;
    return label !== undefined ? String(label) : "{…}";
  }
  return String(v);
}

function renderObjectMarkdown(obj: Record<string, unknown>): string {
  return Object.entries(obj)
    .map(([k, v]) => `- **${k}**: ${inlineValue(v)}`)
    .join("\n");
}

/** Generic markdown rendering — works for any API shape without per-tool code. */
function toMarkdown(data: unknown): string {
  if (Array.isArray(data)) {
    if (data.length === 0) return "_No results._";
    const lines = [`Found ${data.length} item(s):`, ""];
    data.forEach((item, i) => {
      if (isPlainObject(item)) {
        const label = inlineValue(item);
        lines.push(`### ${i + 1}. ${label}`);
        lines.push(renderObjectMarkdown(item));
      } else {
        lines.push(`${i + 1}. ${inlineValue(item)}`);
      }
      lines.push("");
    });
    return lines.join("\n");
  }
  if (isPlainObject(data)) return renderObjectMarkdown(data);
  return inlineValue(data);
}

export interface FormattedResult {
  text: string;
  structured: { result: unknown; truncated?: boolean; truncation_message?: string };
}

/**
 * Format API data for a tool response. Returns text (markdown or JSON) plus a
 * structured payload, truncating oversized arrays with a clear message.
 */
export function formatResult(data: unknown, format: ResponseFormat): FormattedResult {
  let working = data;
  let truncated = false;
  let truncation_message: string | undefined;

  let text = format === ResponseFormat.JSON ? JSON.stringify(working, null, 2) : toMarkdown(working);

  if (text.length > CHARACTER_LIMIT && Array.isArray(working)) {
    const keep = Math.max(1, Math.floor(working.length / 2));
    const kept = working.slice(0, keep);
    truncated = true;
    truncation_message =
      `Response truncated from ${working.length} to ${keep} items (over ${CHARACTER_LIMIT} chars). ` +
      `Add filters or use pagination to narrow results.`;
    working = kept;
    text =
      (format === ResponseFormat.JSON ? JSON.stringify(kept, null, 2) : toMarkdown(kept)) +
      `\n\n> ${truncation_message}`;
  }

  return {
    text,
    structured: { result: working, ...(truncated ? { truncated, truncation_message } : {}) },
  };
}
