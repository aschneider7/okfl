"use client";

import Link from "next/link";
import {useData} from "@/components/DataProvider";
import {Front,LeadStory,Standings} from "@/components/Home";
import {Deadlines} from "@/components/GameDay";
import {LeagueRefresh} from "@/components/LeagueRefresh";
import {Loading} from "@/components/Page";
import {PowerRankingsPreview} from "@/components/PowerRankingsPreview";
import {SearchHome} from "@/components/SearchHome";
import {useLeagueDashboard} from "@/components/useLeagueDashboard";

export default function Home(){
  const {data}=useData();
  const {dashboard,power,status,modelLabel,loading,snapshot}=useLeagueDashboard(data);
  if(!data||loading)return <Loading/>;
  return <div className="front">
    {dashboard.available?<Front dashboard={dashboard} snapshot={snapshot} data={data}/>:<section className="yourWeek"><p>Live scores aren’t loading right now. Try Refresh at the bottom of the page.</p></section>}
    <div className="frontColumns">
      <div>
        {dashboard.available&&<LeadStory dashboard={dashboard} snapshot={snapshot} data={data}/>}
        <section className="frontSearch" id="league-search" aria-label="Search league history"><SearchHome/></section>
      </div>
      <div>
        {dashboard.available&&<Standings dashboard={dashboard}/>}
        <PowerRankingsPreview fallback={power} variant="home" autoRefresh={false} modelLabel={modelLabel}/>
        {dashboard.activity.length>0&&<section className="moves"><header><h2>Latest moves</h2><Link href="/trades">All trades</Link></header>
          <ul>{dashboard.activity.slice(0,4).map((item,index)=><li key={index}>{item.type==="Trade"&&<b>{item.title}</b>}{item.detail}</li>)}</ul></section>}
        <Deadlines/>
      </div>
    </div>
    <LeagueRefresh status={status}/>
  </div>;
}
