"use client";

import {WarRoom} from "./WarRoom";
import {bracketGame,byeTeams,gameLabel,playoffStatus,titleGame} from "@/lib/playoffs";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {simulatePlayoffOdds,type LeagueDashboard,type LiveMatchup} from "@/lib/liveLeague";
import {highlights,ifScoresHold,matchupInfo} from "@/lib/gameDay";
import type {LeagueCalendarEvent} from "@/lib/leagueCalendar";

type Props={dashboard:LeagueDashboard;snapshot:any};
function latest(d:LeagueDashboard){
  return Math.max(0,...d.matchups.filter(g=>g.week<=d.currentWeek).map(g=>g.week))||d.currentWeek;
}
export function ScoreStrip({dashboard:d,snapshot}:Props){
  const week=latest(d);
  const games=d.matchups.filter(g=>g.week===week);
  if(!games.length)return null;
  return <section className="scoreStrip" aria-label="Weekly scoreboard">
    <Link href="/live-league"><small>Week {week}</small>Game Day →</Link>
    {games.map(g=><Link key={g.matchupId} href="/live-league">
      <small>{[gameLabel(bracketGame(d,g)),matchupInfo(snapshot,g).status].filter(Boolean).join(" · ")}</small>
      <span>{g.home.franchise}<b>{g.homePoints.toFixed(2)}</b></span>
      <span>{g.away.franchise}<b>{g.awayPoints.toFixed(2)}</b></span>
    </Link>)}
    {byeTeams(d,week).length>0&&<Link href="/playoff-odds"><small>First-round bye</small>{byeTeams(d,week).map(team=><span key={team.franchiseId}>{team.franchise}</span>)}</Link>}
  </section>;
}

export function FranchiseBrief({dashboard:d,franchiseId}:{dashboard:LeagueDashboard;franchiseId?:string}){
  const team=d.standings.find(t=>t.franchiseId===franchiseId);
  const game=d.matchups.find(g=>g.week===d.currentWeek&&[g.home.franchiseId,g.away.franchiseId].includes(franchiseId??""));
  const opponent=game?.home===team?game?.away:game?.home;
  const odds=useMemo(()=>team&&d.standings.length===10?simulatePlayoffOdds(ifScoresHold(d),1000).find(o=>o.franchiseId===franchiseId):null,[team,d,franchiseId]);
  if(!team)return null;
  const playoffs=playoffStatus(d,team.franchiseId);
  if(playoffs)return <div className="homeCalmLeader"><span>My franchise · {playoffs.label}</span>
    <b>{team.franchise}</b><small>{playoffs.detail}</small>
    <small>Finished {team.wins}–{team.losses}{team.ties?"–"+team.ties:""}, #{d.standings.indexOf(team)+1} in the regular season</small></div>;
  return <div className="homeCalmLeader"><span>My franchise · #{d.standings.indexOf(team)+1}</span>
    <b>{team.franchise}</b><small>{team.wins}–{team.losses}{team.ties?"–"+team.ties:""}{opponent?" · vs "+opponent.franchise:""}</small>
    {odds&&<small>{d.completedWeek===14?(odds.playoff?"Playoff berth secured":"Outside the playoff field"):odds.playoff.toFixed(1)+"% playoff chance"+(ifScoresHold(d)!==d?" if scores hold":"")}</small>}
  </div>;
}

