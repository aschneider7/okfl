"use client";

import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {Field} from "@/components/Field";
import {useMyTeam} from "@/components/useMyTeam";
import {lineupNote,weekBoard,type BoardGame} from "@/lib/board";
import {matchupInfo} from "@/lib/gameDay";
import {generateCommissionerRecap,recapWeek,type CommissionerRecap} from "@/lib/commissionerRecap";
import type {LeagueDashboard} from "@/lib/liveLeague";
import {bracketGame,champion,gameLabel,playoffStatus,seriesLine} from "@/lib/playoffs";

type Props={dashboard:LeagueDashboard;snapshot:any;data:any};

function Matchup({game,data,dashboard,mine}:{game:BoardGame;data:any;dashboard:LeagueDashboard;mine:string}){
  const live=game.status!=="Scheduled";
  const sides=[{team:game.home,points:game.homePoints,projection:game.homeProjection,chance:game.chance},{team:game.away,points:game.awayPoints,projection:game.awayProjection,chance:game.chance==null?null:100-game.chance}];
  return <article className="bigGame">
    <p className="bigGameLabel">{game.label||`Week ${game.week}`}{live?`, ${game.status.toLowerCase()}`:""}</p>
    <div className="bigGameTeams">{sides.map(({team,points,projection,chance},index)=><Link href={`/franchises/${team.franchiseId}`} key={team.franchiseId} data-mine={team.franchiseId===mine}>
      <b>{team.franchise}</b>
      <strong>{live?points.toFixed(2):chance==null?"":`${chance}%`}</strong>
      <span>{live&&chance!=null?`${chance}% to win`:projection!=null?`${projection.toFixed(1)} projected`:`${team.wins}–${team.losses}`}</span>
    </Link>)}</div>
    {game.chance!=null&&<Field home={game.home.franchise} away={game.away.franchise} chance={game.chance}/>}
    <p className="bigGameNote">{game.stakes} {seriesLine(data,dashboard,game.home.franchiseId,game.away.franchiseId)}</p>
  </article>;
}

export function YourWeek({dashboard:d,snapshot,games}:Props&{games:BoardGame[]}){
  const {team,choose,signedIn}=useMyTeam();
  const me=d.standings.find(row=>row.franchiseId===team);
  if(!me)return <section className="yourWeek"><label htmlFor="pick-team">See your matchup and lineup problems here.</label>
    <select id="pick-team" value="" onChange={event=>choose(event.target.value)}><option value="" disabled>Pick your team</option>{d.standings.map(row=><option key={row.franchiseId} value={row.franchiseId}>{row.franchise}</option>)}</select></section>;
  const game=games.find(row=>[row.home.franchiseId,row.away.franchiseId].includes(team));
  const home=game?.home.franchiseId===team,opponent=game?(home?game.away:game.home):null;
  const chance=game?.chance==null?null:home?game.chance:100-game.chance;
  const note=lineupNote(snapshot,d.currentWeek,team),status=playoffStatus(d,team);
  return <section className="yourWeek" data-tone={note?.tone}>
    <div><h2>{me.franchise}{opponent?` vs ${opponent.franchise}`:""}</h2>
      <p>{opponent?chance==null?`${game!.label||"This week"}.`:`You have a ${chance}% chance to win${game!.label?` the ${game!.label.toLowerCase()} game`:""}.`:status?.detail??"No game this week."}{note&&game?.status!=="Final"&&<> <strong>{note.text}</strong></>}</p></div>
    <div className="yourWeekActions"><Link href="/start-sit">Check lineup</Link>{!signedIn&&<button type="button" onClick={()=>choose("")}>Change team</button>}</div>
  </section>;
}

