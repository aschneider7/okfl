"use client";

import {LeagueRefresh} from "@/components/LeagueRefresh";
import Link from "next/link";
import {Page,Loading} from "@/components/Page";
import {useData} from "@/components/DataProvider";
import {useLeagueDashboard} from "@/components/useLeagueDashboard";

import {GameDay} from "@/components/GameDay";
import {Stakes} from "@/components/Stakes";

export default function LiveLeague(){
  const {data}=useData(); const {dashboard,loading,status,snapshot}=useLeagueDashboard(data); if(!data||loading)return <Loading/>;
  if(!dashboard.available&&status.failed)return <Page title="Sunday War Room" subtitle="Couldn’t load league data. Check your connection and try again."><LeagueRefresh status={status}/></Page>;
  if(!dashboard.available)return <Page title="Sunday War Room" subtitle="The 2026 command center will activate after the first successful Sleeper sync."><LeagueRefresh status={status}/><section className="liveEmpty"><span>SYNC REQUIRED</span><h2>Connect the live season.</h2><p>Run Sleeper Sync once from Commissioner to populate standings, matchups, activity, and playoff odds.</p><Link href="/commissioner">Open Commissioner →</Link></section></Page>;
  return <Page title="Sunday War Room" subtitle="Live scores, win probability, comeback alerts and the playoff race.">
    <LeagueRefresh status={status}/>
    <Stakes dashboard={dashboard} data={data}/>
    <GameDay dashboard={dashboard} snapshot={snapshot}/>
    <section className="liveAwards">{dashboard.awards.map((award)=><article key={award.label}><span>{award.label}</span><b>{award.value}</b><small>{award.detail}</small></article>)}</section>
    <div className="liveGrid"><section className="livePanel standingsPanel"><header><div><h2>League standings</h2></div><Link href="/playoff-odds">Playoff odds</Link></header><div className="liveStandings"><div className="tableHead"><span>#</span><span>Team</span><span>Record</span><span>Points</span><span>Streak</span><span>Power</span></div>{dashboard.standings.map((team,index)=><Link href={`/franchises/${team.franchiseId}`} key={team.franchiseId}><span>{index+1}</span><div><b>{team.franchise}</b><small>{team.manager}</small></div><strong>{team.wins}-{team.losses}{team.ties?`-${team.ties}`:""}</strong><span>{team.points.toFixed(1)}</span><i>{team.streak}</i><em>#{team.powerRank}</em></Link>)}</div></section>
      <section className="livePanel activityPanel"><header><div><h2>Recent activity</h2></div></header>{dashboard.activity.length?<div>{dashboard.activity.map((item,index)=><article key={`${item.time}-${index}`}><span>{item.type}</span><div><b>{item.title}</b><small>{item.detail}</small></div></article>)}</div>:<div className="inlineEmpty">Transactions and trades will appear here as the season moves.</div>}</section>
    </div>
  </Page>;
}