export function Deadlines(){
  const [events,setEvents]=useState<LeagueCalendarEvent[]>([]);
  useEffect(()=>{
    const controller=new AbortController();
    const load=()=>fetch("/api/league-calendar",{signal:controller.signal}).then(r=>r.json()).then(body=>setEvents(body.events??[])).catch(()=>{});
    void load();
    const timer=setInterval(load,900000);
    return ()=>{clearInterval(timer);controller.abort()};
  },[]);
  const next=events.filter(e=>Date.parse(e.startsAt)>=Date.now()).slice(0,3);
  return <Link className="gdDates" href="/calendar"><strong>League calendar →</strong>
    {next.length?next.map(e=><span key={e.id}><b>{new Date(e.startsAt).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</b>{e.title}</span>):<span>View keeper, draft and trade deadlines</span>}
  </Link>;
}

function Game({g,snapshot,label}:{g:LiveMatchup;snapshot:any;label:string}){
  const {home,away,status,chance,close}=matchupInfo(snapshot,g);
  return <article className="gdGame" data-close={close}>
    <header><strong>{close?"Red zone · "+Math.abs(g.homePoints-g.awayPoints).toFixed(2)+" apart":status}{label&&" · "+label}</strong>
      <span>{chance===null?"Points":"Est. win"}</span></header>
    {[g.home,g.away].map((team,i)=>{
      const side=i?away:home;
      return <Link key={team.franchiseId} href={"/franchises/"+team.franchiseId}>
        <span>{team.franchise}<small>{status!=="Final"&&side.remaining!==null?side.remaining+" left · Est. "+side.projection?.toFixed(1):team.manager}</small></span>
        <b>{(i?g.awayPoints:g.homePoints).toFixed(2)}</b>
        {chance!==null&&<em>{i?100-chance:chance}%</em>}
      </Link>;
    })}
    {chance!==null&&<div className="gdBar"><i style={{width:chance+"%"}}/></div>}
    <details><summary>Player scores and projections</summary>{[home,away].map((side,i)=><div key={i}><h3>{i?g.away.franchise:g.home.franchise}</h3>{side.players.filter(p=>p.slot>=0).sort((a,b)=>a.slot-b.slot).map(p=><div className="gdLine" key={p.pid}><b>{p.name}<small>{p.position} · {status==="Final"?"Final":p.phase==="in"?"In play":p.phase==="post"?"Final":p.opponent||"Pending"}</small></b><span>{p.points.toFixed(2)}</span>{status!=="Final"&&<strong>{p.phase?p.projection.toFixed(1):"—"} est.</strong>}</div>)}</div>)}</details>
  </article>;
}

export function Bracket({dashboard:d}:{dashboard:LeagueDashboard}){
  const bracket=(d.bracket??[]).filter(titleGame);
  if(!bracket.length)return null;
  const name=(id:string|null,from:string)=>d.standings.find(t=>t.franchiseId===id)?.franchise??from;
  return <section className="gdPanel"><h2>Championship bracket</h2><div className="gdColumns">
    {[1,2,3].map(round=><div key={round}><h3>{["Wild card","Semifinals","Championship"][round-1]}</h3>
      {bracket.filter(g=>g.round===round).map(g=><p key={g.key}><small>Game {g.match}</small>
        <strong>{name(g.home,g.homeFrom)} vs {name(g.away,g.awayFrom)}</strong>{g.winner&&<small>{g.official?"Winner":"Won on final score"} · {name(g.winner,"")}</small>}</p>)}</div>)}
  </div></section>;
}

export function GameDay({dashboard:d,snapshot}:Props){
  const [selection,setSelection]=useState(0);
  const week=selection||latest(d);
  const games=d.matchups.filter(g=>g.week===week);
  const {starters,bench}=highlights(snapshot,games);
  const held=useMemo(()=>ifScoresHold(d),[d]);
  const odds=useMemo(()=>held!==d&&held.standings.length===10?simulatePlayoffOdds(held,1000):[],[held,d]);
  return <div className="gameDay">
    <WarRoom games={games} snapshot={snapshot}/>
    <section className="gdPanel">
      <header><h2>Scoreboard</h2><select aria-label="Scoreboard week" value={selection} onChange={e=>setSelection(Number(e.target.value))}>
        <option value={0}>Latest · Week {latest(d)}</option>
        {[...new Set(d.matchups.map(g=>g.week))].sort((a,b)=>b-a).map(w=><option key={w} value={w}>Week {w}</option>)}
      </select></header>
      {!selection&&week<d.currentWeek&&<p>Week {d.currentWeek} pairings are pending. Showing the latest published matchups.</p>}
      <div className="gdGrid">{games.map(g=><Game key={g.matchupId} g={g} snapshot={snapshot} label={gameLabel(bracketGame(d,g))}/>)}</div>
      {!games.length&&<p>Waiting for Sleeper to publish the schedule.</p>}
      <div className="gdLine"><Link href="/start-sit">Compare starters and bench →</Link></div>
      <details><summary>How estimates work</summary>Full-PPR forecasts blend ESPN and Sleeper using recent position accuracy. Missing forecasts fall back to one source, recent scoring or a position average. Live totals keep earned points and estimate the rest using the game clock and scoring pace. Win odds compare projected margins with uncertainty left in both lineups. Missing game status falls back to power ratings and the score. These estimates are approximate.</details>
    </section>
    <Bracket dashboard={d}/>
    {week===d.currentWeek&&odds.length>0&&<section className="gdPanel"><h2>If scores hold</h2><p>Projected standings and playoff chances from 1,000 simulations.</p>
      {held.standings.map((t,i)=><div className="gdLine" key={t.franchiseId}><b>{i+1}. {t.franchise}</b><span>{t.wins}–{t.losses}{t.ties?"–"+t.ties:""}</span><strong>{odds.find(o=>o.franchiseId===t.franchiseId)?.playoff.toFixed(1)}%</strong></div>)}
    </section>}
    <div className="gdGrid">
      <section className="gdPanel"><h2>Top starters</h2>{starters.map(p=><div className="gdLine" key={p.pid}><b>{p.name}<small>{p.team}</small></b><strong>{p.points.toFixed(2)}</strong></div>)}{!starters.length&&<p>No starter scores yet.</p>}</section>
      <section className="gdPanel"><h2>Bench standouts</h2>{bench.map(p=><div className="gdLine" key={p.pid}><b>{p.name}<small>{p.team} · over {p.over}</small></b><strong>+{p.gain.toFixed(2)}</strong></div>)}{!bench.length&&<p>No bench player has outscored a same-position starter yet.</p>}</section>
    </div>
  </div>;
}
