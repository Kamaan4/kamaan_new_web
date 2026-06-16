import React from "react";

const clients = [
  "Interior Moderna",
  "Ebb N Flow",
  "Maraya Rituals",
  "Bright Energy",
  "JoJo Modern Pets",
  "Lilium Star",
  "Helvetic Padel Series",
  "SHAAL",
  "AWL",
  "Crest Home Buyers",
  "LIORE",
  "NOIR BEAN",
];

/** Repeat the list so one loop is always wider than the viewport (no red gap on large screens). */
const MARQUEE_SEQUENCE_REPEATS = 4;

function expandMarqueeSequence(items: string[]): string[] {
  return Array.from({ length: MARQUEE_SEQUENCE_REPEATS }, () => items).flat();
}

function buildItems(list: string[], prefix: string) {
  const nodes: React.ReactNode[] = [];
  list.forEach((item, i) => {
    nodes.push(<span key={`${prefix}-item-${i}`}>{item}</span>);
    nodes.push(
      <span key={`${prefix}-dot-${i}`} className="dot">
        ·
      </span>
    );
  });
  return nodes;
}

function MarqueeTrack({ items, prefix }: { items: string[]; prefix: string }) {
  const sequence = expandMarqueeSequence(items);
  return (
    <div className="marquee-track">
      <div className="marquee-group">{buildItems(sequence, `${prefix}-a`)}</div>
      <div className="marquee-group" aria-hidden="true">
        {buildItems(sequence, `${prefix}-b`)}
      </div>
    </div>
  );
}

type MarqueeProps = { variant?: "alt" };

export default function Marquee({ variant }: MarqueeProps) {
  if (variant === "alt") {
    const words = Array(12).fill("About me");
    return (
      <div className="marquee-alt">
        <MarqueeTrack items={words} prefix="alt" />
      </div>
    );
  }

  return (
    <div className="marquee-wrap">
      <MarqueeTrack items={clients} prefix="clients" />
    </div>
  );
}
