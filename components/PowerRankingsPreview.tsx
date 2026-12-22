"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import type {PowerRanking} from "@/lib/powerRankings";
import type {LivePowerSnapshot} from "@/lib/livePowerRankings";

export function PowerRankingsPreview({fallback,variant="default",autoRefresh=true,modelLabel}:{fallback:PowerRanking[];variant?:"default"|"home";autoRefresh?:boolean;modelLabel?:string}){
  const [live,setLive]=useState<LivePowerSnapshot|null>(null);
  useEffect(()=>{
    if(!autoRefresh)return;
    let active=true;
    const refresh=()=>fetch("/api/power-rankings/live",{cache:"no-store"}).then((response)=>response.json()).then((result)=>{if(active)setLive(result.snapshot??null)}).catch(()=>{});
    const onVisible=()=>{if(document.visibilityState==="visible")void refresh()};
    void refresh();
    const timer=window.setInterval(()=>void refresh(),5*60*1000);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",onVisible);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",onVisible)};
  },[autoRefresh]);
  const rankings=(live?.rankings??fallback).slice(0,variant==="home"?5:3);

  if(variant==="home")return <section className="powerList5"><header><h2>Power rankings</h2><Link href="/power-rankings">All 10</Link></header>
    <ol>{rankings.map((team)=><li key={team.franchiseId}><Link href={`/franchises/${team.franchiseId}`}>{team.franchise}</Link><small>{team.tier}{team.movement?`, ${team.movement>0?"up":"down"} ${Math.abs(team.movement)}`:""}</small><b>{team.score}</b></li>)}</ol>
  </section>;

  return <section className="homePowerPreview"><header><div><span className="eyebrow">{live?.modelLabel??"2026 preseason model"}</span><h2>Power Rankings</h2></div><Link href="/power-rankings">See all 10 teams →</Link></header><div>{rankings.map((team)=><Link href={`/franchises/${team.franchiseId}`} key={team.franchiseId}><span>#{team.rank}</span><div><b>{team.franchise}</b><small>{team.tier} · {team.strength.label}</small></div><strong>{team.score}</strong></Link>)}</div></section>;
}
