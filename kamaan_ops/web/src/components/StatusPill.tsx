import React from "react";
import { Tag, type Tone } from "./ember";

/**
 * Shared status vocabulary across Billing screens (Invoices, Quotes, Client status).
 * Kept to a small palette on purpose — more tones than this reads as noise, not signal.
 * Drawn as an Ember tag: mint = good, sky = in progress, orange = needs action, gold = partial.
 */
export type StatusPillTone = "neutral" | "blue" | "green" | "red" | "amber";

const TONE_MAP: Record<StatusPillTone, Tone> = {
  neutral: "mute",
  blue: "info",
  green: "up",
  red: "dn",
  amber: "gold",
};

export function StatusPill({ label, tone }: { label: string; tone: StatusPillTone }) {
  return <Tag tone={TONE_MAP[tone]}>{label}</Tag>;
}
