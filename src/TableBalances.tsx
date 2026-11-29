import React, { memo, useMemo, useRef, useState } from "react";
import { TrendingUp, GripHorizontal } from "lucide-react";
import { createPortal } from "react-dom";
import { Modal } from "./ui";
import { num } from "./api";
import "./table-balances.css";

type BalancePlayer = {
 id:string; name:string; online:boolean; seated:boolean;
 net:number; won:number; lost:number; hands:number;
};
type CompletedHand = {
 id:string; number:number;
 participants?: {id:string; net?:number}[];
};

// Timelines may include hundreds of hands. Never scan all historical hands for
// every collapsed player row, nor rerender those timelines while dragging.
const BalancePlayerRow = memo(function BalancePlayerRow({
  player, me, history, replay
}:{
  player:BalancePlayer; me:string; history:CompletedHand[];
  replay:(id:string)=>void;
}){
 const [expanded,setExpanded]=useState(false);
 const progress=useMemo(()=>{
   if(!expanded) return null;
   const hands=history.filter(hand=>hand.participants?.some(v=>v.id===player.id))
     .slice().sort((a,b)=>a.number-b.number);
   let total=0,min=0,max=0;
   const totals=[0];
   for(const h of hands){
     total+=h.participants?.find(v=>v.id===player.id)?.net??0;
     min=Math.min(min,total);
     max=Math.max(max,total);
     totals.push(total);
   }
   const points=totals.map((v,i)=>`${i/Math.max(1,totals.length-1)*100},${40-(v-min)/Math.max(1,max-min)*35}`).join(" ");
   const replays=hands.map(h=>({id:h.id,number:h.number,net:h.participants?.find(v=>v.id===player.id)?.net??0}))
     .sort((a,b)=>Math.abs(b.net)-Math.abs(a.net)).slice(0,2);
   return {hands,points,replays};
 },[expanded,history,player.id]);
 return (
   <details onToggle={e=>setExpanded(e.currentTarget.open)}>
     <summary>
       <span>
         <b>{player.name}</b>
         {player.id===me && <small>Você</small>}
         <small>{player.seated?"Na mesa":"Já jogou"}</small>
       </span>
       <strong data-sign={Math.sign(player.net)}>
         {player.net>0?"+":""}{num(player.net)}
       </strong>
     </summary>
     {expanded && progress?.hands.length ? (
       <div className="balance-timeline">
         <svg viewBox="0 0 100 44" preserveAspectRatio="none" aria-label="Evolução do saldo mão a mão">
           <polyline points={progress.points} fill="none"
             stroke={player.net>=0?"#53dc95":"#ff7b80"}
             strokeWidth="2" vectorEffect="non-scaling-stroke"/>
         </svg>
         <div className="timeline-actions">
           {progress.replays.map(hand=>(
             <button key={hand.id} onClick={()=>replay(hand.id)}>
               Mão #{hand.number}: {num(hand.net)} · Replay
             </button>
           ))}
         </div>
       </div>
     ):null}
     <p>
       {player.hands} {player.hands===1?"mão concluída":"mãos concluídas"} ·{" "}
       Ganhos <em data-sign={Math.sign(player.won)}>+{num(player.won)}</em> ·{" "}
       Perdas <em data-sign={-Math.sign(player.lost)}>{player.lost?"−":""}{num(player.lost)}</em>
     </p>
   </details>
 );
});

export function TableBalances({ rows, me, history = [], onReplay }: {
  rows:BalancePlayer[]; me:string; history?:CompletedHand[]; onReplay?:(id:string)=>void;
}){
 const [open,show]=useState(false);
 const start=useRef<number|null>(null);
 const dragging=useRef(false);
 const onlineCount=rows.filter(player=>player.online).length;
 const offlineCount=rows.length-onlineCount;
 const groups=useMemo(()=>[
   {online:true,players:rows.filter(p=>p.online)},
   {online:false,players:rows.filter(p=>!p.online)}
 ],[rows]);
 function close(){show(false);start.current=null;dragging.current=false;}
 function handleMove(event:React.PointerEvent<HTMLDivElement>){
   if(start.current===null)return;
   const dy=Math.max(0,event.clientY-start.current);
   dragging.current=dy>8;
   event.currentTarget.closest("dialog")?.style.setProperty("--pull",Math.min(dy,230)+"px");
 }
 function finishDrag(event:React.PointerEvent<HTMLDivElement>,cancel=false){
   if(start.current===null)return;
   const dismiss=!cancel && event.clientY-start.current>85;
   start.current=null;
   dragging.current=false;
   event.currentTarget.closest("dialog")?.style.removeProperty("--pull");
   if(dismiss)close();
 }
 const replay=(id:string)=>{close();onReplay?.(id)};
 return <>
   <button className="icon balances-toggle" aria-label="Ganhos e perdas da mesa"
     title="Ganhos e perdas" aria-haspopup="dialog" aria-expanded={open}
     onClick={()=>show(true)}>
     <TrendingUp size={21}/>
     <span className="balances-badge">PLACAR</span>
     <span className="balances-count" aria-hidden="true">{rows.length}</span>
   </button>
   {open && createPortal(<Modal title="Placar · Online e Offline" close={close} className="balances-sheet">
     <div className="balances-handle" role="presentation"
       onPointerDown={event=>{
         if(event.pointerType==="mouse" && event.button!==0)return;
         start.current=event.clientY;
         event.currentTarget.setPointerCapture(event.pointerId);
       }}
       onPointerMove={handleMove}
       onPointerUp={event=>finishDrag(event)}
       onPointerCancel={event=>finishDrag(event,true)}>
       <GripHorizontal/>
     </div>
     <p className="balances-explainer">Jogadores que estão ou já passaram por esta mesa. Resultado acumulado nas mãos concluídas.</p>
     <div className="balances-overview" aria-label="Jogadores online e offline">
       <span><i data-online="true"/> {onlineCount} online</span>
       <span><i data-online="false"/> {offlineCount} offline</span>
     </div>
     <div className="balances-list">
       {groups.map(group=>group.players.length ? (
         <section key={String(group.online)}>
           <h3><i data-online={String(group.online)}/>{group.online?"Online":"Offline"} · {group.players.length}</h3>
           {group.players.map(player=>(
             <BalancePlayerRow key={player.id} player={player} me={me}
               history={history} replay={replay}/>
           ))}
         </section>
       ):null)}
       {!rows.length && <p>A lista aparece quando jogadores entram na mesa.</p>}
     </div>
   </Modal>, document.body)}
 </>;
}
