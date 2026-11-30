// Real browser smoke/audit for the current Poker Royale UI, replacing the
// obsolete server/local.mjs test. Uses an isolated temporary database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const temporary = mkdtempSync(join(tmpdir(), "royale-browser-audit-"));
const port = Number(process.env.TEST_PORT || 0) || (42000 + Math.floor(Math.random()*5000));
const base = "http://127.0.0.1:" + port;
const server = spawn(process.execPath, ["server/start.mjs"], {
  env: { ...process.env, HOST:"127.0.0.1", PORT:String(port),
    DATA_FILE:join(temporary,"data.sqlite"),
    DATABASE_URL:"", SUPABASE_URL:"", SUPABASE_ANON_KEY:"",
    ADMIN_EMAIL:"browser-owner@example.test" },
  stdio:["ignore","pipe","pipe"],
});
let stderr = "";
server.stderr.on("data", data=>{stderr += data.toString().slice(0,6000)});
let browser;
const errors=[];
async function request(cmd, token="", extra={}) {
  const r = await fetch(base+"/api",{method:"POST",headers:{"Content-Type":"application/json",
      Authorization:"Bearer "+token},body:JSON.stringify({cmd,...extra})});
  const data=await r.json();
  if(!r.ok) throw Error(cmd+": "+(data.error||r.status));
  return data;
}
async function ready() {
  for(let i=0;i<130;i++) {
    if(server.exitCode!==null)throw Error("Server exited: "+stderr);
    try { const res=await fetch(base+"/health");if(res.ok)return; } catch{}
    await new Promise(r=>setTimeout(r,90));
  }
  throw Error("Local Poker Royale server not ready: "+stderr);
}
async function openRoom(token, viewport, label, roomId, expectedCards=2) {
  const context=await browser.newContext({viewport, deviceScaleFactor:1,locale:"pt-BR"});
  await context.addInitScript(value=>localStorage.setItem("mesaToken",value),token);
  const page=await context.newPage();
  page.on("pageerror",err=>errors.push(label+": "+err.message));
  await page.goto(base+"/mesa/"+roomId,{waitUntil:"domcontentloaded"});
  await page.locator(".portrait-table").waitFor({timeout:20000});
  await page.locator(".player-hand .card[data-royale-card='face']").first().waitFor({timeout:15000});
  await page.waitForTimeout(450);
  const cards=await page.locator(".player-hand .card[data-royale-card='face']").count();
  assert.equal(cards,expectedCards,label+" must show "+expectedCards+" cards");
  const cardInfo=await page.locator(".player-hand .card[data-royale-card='face']").evaluateAll(elements=>
    elements.map(card=>{
      const rank=card.querySelector("svg .royale-card-vector-rank");
      const suit=card.querySelector("svg .royale-card-vector-suit");
      const svg=card.querySelector("svg.royale-card-face-art");
      const cardBox=card.getBoundingClientRect();
      const rankBox=rank?.getBoundingClientRect();
      const suitBox=suit?.getBoundingClientRect();
      const display=svg && getComputedStyle(svg).display;
      return {rank:rank?.textContent,suit:card.getAttribute("data-suit"),suitVector:!!suit?.querySelector("path,circle"),
        width:cardBox.width,height:cardBox.height,display,
        rankInside:!!rankBox&&rankBox.width>0&&rankBox.left>=cardBox.left-2&&rankBox.right<=cardBox.right+2
          &&rankBox.top>=cardBox.top-2&&rankBox.bottom<=cardBox.bottom+2,
        suitInside:!!suitBox&&suitBox.width>0&&suitBox.left>=cardBox.left-2&&suitBox.right<=cardBox.right+2
          &&suitBox.top>=cardBox.top-2&&suitBox.bottom<=cardBox.bottom+2,
        hiddenFallback:!card.querySelector(":scope > strong, :scope > .card-emblem"),
      };
    }));
  for(const card of cardInfo) {
    assert.match(card.rank,/^(?:[2-9]|10|[AJQK])$/,JSON.stringify(card));
    assert.match(card.suit,/^[shdc]$/,JSON.stringify(card));
    assert.ok(card.suitVector,label+" SVG suit has no visible vector geometry: "+JSON.stringify(card));
    assert.ok(card.width >= 28 && card.height >= 38,label+" card must not collapse: "+JSON.stringify(card));
    assert.equal(card.display,"block",label+" SVG face displayed");
    assert.ok(card.rankInside,label+" rank not clipped: "+JSON.stringify(card));
    assert.ok(card.suitInside,label+" suit not clipped: "+JSON.stringify(card));
    assert.ok(card.hiddenFallback,label+" legacy duplicate rank/suit nodes removed");
  }
  if (viewport.width <= 800) {
    const mobile=await page.evaluate(()=>{
      const root=document.querySelector(".studio");
      const stage=root?.querySelector(".table-stage");
      const table=stage?.querySelector(".portrait-table");
      const top=root?.querySelector(".studio-top");
      const consoleBox=root?.querySelector(".console");
      const bounds=root?.getBoundingClientRect();
      return {
        height:bounds?.height,
        viewportHeight:window.innerHeight,
        width:bounds?.width,
        viewportWidth:window.innerWidth,
        scrollWidth:document.documentElement.scrollWidth,
        scrollHeight:document.documentElement.scrollHeight,
        touch:getComputedStyle(root).touchAction,
        tableTouch:table?getComputedStyle(table).touchAction:null,
        headerVisible:!!top && top.getBoundingClientRect().top >= -1,
        consoleVisible:!!consoleBox && consoleBox.getBoundingClientRect().bottom <= window.innerHeight+2,
      };
    });
    assert.equal(mobile.touch,"none",label+" stage must not pan on touch: "+JSON.stringify(mobile));
    assert.equal(mobile.tableTouch,"none",label+" playing felt must not pan on touch: "+JSON.stringify(mobile));
    assert.ok(mobile.scrollWidth <= mobile.viewportWidth+2,label+" horizontal bounce forbidden: "+JSON.stringify(mobile));
    assert.ok(mobile.scrollHeight <= mobile.viewportHeight+2,label+" vertical bounce forbidden: "+JSON.stringify(mobile));
    assert.ok(mobile.headerVisible && mobile.consoleVisible,label+" controls must remain inside screen: "+JSON.stringify(mobile));
  }
  const screenshot=join("artifacts","royale-"+label+".png");
  await page.screenshot({path:screenshot,fullPage:true,animations:"disabled"});
  return {page,context,cards,cardInfo};
}
try {
  mkdirSync("artifacts",{recursive:true});
  await ready();
  const a=await request("register","",{name:"Visual Owner",email:"browser-owner@example.test",password:"password12345"});
  const b=await request("register","",{name:"Visual Opponent",email:"browser-opponent@example.test",password:"password12345"});
  const room=await request("create",a.token,{name:"Visual Audit",game:"texas",blind:10,buy:100,capacity:2,seconds:30});
  await request("sit",b.token,{room:room.id,position:1,amount:150});
  const state=await request("room",a.token,{room:room.id});
  assert.equal(state.seats.length,2,"Both players seated");
  await request("deal",a.token,{room:room.id});
  browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const views=[];
  for(const [label,token,viewport] of [
    ["mobile-360",a.token,{width:360,height:740}],
    ["mobile-390",b.token,{width:390,height:844}],
    ["desktop-1366",a.token,{width:1366,height:768}],
    ["tablet-768",b.token,{width:768,height:1024}],
    ["landscape-844",a.token,{width:844,height:390}],
    ["desktop-1920",a.token,{width:1920,height:1080}],
  ]) views.push(await openRoom(token,viewport,label,room.id));
  // Full-table stress: all nine physical positions must be occupied and
  // visible on a real phone/desktop, without compromising card rendering.
  const full=await request("create",a.token,{
    name:"Nine Player Visual Audit",game:"texas",blind:10,
    buy:100,capacity:9,seconds:30
  });
  for(let i=1;i<9;i++){
    const player=await request("register","",{
      name:"Audit Seat "+i,email:"audit-seat-"+i+"@example.test",
      password:"password12345"
    });
    await request("sit",player.token,{room:full.id,position:i,amount:150});
  }
  const fullState=await request("room",a.token,{room:full.id});
  assert.equal(fullState.seats.length,9,"Nine-player table fully occupied");
  await request("deal",a.token,{room:full.id});
  for(const [label,viewport] of [
    ["nine-mobile-390",{width:390,height:844}],
    ["nine-desktop-1366",{width:1366,height:768}]
  ]){
    const view=await openRoom(a.token,viewport,label,full.id);
    const locations=await view.page.locator(".portrait-seat[data-player-id]").evaluateAll(elements=>
      elements.map(el=>{
        const r=el.getBoundingClientRect();
        return {id:el.getAttribute("data-player-id"),x:r.left,y:r.top,right:r.right,
          bottom:r.bottom,width:r.width,height:r.height};
      })
    );
    assert.equal(locations.length,9,label+" must show all nine seats");
    for(const rect of locations){
      assert.ok(rect.width>20&&rect.height>20,label+" seat collapsed: "+JSON.stringify(rect));
      assert.ok(rect.right>0&&rect.x<viewport.width,
        label+" seat entirely offscreen: "+JSON.stringify(rect));
    }
    views.push(view);
  }
  // Gameplay geometry on all active breakpoints. The board and action dock
  // must stay within the usable viewport, including landscape phones.
  for(const v of views){
    const bounds=await v.page.evaluate(()=>{
      const r=(sel)=>{const el=document.querySelector(sel);if(!el)return null;const b=el.getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};
      return {table:r(".portrait-table"),board:r(".portrait-board"),hand:r(".player-hand"),dock:r(".studio .console"),
        viewport:{w:window.innerWidth,h:window.innerHeight}};
    });
    assert.ok(bounds.dock && bounds.dock.x>=-8 && bounds.dock.right<=bounds.viewport.w+8 &&
      bounds.dock.bottom<=bounds.viewport.h+8,"Action dock must fit screen: "+JSON.stringify(bounds));
    assert.ok(bounds.hand && bounds.hand.right>0 && bounds.hand.x<bounds.viewport.w,
      "Player hand must remain reachable: "+JSON.stringify(bounds));
  }
  // Visual regression for the original discrepancy: transplant the player's
  // exact rendered card into the board, compare final computed paint values.
  // The card renderer must be context-independent, not just share a filename.
  for (const v of views.slice(0,4)) {
    const comparison=await v.page.evaluate(()=>{
      const hero=document.querySelector(".player-hand .card[data-royale-face='unified-v3']");
      const board=document.querySelector(".portrait-table .portrait-board");
      if(!hero||!board) return null;
      const clone=hero.cloneNode(true);
      const holder=document.createElement("span");
      holder.className="community-reveal";
      holder.style.cssText="display:inline-block;position:relative;width:60px;height:83px;";
      board.appendChild(holder);
      holder.appendChild(clone);
      const paint=(el)=>({
        bg:getComputedStyle(el).backgroundColor,
        image:getComputedStyle(el).backgroundImage,
        rank:getComputedStyle(el.querySelector("svg text")).fontSize,
        ink:getComputedStyle(el.querySelector("svg text")).fill,
        symbol:getComputedStyle(el.querySelector("svg .royale-card-vector-suit path,svg .royale-card-vector-suit circle")).fill,
        stroke:getComputedStyle(el.querySelector("svg .royale-card-vector-suit path,svg .royale-card-vector-suit circle")).stroke,
        version:el.querySelector("svg")?.getAttribute("data-flat-card"),
        suitSymbols:el.querySelectorAll("svg .royale-card-vector-suit").length
      });
      const result={hero:paint(hero),board:paint(clone)};
      holder.remove();
      return result;
    });
    assert.ok(comparison,"Player hand and board both must exist");
    assert.deepEqual(comparison.board,comparison.hero,
      "Community card must have the exact same face as player hand: "+JSON.stringify(comparison));
    assert.equal(comparison.board.version,"reference-v3");
    assert.equal(comparison.board.suitSymbols,1);
  }
  // Real session scoreboard must fit in both the narrow bottom sheet and
  // centered desktop dialog, independent of the live end-of-hand result.
  for (const v of views) {
    const viewport=v.page.viewportSize();
    const label="score-"+viewport.width;
    await v.page.locator(".balances-toggle").click({force:true});
    await v.page.locator("dialog.balances-sheet[open]").waitFor({timeout:5000});
    const shape=await v.page.locator("dialog.balances-sheet").evaluate(el=>{
      const rect=el.getBoundingClientRect();
      const modal=el.querySelector(".modal");
      return {
        left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,
        width:rect.width,height:rect.height,
        overflow:getComputedStyle(modal).overflowY,
        computedWidth:getComputedStyle(el).width,
        computedMinWidth:getComputedStyle(el).minWidth,
        computedMaxWidth:getComputedStyle(el).maxWidth,
        computedTransform:getComputedStyle(el).transform,
        computedPosition:getComputedStyle(el).position,
        offsetWidth:el.offsetWidth,
        modalWidth:modal.getBoundingClientRect().width,
        summaryCount:el.querySelectorAll(".balances-list summary").length,
      };
    });
    assert.ok(shape.left>=-2 && shape.right<=viewport.width+2,label+" scoreboard width fits: "+JSON.stringify(shape));
    assert.ok(shape.width >= Math.min(viewport.width*0.82,480),
      label+" scoreboard must NOT collapse into a narrow vertical strip: "+JSON.stringify(shape));
    assert.ok(shape.top>=-2 && shape.bottom<=viewport.height+2,label+" scoreboard height fits: "+JSON.stringify(shape));
    assert.ok(shape.summaryCount>=2,label+" online player scores rendered: "+JSON.stringify(shape));
    if(viewport.width<=800){
      assert.ok(shape.bottom>=viewport.height-3,label+" scoreboard anchored to bottom: "+JSON.stringify(shape));
    }
    await v.page.screenshot({path:join("artifacts","royale-"+label+".png"),animations:"disabled"});
    await v.page.getByRole("button",{name:"Fechar",exact:true}).last().click();
  }
  // The lobby uses an independent scrolling page and a bottom dock.
  // Mobile Safari previously let the tabs scroll away, or placed them
  // beyond the visible viewport after dynamic browser-bar changes.
  for(const width of [360,390]){
    const ctx=await browser.newContext({viewport:{width,height:740},deviceScaleFactor:1,locale:"pt-BR"});
    await ctx.addInitScript(token=>localStorage.setItem("mesaToken",token),a.token);
    const page=await ctx.newPage();
    page.on("pageerror",err=>errors.push("lobby-"+width+": "+err.message));
    await page.goto(base+"/",{waitUntil:"domcontentloaded"});
    await page.locator(".lobby-app-nav").waitFor({timeout:18000});
    const state=await page.evaluate(()=>{
      const nav=document.querySelector(".lobby-app-nav");
      const scroll=document.querySelector(".lobby-shell .page");
      const box=nav.getBoundingClientRect();
      return {bottom:box.bottom,windowHeight:window.innerHeight,
        left:box.left,right:box.right,windowWidth:window.innerWidth,
        scrollable:scroll.scrollHeight>scroll.clientHeight,
        navParent:nav.parentElement?.className,
        navPosition:getComputedStyle(nav).position};
    });
    assert.ok(state.bottom <= state.windowHeight+2 &&
      state.bottom >= state.windowHeight-25,"Lobby bottom nav in viewport: "+JSON.stringify(state));
    assert.ok(state.left>=-1 && state.right<=state.windowWidth+2,
      "Lobby bottom nav within horizontal viewport: "+JSON.stringify(state));
    await page.locator(".lobby-shell .page").evaluate(el=>el.scrollTop=el.scrollHeight);
    const bottom=await page.locator(".lobby-app-nav").evaluate(el=>el.getBoundingClientRect().bottom);
    assert.ok(Math.abs(bottom-state.bottom)<2,
      "Lobby bottom nav must not move while scrolling page: "+state.bottom+" vs "+bottom);
    await page.screenshot({path:join("artifacts","royale-lobby-"+width+".png"),fullPage:true,animations:"disabled"});
    await ctx.close();
  }
  // Real game screens for the variants prone to hidden symbols on phones.
  for (const [game,expectedCards] of [["watermelon",4],["om5db",5],["om7",7]]) {
    const fresh=await request("create",a.token,{name:"Browser "+game,
      game,blind:10,buy:100,capacity:2,seconds:30});
    await request("sit",b.token,{room:fresh.id,position:1,amount:150});
    await request("deal",a.token,{room:fresh.id});
    views.push(await openRoom(a.token,{width:360,height:740},
      game+"-mobile-360",fresh.id,expectedCards));
  }
  // End-of-hand smoke: screenshots and bounding geometry of the live
  // award scoreboard, not only the closed-session score dialog.
  let ending=await request("room",a.token,{room:room.id});
  const ownerId=(await request("home",a.token)).me.id;
  for(let turn=0;ending.live && turn<24;turn++){
    const frame=ending.live.frames[0];
    const actor=ending.live.players[frame.actor]?.id;
    assert.ok(actor,"Active player missing at hand turn "+turn);
    await request("move",actor===ownerId?a.token:b.token,{
      room:room.id,rev:ending.rev,action:{type:"pass"}
    });
    ending=await request("room",a.token,{room:room.id});
  }
  assert.ok(!ending.live,"Browser test hand must be fully settled");
  for(const [idx,label] of [[0,"finished-mobile-360"],[2,"finished-desktop-1366"]]){
    const page=views[idx].page;
    const score=page.locator(".royale-showdown-results.royale-run-score");
    await score.waitFor({state:"visible",timeout:9000});
    const measure=await page.evaluate(()=>{
      const r=(s)=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};
      return {score:r(".royale-showdown-results.royale-run-score"),dock:r(".console"),viewport:{w:innerWidth,h:innerHeight}};
    });
    assert.ok(measure.score?.left>=-2 && measure.score.right<=measure.viewport.w+2,
      label+" result panel must fit viewport: "+JSON.stringify(measure));
    assert.ok(measure.score?.top>=-2 && measure.score.bottom<=measure.viewport.h+2,
      label+" result panel must remain onscreen: "+JSON.stringify(measure));
    assert.ok(measure.score.bottom<measure.dock.top+3,
      label+" result must not hide betting buttons: "+JSON.stringify(measure));
    await page.screenshot({path:join("artifacts","royale-"+label+".png"),animations:"disabled"});
  }
  assert.deepEqual(errors,[],"No browser uncaught errors");
  console.log("REAL BROWSER VISUAL AUDIT PASS",views.map((v,i)=>({
    viewport:["360x740","390x844","1366x768"][i],cards:v.cards,face:v.cardInfo,
  })));
  for(const v of views)await v.context.close();
} finally {
  if(browser)await browser.close();
  server.kill("SIGTERM");
  await new Promise(resolve=>{
    if(server.exitCode!==null||server.signalCode!==null)return resolve();
    server.once("exit",resolve);setTimeout(resolve,2500);
  });
  rmSync(temporary,{recursive:true,force:true});
}
