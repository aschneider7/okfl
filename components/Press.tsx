import Link from "next/link";
import type {LeagueDashboard} from "@/lib/liveLeague";
import {matchupInfo} from "@/lib/gameDay";
import {bracketGame,gameLabel} from "@/lib/playoffs";
import {weeklyReports} from "@/lib/weeklyReports";
import {Awards} from "./ReportCards";

export function Press({dashboard:d,snapshot,week}:{dashboard:LeagueDashboard;snapshot:any;week:number}){
  const rows=weeklyReports(d,snapshot,week);
  const next=d.matchups.filter(g=>g.week===week+1&&!g.complete);
  return <>
    <Awards rows={rows} week={week} key={week}/>
    <section className="pressBlock">
      <header><h2>Box scores</h2><Link href="/report-cards">Manager grades →</Link></header>
      {d.matchups.filter(g=>g.week===week&&g.complete).map(g=><div key={g.matchupId} className="boxScore">
        {bracketGame(d,g)&&<small>{gameLabel(bracketGame(d,g))}</small>}
        <Link href={"/franchises/"+g.home.franchiseId}>{g.home.franchise}</Link>
        <strong>{g.homePoints.toFixed(2)} – {g.awayPoints.toFixed(2)}</strong>
        <Link href={"/franchises/"+g.away.franchiseId}>{g.away.franchise}</Link>
      </div>)}
    </section>
    {next.length>0&&<section className="pressBlock">
      <header><h2>Coming up · Week {week+1}</h2><Link href="/live-league">War Room →</Link></header>
      {next.map(g=>{
        const {chance,home,away}=matchupInfo(snapshot,g);
        return <div className="gdLine" key={g.matchupId}><b>{g.home.franchise} vs {g.away.franchise}</b>
          {home.projection!=null&&away.projection!=null&&<span>{home.projection.toFixed(1)} – {away.projection.toFixed(1)} projected</span>}
          {chance!=null&&<strong>{chance===50?"Toss-up":(chance>50?g.home:g.away).franchise+" "+Math.max(chance,100-chance)+"%"}</strong>}</div>;
      })}
    </section>}
  </>;
}
