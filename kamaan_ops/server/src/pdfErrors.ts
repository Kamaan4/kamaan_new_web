import { describePdfEngineError } from "./pdfChromium.js";

export function pdfFailureResponse(err: unknown): { message: string; detail?: string } {
  const detail = describePdfEngineError(err);
  console.error("[pdf]", err);
  return {
    message: "Failed to generate PDF",
    detail,
  };
}
