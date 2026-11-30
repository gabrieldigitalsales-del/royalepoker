import React from "react";

type Suit = "s" | "h" | "d" | "c";

/**
 * Poker Royale: a single scalable SVG face for EVERY card in the game.
 * The rank is anchored in the upper-left corner and ONE large suit is centered
 * in the remaining area. SVG paths remain sharp in board/hand/showdown/replay.
 *
 * No separate mini-suit, second rank, pseudo-element or watermark.
 */
function SuitShape({ suit }: { suit: Suit }) {
  switch (suit) {
    case "h":
      return <path d="M12 22 2.55 12.4C-3.6 5.9 4.2-1 10 4.15L12 6.2l2-2.05C19.8-1 27.6 5.9 21.45 12.4Z" />;
    case "d":
      return <path d="M12 0 23.25 12 12 24 0.75 12Z" />;
    case "c":
      return <g><circle cx="12" cy="6.4" r="5.5"/><circle cx="6.3" cy="14.1" r="5.5"/><circle cx="17.7" cy="14.1" r="5.5"/><path d="M10 13.2h4v7.2h3.3V23H6.7v-2.6H10Z"/></g>;
    default:
      return <path d="M12 0C8.4 5.7 1.3 9.4 1.3 14.9c0 4 2.8 6.1 6.1 6.1 1.7 0 3.1-.7 4-2l-.65 2.8H7.7V24h8.6v-2.2h-3.15L12.5 19c.9 1.3 2.3 2 4 2 3.3 0 6.2-2.1 6.2-6.1C22.7 9.4 15.6 5.7 12 0Z" />;
  }
}

export function FlatCardArtwork({ rank, suit, showdown = false }: {
  rank: string;
  suit: string;
  showdown?: boolean;
}) {
  const resolved: Suit = suit === "h" || suit === "d" || suit === "c" ? suit : "s";
  const displayRank = String(rank).toUpperCase();
  return (
    <svg
      className={showdown ? "royal-reveal-card__art" : "royale-card-face-art"}
      viewBox="0 0 70 96"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`${displayRank} ${resolved}`}
      focusable="false"
      data-flat-card="reference-v3"
      data-unified-card-face="true"
      data-card-art-revision="v4-large-suit"
    >
      <text
        className={showdown ? "royal-reveal-card__rank" : "royale-card-vector-rank"}
        x="7" y="28" textAnchor="start"
      >{displayRank}</text>
      <g
        className={showdown ? "royal-reveal-card__suit" : "royale-card-vector-suit"}
        transform="translate(11 35) scale(2)"
      >
        <SuitShape suit={resolved} />
      </g>
    </svg>
  );
}
