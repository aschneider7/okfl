"use client";

import {useState} from "react";
import Link from "next/link";
import {useMyTeam} from "@/components/useMyTeam";
import {gameLabel,playoffStatus} from "@/lib/playoffs";
import {useData} from "@/components/DataProvider";
import {useLeagueDashboard} from "@/components/useLeagueDashboard";
import {LeagueRefresh} from "@/components/LeagueRefresh";
import {Loading,Page} from "@/components/Page";
import {lineup,winPercent} from "@/lib/gameDay";
import {fits} from "@/lib/projections";

type Player=ReturnType<typeof lineup>["players"][number];
const pts=(n?:number|null)=>n==null?"—":n.toFixed(1);
function Card({player,label}:{player:Player;label:string}){
  const f=player.forecast;
  return <article className="ssCard">
    <header><strong>{label}</strong><span>{player.position} · {player.team} {player.opponent}</span></header>
    <h2>{player.name}</h2>
    <p>{player.unavailable||player.injury||"Available"}{player.kickoff?" · "+new Date(player.kickoff).toLocaleString("en-US",{weekday:"short",hour:"numeric",minute:"2-digit"}):""}</p>
    <b>{pts(player.projection)} <small>projected PPR</small></b>
    <div className="gdLine"><span>Sleeper {pts(f?.sleeper)}</span><span>ESPN {pts(f?.espn)}</span></div>
    <small>{f?.source==="Blend"?Math.round(f.weight*100)+"% Sleeper · "+(100-Math.round(f.weight*100))+"% ESPN · "+f.samples+" prior starts":f?.source??"Position average"}</small>
  </article>;
}

