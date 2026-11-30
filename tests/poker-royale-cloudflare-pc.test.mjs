import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("Windows local launcher only serves Poker Royale on localhost and keeps its data isolated",()=>{
  const ps=read("scripts/poker-royale-windows.ps1");
  assert.match(ps,/POKER ROYALE - PC \+ CLOUDFLARE/);
  assert.match(ps,/\$env:HOST="127\.0\.0\.1"/);
  assert.match(ps,/\$env:PORT="4190"/);
  assert.match(ps,/poker-royale-pc\.sqlite/);
  assert.match(ps,/server\/start\.mjs/);
  assert.match(ps,/http:\/\/127\.0\.0\.1:4190\/health/);
  assert.match(ps,/tunnel --url http:\/\/127\.0\.0\.1:4190/);
  assert.doesNotMatch(ps,/giftexcellence\.com\.br/i);
  assert.doesNotMatch(ps,/tunnel\s+run\s+--token/);
  assert.doesNotMatch(ps,/Stop-Process\s+-Name|taskkill\s+\/IM/i);
});

test("One-click entry and isolated dedicated Cloudflare instructions",()=>{
  const bat=read("scripts/INICIAR-POKER-ROYALE.cmd");
  const guide=read("docs/HOSPEDAGEM-CLOUDFLARE-PC.md");
  assert.match(bat,/poker-royale-windows\.ps1/);
  assert.match(guide,/poker-royale-pc/);
  assert.match(guide,/trycloudflare\.com/);
  assert.match(guide,/pokeroyale_private/);
  assert.match(guide,/n[aã]o ser[aá] usado nem modificado/i);
  assert.match(read(".gitignore"),/data\//);
  assert.match(read(".gitignore"),/\.env/);
});
