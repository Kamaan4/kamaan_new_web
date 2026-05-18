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

type MarqueeProps = { variant?: "alt" };

export default function Marquee({ variant }: MarqueeProps) {
  if (variant === "alt") {
    const words = Array(12).fill("About me");
    return (
      <div className="marquee-alt">
        <div className="marquee-track">
          {buildItems(words, "a")}
          {buildItems(words, "b")}
          {buildItems(words, "c")}
        </div>
      </div>
    );
  }

  return (
    <div className="marquee-wrap">
      <div className="marquee-track">
        {buildItems(clients, "a")}
        {buildItems(clients, "b")}
        {buildItems(clients, "c")}
      </div>
    </div>
  );
}
