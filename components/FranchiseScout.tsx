import Link from "next/link";
import type {OKFLData} from "@/lib/types";
import type {LeagueDashboard} from "@/lib/liveLeague";
import {weeklyReports} from "@/lib/weeklyReports";

const mean=(values:number[])=>values.reduce((s,v)=>s+v,0)/Math.max(1,values.length);

export function FranchiseScout({data,dashboard:d,snapshot,id}:{data:OKFLData;dashboard:LeagueDashboard;snapshot:any;id:string}){
  const all=data.weekly_games.filter((g:any)=>!g.playoff&&!g.consolation);
  const games=all.filter((g:any)=>g.franchise_id===id).sort((a:any,b:any)=>a.season-b.season||a.week-b.week);
  if(!games.length)return null;
  const season=games.at(-1).season;
  const latest=games.filter((g:any)=>g.season===season);
  const trend=latest.map((g:any)=>{
    const others=all.filter((o:any)=>o.season===season&&o.week===g.week&&o.franchise_id!==id);
    return {...g,expected:others.length?mean(others.map((o:any)=>o.score<g.score?1:o.score===g.score ? .5 : 0)):null,average:mean(others.map((o:any)=>Number(o.score)))};
  });
  const valid=trend.filter((g:any)=>g.expected!=null);
  const luck=valid.reduce((sum:number,g:any)=>sum+(g.score>g.opp_score?1:g.score===g.opp_score ? .5 : 0)-g.expected,0);
  const close=games.filter((g:any)=>Math.abs(g.score-g.opp_score)<=5);
  const wins=close.filter((g:any)=>g.score>g.opp_score).length;
  const losses=close.filter((g:any)=>g.score<g.opp_score).length;
  const avg=mean(latest.map((g:any)=>Number(g.score)));
  const spread=Math.sqrt(mean(latest.map((g:any)=>(g.score-avg)**2)));
  const diff=mean(latest.slice(-4).map((g:any)=>Number(g.score)))-avg;
  const hot=valid.filter((g:any)=>g.score>g.average).length;
  const reports=Array.from({length:d.completedWeek},(_,i)=>weeklyReports(d,snapshot,i+1).find(r=>r.team.franchiseId===id)).filter(r=>r!=null);
  const rated=reports.filter(r=>r.efficiency!=null);
  const usage=new Map<string,{name:string;total:number;starts:number}>();
  for(const r of reports)for(const p of r.actual){
    const current=usage.get(p.pid)??{name:p.name,total:0,starts:0};
    current.total+=p.points;current.starts++;usage.set(p.pid,current);
  }
  const star=[...usage.values()].sort((a,b)=>b.total-a.total)[0];
  const deals=(snapshot?.trades??[]).filter((t:any)=>t.sides?.some((s:any)=>s.franchise_id===id)).length;
  const personas=[
    [deals>=8,"The deal addict",deals+" trades this season. The depth chart is written in pencil."],
    [rated.length>=5&&mean(rated.map(r=>r.efficiency!))>=94,"The lineup surgeon","Averaging at least 94% of the best available lineup across "+rated.length+" graded weeks."],
    [luck<=-1.5,"The schedule’s punching bag","The schedule cost roughly "+Math.abs(luck).toFixed(1)+" wins against a random weekly opponent."],
    [luck>=1.5,"The escape artist","The draw has been worth about "+luck.toFixed(1)+" extra wins. Send the schedule maker a fruit basket."],
    [spread>=26,"The roller coaster","Weekly scoring swings by "+spread.toFixed(1)+" points around the average. Bring a seat belt."],
    [wins>losses&&close.length>=4,"The closer",wins+" wins in "+close.length+" nail-biters. The last drive is rarely relaxing."],
    [diff>5,"The late bloomer","The last four games beat the season average by "+diff.toFixed(1)+" points per week."],
    [hot>valid.length/2,"The pace setter","Above the field average "+hot+" times in "+valid.length+" measured weeks."],
    [deals>=5,"The negotiator",deals+" trades this season. No player is too beloved to be in a package deal."],
    [true,"The grinder","A "+avg.toFixed(1)+"-point weekly baseline. Every extra start matters."]
  ] as const;
  const [,title,text]=personas.find(([yes])=>yes)!;
  const max=Math.max(1,...trend.map((g:any)=>Number(g.score)));
  return <section className="pressBlock scoutDesk">
    <header><small>{season} / Regular season</small><Link href="/weekly-recap#report-cards">Manager grades →</Link></header>
    <div className="scoutPair"><div><h2>{title}</h2><p>{text}</p>
      <p>In regular-season games decided by five points or fewer, this franchise is {wins}–{losses}{close.length>wins+losses?"–"+(close.length-wins-losses):""}.</p></div>
      <div><small>Weekly points · Gold marks a win</small>
        <div className="formChart">{trend.map((g:any)=><div key={g.week} title={"Week "+g.week+" vs "+g.opponent+" · "+g.score+" to "+g.opp_score}>
          <i data-win={g.score>g.opp_score} style={{height:Math.max(2,100*g.score/max)+"%"}}/><small>{g.week}</small></div>)}</div>
        <p>{avg.toFixed(1)} PPG · Last four {diff>=0?"+":""}{diff.toFixed(1)} vs average</p></div></div>
    <div className="sourceGrid">
      <article><small>Schedule impact</small><h3>{valid.length?(luck>=0?"+":"")+luck.toFixed(1)+" wins":"Pending"}</h3><p>Actual wins minus expected wins against a random opponent each week. Ties count half.</p></article>
      <article><small>Lineup discipline</small><h3>{rated.length?mean(rated.map(r=>r.efficiency!)).toFixed(1)+"%":"Pending"}</h3><p>{rated.length?rated.reduce((s,r)=>s+r.lost!,0).toFixed(1)+" points missed across "+rated.length+" graded weeks.":"Waiting for complete lineup history."}</p></article>
      <article><small>Most starter points</small><h3>{star?.name??"Pending"}</h3><p>{star?star.total.toFixed(2)+" points in "+star.starts+" recorded starts.":"No recorded starts yet."}</p></article>
    </div>
    <details className="method"><summary>Weekly results and lineup grades</summary>{trend.map((g:any)=><div className="gdLine" key={g.week}><b>W{g.week} · {g.opponent}</b><span>{g.score} – {g.opp_score}</span><strong>{reports.find(r=>r.week===g.week)?.letter??"—"}</strong></div>)}</details>
  </section>;
}
