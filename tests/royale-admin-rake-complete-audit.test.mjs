import test from "node:test";
import assert from "node:assert/strict";
import { rakeAuditReport } from "../server/cash-updates.mjs";
import { takeRake } from "../server/progression.mjs";
import { readFileSync } from "node:fs";

function hand(n,{rake=0,rate=3,tour=false,name="Mesa",player="Jogador"}={}){
  return {
    id:"hand-"+n,room:"room-1",name,number:n,game:"texas",ended:1000+n,
    tour:tour?"torneio":null,rakePercent:rate,
    players:[{id:"p"+n,name:player},{id:"other",name:"Outro"}],
    frames:[{finished:true,payouts:[100-rake,0],rake,rakeShares:[rake,0],
      grossPot:100,rakePercent:rate}],
  };
}
test("rake de 3% é aplicado de fato, calculado sobre o total e preserva fichas",()=>{
 const frame={payouts:[700,300],stacks:[900,500],awards:[]};
 const initial=frame.stacks.reduce((a,b)=>a+b,0);
 assert.equal(takeRake(frame,3),30);
 assert.equal(frame.rakePercent,3);
 assert.equal(frame.grossPot,1000);
 assert.equal(frame.payouts.reduce((a,b)=>a+b,0),970);
 assert.equal(frame.rakeShares.reduce((a,b)=>a+b,0),30);
 assert.equal(frame.stacks.reduce((a,b)=>a+b,0),initial-30);
});
test("audit covers ALL archived hands, including hands with zero rake and tournaments",()=>{
 const data=Object.fromEntries(Array.from({length:125},(_,i)=>[String(i),hand(i+1,{
   rake:i%3===0?3:0,tour:i%7===0,player:i===124?"Delex":"Pessoa"
 })]));
 const a=rakeAuditReport(data,{page:1,pageSize:20});
 assert.equal(a.total,125);
 assert.equal(a.pages,7);
 assert.equal(a.hands.length,20);
 assert.equal(a.hands[0].number,125);
 assert.equal(a.hands[0].players[0].name,"Delex");
 assert.equal(a.allArchivedHands,125);
 const last=rakeAuditReport(data,{page:7,pageSize:20});
 assert.equal(last.hands.length,5);
 const search=rakeAuditReport(data,{search:"Delex"});
 assert.deepEqual(search.hands.map(h=>h.number),[125]);
 const charged=rakeAuditReport(data,{onlyCharged:true,pageSize:50});
 assert.equal(charged.total,42);
 assert.equal(charged.hands.every(h=>h.fee>0),true);
 assert.equal(rakeAuditReport(data,{search:"NAO-EXISTE"}).total,0);
});
test("admin dashboard remains protected; community cards use the approved artwork",()=>{
 const backend=readFileSync(new URL("../server/start.mjs",import.meta.url),"utf8");
 const page=readFileSync(new URL("../src/Club.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../src/royale-approved-community-deck.css",import.meta.url),"utf8");
 const main=readFileSync(new URL("../src/main.tsx",import.meta.url),"utf8");
 assert.match(backend,/adminCommands = new Set\(\["admin","globalRake"/);
 assert.match(backend,/check\(u.admin, "Sem permissão."\);\s*return \{\s*percent:/);
 assert.match(backend,/rakeAuditReport\(d.hands/);
 assert.match(page,/Auditoria completa, mão por mão/);
 assert.match(page,/Somente mãos com rake/);
 assert.match(css,/royale-boards-3/);
 assert.match(css,/same face, thin gold outline/);
 assert.match(main,/import "\.\/royale-approved-community-deck.css"/);
});

test("one clear vector suit per card with no duplicated corner suit",()=>{
 const art=readFileSync(new URL("../src/FlatCardArtwork.tsx",import.meta.url),"utf8");
 assert.match(art,/data-flat-card="reference-v3"/);
 assert.equal((art.match(/<SuitShape suit=\{resolved\}\s*\/>/g)||[]).length,1);
 assert.doesNotMatch(art,/className="flat-card-corner-suit"/);
 assert.match(art,/transform="translate\(15 36\) scale\(1\.7\)"/);
});

test("community boards and hero hand use identical card face and artwork, with geometry-only runout differences",()=>{
 const board=readFileSync(new URL("../src/PortraitBoard.tsx",import.meta.url),"utf8");
 const art=readFileSync(new URL("../src/FlatCardArtwork.tsx",import.meta.url),"utf8");
 const style=readFileSync(new URL("../src/royale-approved-community-deck.css",import.meta.url),"utf8");
 assert.match(board,/<Card c=\{card\} \/>/);
 assert.match(art,/data-flat-card="reference-v3"/);
 assert.equal((art.match(/<SuitShape suit=\{resolved\}\s*\/>/g)||[]).length,1);
 assert.doesNotMatch(style,/\.royale-board-row[^}]*\.royale-card-vector-rank\s*\{/);
 assert.doesNotMatch(style,/\.royale-board-row[^}]*\.royale-card-vector-suit\s*\{/);
 assert.match(style,/same face, thin gold outline/i);
});

test("ALL card contexts share the same vector face and last-imported visual contract",()=>{
 const read=(p)=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
 const art=read("FlatCardArtwork.tsx");
 const ui=read("ui.tsx");
 const reveal=read("RoyalShowdownCard.tsx");
 const board=read("PortraitBoard.tsx");
 const table=read("Table.tsx");
 const deck=read("royale-unified-card-system.css");
 const main=read("main.tsx");
 assert.match(art,/data-unified-card-face="true"/);
 assert.equal((art.match(/<SuitShape suit=\{resolved\}/g)||[]).length,1);
 assert.match(ui,/data-royale-face=\{c \? "unified-v3"/);
 assert.match(reveal,/data-royale-face="unified-v3"/);
 assert.match(board,/className="royale-run-score-card" data-royale-face="unified-v3"/);
 assert.match(table,/visible \? <Card c=\{c\} \/>/);
 for(const selector of [".royale-board-row",".royale-history-mini-cards",".royale-replay-mini-card",".royale-run-score-card",".royal-reveal-card"]){
   assert.ok(deck.includes(selector),selector+" not included in common face style");
 }
 assert.match(deck,/stroke:none!important/);
 assert.match(deck,/\.winning-card[^}]*\.card\[data-royale-face="unified-v3"\]/);
 assert.ok(main.lastIndexOf("royale-unified-card-system.css") > main.lastIndexOf("royale-approved-community-deck.css"));
 assert.ok(main.lastIndexOf("royale-unified-card-system.css") > main.lastIndexOf("royale-flat-reference-cards.css"));
});