export default function StartSit(){
  const {team,choose}=useMyTeam();
  const {data}=useData();
  const {dashboard:d,snapshot,loading,status}=useLeagueDashboard(data);
  const [opponent,setOpponent]=useState(""),[starter,setStarter]=useState(""),[bench,setBench]=useState("");
  if(!data||loading)return <Loading/>;
  const pick=(id:string)=>{choose(id);setOpponent("");setStarter("");setBench("")};
  const id=d.standings.some(t=>t.franchiseId===team)?team:"";
  if(!id)return <Page title="Start or sit?" subtitle={"Week "+d.currentWeek+" · Two quarterbacks · Full PPR"}>
    <LeagueRefresh status={status}/>
    <section className="gdPanel teamPicker"><h2>Which team is yours?</h2><p>We’ll remember it on this device.</p>
      <div>{d.standings.map(t=><button type="button" key={t.franchiseId} onClick={()=>pick(t.franchiseId)}>{t.franchise}<small>{t.manager}</small></button>)}</div></section>
  </Page>;
  const own=lineup(snapshot,d.currentWeek,id);
  const {players}=own;
  const options=(p:Player)=>players.filter(b=>b.slot<0&&fits(p.slotName,b.position)&&!b.unavailable).sort((a,b)=>b.projection-a.projection);
  const starters=players.filter(p=>p.slot>=0&&(p.phase==="pre"||p.phase==="bye")).sort((a,b)=>a.slot-b.slot);
  const gain=(p:Player)=>(options(p)[0]?.projection??-1000)-p.projection;
  const first=starters.find(p=>p.pid===starter)??[...starters].sort((a,b)=>gain(b)-gain(a))[0];
  const choices=first?options(first):[];
  const second=choices.find(p=>p.pid===bench)??choices[0];
  const difference=first&&second?second.projection-first.projection:0;
  const game=d.matchups.find(g=>g.week===d.currentWeek&&(g.home.franchiseId===id||g.away.franchiseId===id));
  const mine=own;
  // Sleeper posts playoff pairings late, so take the opponent from the bracket until then.
  const next=playoffStatus(d,id)?.next;
  const nextId=!game&&next?.week===d.currentWeek?(next.home===id?next.away:next.home):null;
  const other=game?(game.home.franchiseId===id?game.away:game.home):d.standings.find(t=>t.franchiseId===(nextId||opponent)&&t.franchiseId!==id);
  const rival=other?lineup(snapshot,d.currentWeek,other.franchiseId):null;
  const margin=mine?.projection!=null&&rival?.projection!=null?mine.projection-rival.projection:null;
  const variance=(mine?.variance??0)+(rival?.variance??0);
  return <Page title="Start or sit?" subtitle={"Week "+d.currentWeek+" · Two quarterbacks · Full PPR"}>
    <LeagueRefresh status={status}/>
    <div className="gameDay">
      <section className="gdPanel">
        <div className="ssInputs">
          <label>Franchise<select value={id} onChange={e=>pick(e.target.value)}>
            {d.standings.map(t=><option value={t.franchiseId} key={t.franchiseId}>{t.franchise}</option>)}
          </select></label>
          <label>Current starter<select value={first?.pid??""} disabled={!first} onChange={e=>{setStarter(e.target.value);setBench("")}}>
            {starters.map(p=><option key={p.pid} value={p.pid}>{p.slotName} · {p.name}</option>)}
          </select></label>
          <label>Bench option<select value={second?.pid??""} disabled={!second} onChange={e=>setBench(e.target.value)}>
            {choices.map(p=><option key={p.pid} value={p.pid}>{p.name} · {pts(p.projection)}</option>)}
          </select></label>
        </div>
        {!game&&!nextId&&<label className="ssOpponent">What-if opponent
          <select value={opponent} onChange={e=>setOpponent(e.target.value)}>
            <option value="">Choose a team to estimate win odds</option>
            {d.standings.filter(t=>t.franchiseId!==id).map(t=><option value={t.franchiseId} key={t.franchiseId}>{t.franchise}</option>)}
          </select>
        </label>}
        {other&&margin!=null&&variance>0&&<div className="gdLine"><b>{game?"Matchup":nextId?gameLabel(next):"Hypothetical"} vs {other.franchise}</b><span>{pts(mine.projection)} – {pts(rival?.projection)}</span><strong>{winPercent(margin,variance)}% to win</strong></div>}
        {first&&second?<div aria-live="polite">
          <div className="ssVerdict"><strong>{!first.unavailable&&Math.abs(difference)<.05?"Toss-up":(first.unavailable||difference>0?"Start "+second.name:"Keep "+first.name)}</strong>
            <span>{pts(Math.abs(difference))} projected points apart{Math.abs(difference)<2?" · Close call":""}</span>
            {margin!=null&&<span>Win chance if you swap · {winPercent(margin,variance)}% → {winPercent(margin+difference,variance-first.variance+second.variance)}%</span>}
          </div>
          <div className="gdGrid"><Card player={first} label="Starter"/><Card player={second} label="Bench"/></div>
        </div>:<p>{first?"No eligible bench player for this slot. Try another starter.":"No unlocked starters with a confirmed game. Check the team or refresh the feed."}</p>}
        <details><summary>How to read the pick</summary>We compare one legal position swap at a time, starting with the largest projected gain. FLEX accepts RB, WR and TE. Forecasts favor the source with lower average absolute error on OKFL starters at that position over the prior two weeks. Small samples stay near 50/50. Sleeper stats use OKFL scoring and ESPN uses its full-PPR format. Kicker and defense scoring can differ. Check injury news and make changes in Sleeper.</details>
      </section>
      <section className="gdPanel"><header><h2>Roster projections</h2><Link href="/live-league">Game Day →</Link></header>
        {["Starters","Bench"].map((group,i)=><div key={group}><h3>{group}</h3>
          {players.filter(p=>i?p.slot<0:p.slot>=0).sort((a,b)=>i?b.projection-a.projection:a.slot-b.slot).map(p=><div className="gdLine" key={p.pid}>
            <b>{p.name}<small>{i?p.position:p.slotName} · {p.team} {p.opponent} · {p.unavailable||p.injury||"Available"}</small></b>
            <span>{pts(p.points)} now</span><strong>{p.unavailable==="No game data"?"—":pts(p.projection)} est.</strong>
          </div>)}</div>)}
      </section>
    </div>
  </Page>;
}
