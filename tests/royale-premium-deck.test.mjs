import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("One SVG card face draws a rank and exactly one vector suit", () => {
  const ui = read("../src/ui.tsx");
  const artwork = read("../src/FlatCardArtwork.tsx");
  const face = ui.slice(ui.indexOf("{c ? ("), ui.indexOf(") : (", ui.indexOf("{c ? (")));
  assert.match(face, /<FlatCardArtwork rank=\{value\} suit=\{c\[1\]\}/);
  assert.doesNotMatch(face, /<strong|card-emblem|<i>/);
  assert.match(artwork, /className=\{showdown \? "royal-reveal-card__suit" : "royale-card-vector-suit"\}/);
  assert.match(artwork, /<SuitShape suit=\{resolved\}/);
  for (const suit of ['"h"', '"d"', '"c"']) assert.ok(artwork.includes(suit));
  assert.match(artwork, /viewBox="0 0 70 96"/);
  assert.match(ui, /data-royale-face=\{c \? "unified-v3" : undefined\}/);
});

test("One vector artwork serves player hand, community, history and showdown", () => {
  const source = read("../src/PortraitBoard.tsx");
  const reveal = read("../src/RoyalShowdownCard.tsx");
  const table = read("../src/Table.tsx");
  const ui = read("../src/ui.tsx");
  assert.match(source, /<Card c=\{card\}/);
  assert.match(source, /<RoyalShowdownCard card=\{card\}/);
  assert.match(reveal, /<FlatCardArtwork rank=\{rank\} suit=\{suit\} showdown/);
  assert.match(table, /royale-history-mini-cards/);
  assert.match(ui, /<FlatCardArtwork rank=\{value\} suit=\{c\[1\]\}/);
});

test("Card skin retains approved choices, one large suit and victory border", () => {
  const ui = read("../src/ui.tsx");
  const css = read("../src/royale-unified-card-system.css");
  const artwork = read("../src/FlatCardArtwork.tsx");
  const ceremony = read("../src/royale-showdown-ceremony.css");
  for (const mode of ["vivid", "ivory", "classic", "night", "royale"])
    assert.ok(ui.includes('["' + mode + '",'), "Missing appearance " + mode);
  assert.match(css, /\.winning-card/);
  assert.match(css, /#d6ad59/);
  assert.match(artwork, /scale\(2\)/);
  assert.match(ceremony, /royale-ceremony-card-land/);
});

test("Original golden card back is local and is not a remote image", () => {
  const svg = read("../public/royale-card-back.svg");
  assert.match(svg, /viewBox="0 0 320 448"/);
  assert.match(svg, /#63263c/);
  assert.match(svg, /ROYALE/);
  assert.doesNotMatch(svg, /<image\b|href="https?:/);
});

test("Royal Wallet route and access to lobby are registered", () => {
  const main = read("../src/main.tsx");
  assert.match(main, /<Route path="\/carteira" element=\{<RoyalWallet \/>\} \/>/);
  assert.match(main, /\["\/carteira", "Carteira", Coins\]/);
  assert.match(main, /<Route path="\/mesa\/:id" element=\{<Table \/>\} \/>/);
});
