"use client";

import Link from "next/link";
import {useState} from "react";
import {weeklyAwards,type Reports} from "@/lib/weeklyReports";

export function Awards({rows,week}:{rows:Reports;week:number}){
  const [copied,setCopied]=useState("");
  const awards=weeklyAwards(rows);
  if(!awards.length)return null;
  return <section className="pressBlock" id="weekly-awards">
    <header><h2>Weekly awards</h2><button onClick={async()=>{
      try{
        await navigator.clipboard.writeText("OKFL · Week "+week+"\n"+awards.map(a=>a.title+" — "+a.name+"\n"+a.story).join("\n\n"));
        setCopied("Copied");
      }catch{setCopied("Clipboard unavailable")}
    }}>{copied||"Copy for group chat"}</button></header>
    <div className="prizes">{awards.map((a,i)=><article key={a.title}><small>0{i+1} / {a.title}</small><h3>{a.name}</h3><p>{a.story}</p></article>)}</div>
  </section>;
}

export function ReportCards({rows,week}:{rows:Reports;week:number}){
  return <section className="pressBlock" id="report-cards">
    <header><h2>Manager report cards</h2><small>Week {week} · Final games</small></header>
    <p>Open a grade to see the lineup changes and player contributions behind it.</p>
    {rows.map(r=><details className="reportRow" key={r.team.franchiseId}>
      <summary><strong>{r.letter}</strong><b>{r.team.franchise}<small>{r.team.manager}</small></b>
        <span>{r.efficiency!=null?r.efficiency.toFixed(1)+"%":"—"}<small>Best lineup</small></span>
        <span>{r.lost?.toFixed(2)??"—"}<small>Missed pts</small></span><i>+</i>
      </summary>
      <div><p>{r.score.toFixed(2)} vs {r.opponent.franchise} ({r.against.toFixed(2)}). {r.lost==null?"Incomplete position data for this roster.":r.lost>0?"Best in hindsight — start "+r.missed.map(p=>p.name).join(", ")+(r.sat.length?" instead of "+r.sat.map(p=>p.name).join(", "):"")+".":"No legal combination scored more."}</p>
        <div className="sourceGrid">{r.categories.map(c=><article key={c.label}><b>{c.label} · {c.grade}</b>
          <p>{c.players.length?c.points.toFixed(1)+" pts vs "+c.expected.toFixed(1)+" expected":"No tracked starters"}</p>
          <small>{c.players.map(p=>p.name).join(", ")}</small></article>)}</div>
        <Link href={"/franchises/"+r.team.franchiseId}>Scout {r.team.franchise} →</Link>
      </div>
    </details>)}
    <details className="method"><summary>How grades work</summary><p>The headline grade compares actual starter points with the best possible 2QB, 2RB, 3WR, TE, FLEX, K and DEF lineup from the recorded roster. A starts at 95%, B at 88%, C at 80% and D at 70%. Ties go to the higher score. This is hindsight, including any recorded reserves.</p>
    <p>Draft, trade and waiver grades measure this week’s starters from each source against the average starter at each position. A league-average return earns 85 (C). We use the same grade thresholds. Waivers include free agents. A dash indicates missing evidence. Future picks and long-term trade value are excluded.</p></details>
  </section>;
}
