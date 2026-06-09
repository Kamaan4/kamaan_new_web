/**
 * registerKamaanTool — a thin wrapper over McpServer.registerTool that bakes in
 * this project's conventions:
 *
 *  - A `response_format` param (markdown | json) on every tool.
 *  - Risk tiers mapped to MCP annotations:
 *      read → readOnlyHint                 (safe, runs freely)
 *      low  → write, non-destructive       (runs freely)
 *      high → outward / irreversible       (CONFIRM-GATED: requires confirm=true)
 *  - Consistent error handling + response formatting.
 *
 * High-risk gating is structural, not advisory: a high-risk tool called without
 * `confirm: true` performs NO action and instead returns a preview of what it
 * would do, so the model must surface it to the user and re-call deliberately.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z, type ZodRawShape } from "zod";
import { apiRequest, describeError, type RequestOptions } from "./apiClient.js";
import { formatResult, ResponseFormat } from "./format.js";

export type RiskTier = "read" | "low" | "high";

const responseFormatField = {
  response_format: z
    .nativeEnum(ResponseFormat)
    .default(ResponseFormat.MARKDOWN)
    .describe("Output format: 'markdown' (human-readable, default) or 'json' (full structured data)."),
};

const confirmField = {
  confirm: z
    .boolean()
    .default(false)
    .describe(
      "Required for this outward/irreversible action. Leave false to preview what would happen; " +
        "set true to actually perform it.",
    ),
};

/** Re-exported so tool handlers can call the API directly. */
export { apiRequest };
export type { RequestOptions };

export interface KamaanToolDef<S extends ZodRawShape> {
  name: string;
  title: string;
  description: string;
  inputSchema: S;
  risk: RiskTier;
  /** What this action does, used in the high-risk preview message. */
  previewLabel?: string;
  /**
   * Handler returns the raw data to format. `args` includes the validated
   * input plus `response_format` and (for high-risk) `confirm`.
   */
  handler: (args: Record<string, unknown>) => Promise<unknown>;
}

export function registerKamaanTool<S extends ZodRawShape>(
  server: McpServer,
  def: KamaanToolDef<S>,
): void {
  const isHigh = def.risk === "high";
  const isRead = def.risk === "read";

  const shape: ZodRawShape = {
    ...def.inputSchema,
    ...responseFormatField,
    ...(isHigh ? confirmField : {}),
  };

  server.registerTool(
    def.name,
    {
      title: def.title,
      description: def.description,
      inputSchema: shape,
      annotations: {
        readOnlyHint: isRead,
        destructiveHint: isHigh,
        idempotentHint: isRead,
        openWorldHint: true,
      },
    },
    async (args: Record<string, unknown>) => {
      try {
        if (isHigh && args.confirm !== true) {
          const label = def.previewLabel || def.title;
          const preview = {
            action: def.name,
            status: "NOT EXECUTED — confirmation required",
            description: `This is a high-risk (outward/irreversible) action: ${label}.`,
            arguments: stripMeta(args),
            next_step: `Confirm with the user, then call ${def.name} again with confirm=true.`,
          };
          return {
            content: [{ type: "text", text: JSON.stringify(preview, null, 2) }],
            structuredContent: { result: preview },
          };
        }

        const format = (args.response_format as ResponseFormat) ?? ResponseFormat.MARKDOWN;
        const data = await def.handler(args);
        const { text, structured } = formatResult(data, format);
        return {
          content: [{ type: "text", text }],
          structuredContent: structured,
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: describeError(error) }],
          isError: true,
        };
      }
    },
  );
}

/** Drop framework-only fields from an args object for clean previews. */
function stripMeta(args: Record<string, unknown>): Record<string, unknown> {
  const { response_format: _f, confirm: _c, ...rest } = args;
  return rest;
}