export function Front({dashboard:d,snapshot,data}:Props){
  const {team}=useMyTeam();
  const games=useMemo(()=>weekBoard(d,snapshot,team),[d,snapshot,team]);
  const featured=games.some(game=>game.title)?games.filter(game=>game.title):games.slice(0,1);
  const rest=games.filter(game=>!featured.includes(game)),winner=champion(d);
  const lastWeek=Math.max(0,...d.matchups.filter(game=>game.complete).map(game=>game.week));
  const finals=d.matchups.filter(game=>game.week===lastWeek);
  const out=d.standings.filter(row=>playoffStatus(d,row.franchiseId)?.state==="out");
  return <>
    <YourWeek dashboard={d} snapshot={snapshot} data={data} games={games}/>
    {(featured.length>0||winner)&&<section className="board" aria-label="This week">
      {winner?<h1>{d.standings.find(row=>row.franchiseId===winner)?.franchise} won it all</h1>:<h1>Week {games[0].week}{featured[0].title?featured.length>1?" semifinals":" championship":""}</h1>}
      <div className="boardGames" data-count={featured.length}>{featured.map(game=><Matchup key={game.key} game={game} data={data} dashboard={d} mine={team}/>)}</div>
      {rest.length>0&&<ul className="boardRest">{rest.map(game=><li key={game.key}><span>{game.label||(game.status==="Scheduled"?"Up next":game.status)}</span>
        <b>{game.home.franchise} vs {game.away.franchise}</b>
        <em>{game.status==="Scheduled"?game.chance==null?"":`${(game.chance>=50?game.home:game.away).franchise} favored, ${Math.max(game.chance,100-game.chance)}%`:`${game.homePoints.toFixed(2)} to ${game.awayPoints.toFixed(2)}`}</em></li>)}</ul>}
      {out.length>0&&<p className="boardFoot">Knocked out: {out.map(row=>row.franchise).join(", ")}.</p>}
    </section>}
    {finals.length>0&&lastWeek!==games[0]?.week&&<section className="results"><h2>Week {lastWeek} results</h2><div>{finals.map(game=>{
      const label=gameLabel(bracketGame(d,game)),info=matchupInfo(snapshot,game);
      return <Link href="/live-league" key={game.matchupId}>{(label||info.status!=="Final")&&<small>{label||info.status}</small>}
        {[[game.home,game.homePoints,game.awayPoints],[game.away,game.awayPoints,game.homePoints]].map(([side,points,other]:any)=><span key={side.franchiseId} data-won={points>other}>{side.franchise}<b>{points.toFixed(2)}</b></span>)}</Link>;
    })}</div></section>}
  </>;
}

export function LeadStory({dashboard:d,snapshot,data}:Props){
  const week=recapWeek(d);
  const [published,setPublished]=useState<CommissionerRecap|null>(null);
  useEffect(()=>{
    if(!week)return;
    let active=true;
    fetch(`/api/weekly-recap?week=${week}`).then(response=>response.json()).then(body=>{if(active)setPublished(body.recap??null)}).catch(()=>{});
    return()=>{active=false};
  },[week]);
  const automatic=useMemo(()=>week?generateCommissionerRecap(d,null,[],week,snapshot,data):null,[d,snapshot,data,week]);
  const recap=published??automatic;
  if(!recap)return null;
  const stories=(recap.sections[0]?.body??"").split(/\n\n+/).slice(0,2);
  return <Link className="leadStory" href="/weekly-recap"><p className="leadMast">The OKFL Times</p><h2>{recap.headline}</h2>{stories.map((story,index)=><p key={index}>{story}</p>)}<strong>Read the Week {week} paper</strong></Link>;
}

export function Standings({dashboard:d}:{dashboard:LeagueDashboard}){
  return <section className="table"><header><h2>Standings</h2><Link href="/playoff-odds">{d.completedWeek>=14?"Bracket":"Playoff odds"}</Link></header>
    <table><thead><tr><th scope="col">Team</th><th scope="col">Record</th><th scope="col">Points</th></tr></thead>
      <tbody>{d.standings.map((row,index)=>{const state=playoffStatus(d,row.franchiseId)?.state;return <tr key={row.franchiseId} data-out={state==="out"||state==="consolation"}>
        <th scope="row"><i>{index+1}</i><Link href={`/franchises/${row.franchiseId}`}>{row.franchise}</Link>{state==="alive"&&<small>Alive</small>}{state==="champion"&&<small>Champion</small>}</th>
        <td>{row.wins}–{row.losses}{row.ties?`–${row.ties}`:""}</td><td>{row.points.toFixed(1)}</td></tr>})}</tbody></table>
  </section>;
}
