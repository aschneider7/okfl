"use client";

import {useEffect,useState} from "react";
import {Field} from "./Field";
import {matchupInfo} from "@/lib/gameDay";
import {gameKey,recordTick,type Tick} from "@/lib/weeklyReports";
import type {LiveMatchup} from "@/lib/liveLeague";

function readHistory(key:string):Tick[]{
  try{
    const points=JSON.parse(localStorage.getItem(key)??"[]");
    return Array.isArray(points)?points.filter(t=>t&&[t.time,t.home,t.away,t.chance].every(Number.isFinite)).slice(-720):[];
  }catch{return []}
}
const time=(ms:number)=>new Date(ms).toLocaleString("en-US",{weekday:"short",hour:"numeric",minute:"2-digit"});

export function WarRoom({games,snapshot}:{games:LiveMatchup[];snapshot:any}){
  const [key,setKey]=useState("");
  const [history,setHistory]=useState<Record<string,Tick[]>>({});
  const [alert,setAlert]=useState("");
  const game=games.find(g=>gameKey(g)===key)??games[0];
  const signature=games.map(gameKey).join(",");
  useEffect(()=>{
    const next:Record<string,Tick[]>={};
    const changes:string[]=[];
    for(const g of games){
      const id=gameKey(g);
      const saved=readHistory(id);
      next[id]=saved;
      if(g.week!==snapshot?.feed?.week)continue;
      const {chance}=matchupInfo(snapshot,g);
      if(chance===null&&!saved.length)continue;
      const tick={time:Date.now(),chance:chance??(g.homePoints===g.awayPoints?50:g.homePoints>g.awayPoints?100:0),home:g.homePoints,away:g.awayPoints};
      next[id]=recordTick(saved,tick);
      const previous=saved.at(-1);
      if(previous&&next[id]!==saved){
        const swing=tick.chance-previous.chance;
        if((tick.home-tick.away)*(previous.home-previous.away)<0)changes.push((tick.home>tick.away?g.home:g.away).franchise+" took the lead");
        if(Math.abs(swing)>=10)changes.push((swing>0?g.home:g.away).franchise+" gained "+Math.abs(swing)+" percentage points");
      }
      try{localStorage.setItem(id,JSON.stringify(next[id]))}catch{}
    }
    setAlert(changes.join(" · "));
    setHistory(next);
  },[snapshot,signature]);
  if(!game)return null;
  const ticks=history[gameKey(game)]??[];
  const {chance,status}=matchupInfo(snapshot,game);
  const pct=chance??(game.homePoints===game.awayPoints?50:game.homePoints>game.awayPoints?100:0);
  const latest=ticks.at(-1);
  const drop=ticks.length?Math.max(...ticks.map(t=>t.chance))-pct:0;
  const rise=ticks.length?pct-Math.min(...ticks.map(t=>t.chance)):0;
  return <section className="war">
    <header><small>Sunday War Room / Week {game.week}</small><select aria-label="Featured matchup" value={gameKey(game)} onChange={e=>setKey(e.target.value)}>
      {games.map(g=><option value={gameKey(g)} key={gameKey(g)}>{g.home.franchise} vs {g.away.franchise}</option>)}
    </select></header>
    <div className="duel">{[game.home,game.away].map((t,i)=><div key={t.franchiseId}><h2>{t.franchise}</h2><strong>{(i?game.awayPoints:game.homePoints).toFixed(2)}</strong>
      <span>{status==="Final"?(game.homePoints===game.awayPoints?"Tied":(i?100-pct:pct)?"Winner":"Final"):(i?100-pct:pct)+"% to win"}</span></div>)}</div>
    <Field home={game.home.franchise} away={game.away.franchise} chance={pct}/>
    {ticks.length>1&&latest?<figure><figcaption>{game.home.franchise} win probability · {time(ticks[0].time)} to {time(latest.time)}</figcaption>
      <svg viewBox="0 0 600 106" preserveAspectRatio="none" role="img" aria-label={"Win probability from "+ticks[0].chance+"% to "+latest.chance+"%"}>
        <path d="M0 53H600" stroke="#7fa08d" strokeDasharray="5 6"/>
        <polyline fill="none" stroke="#f0be32" strokeWidth="3" points={ticks.map((t,i)=>[(i*600)/(ticks.length-1),103-t.chance].join(",")).join(" ")}/>
      </svg>
      <small>Changes recorded on this device · dashed line at 50% · gaps between visits omitted</small>
      {Math.max(drop,rise)>=15&&<p>{(rise>=drop?game.home:game.away).franchise} gained {Math.max(drop,rise)} percentage points from its observed low.</p>}
    </figure>:<p>{status==="Final"?"No live probability history recorded for this matchup.": "Keep this page open to chart changes in win odds on this device."}</p>}
    {games.length>1&&<div className="swing">{games.filter(g=>g!==game).map(g=>{
      const odds=matchupInfo(snapshot,g).chance;
      const ahead=g.homePoints>=g.awayPoints?g.home:g.away;
      return <span key={g.matchupId}>{g.home.franchise} / {g.away.franchise} <b>{odds==null?(g.homePoints===g.awayPoints?"Tie":ahead.franchise+" won"):(odds>=50?g.home:g.away).franchise+" "+Math.max(odds,100-odds)+"%"}</b></span>;
    })}</div>}
    <div role="status">{alert}</div>
  </section>;
}
