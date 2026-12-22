"use client";

import Link from "next/link";
import {useState} from "react";
import {useData} from "@/components/DataProvider";
import {useLeagueDashboard} from "@/components/useLeagueDashboard";
import {Loading,Page} from "@/components/Page";
import {weeklyReports} from "@/lib/weeklyReports";
import {Awards,ReportCards} from "@/components/ReportCards";

export default function Grades(){
  const {data}=useData();
  const {dashboard,snapshot,loading}=useLeagueDashboard(data);
  const [choice,setChoice]=useState(0);
  if(!data||loading)return <Loading/>;
  const weeks=[...new Set(dashboard.matchups.filter(g=>g.complete).map(g=>g.week))].sort((a,b)=>b-a);
  const week=choice||weeks[0];
  const rows=weeklyReports(dashboard,snapshot,week);
  return <Page title="Manager grades & awards" subtitle="Every final matchup, graded against the roster that week.">
    {weeks.length?<><section className="gdPanel"><header><Link href="/weekly-recap">Read the newspaper →</Link>
      <select aria-label="Report week" value={week} onChange={e=>setChoice(Number(e.target.value))}>
        {weeks.map(w=><option value={w} key={w}>Week {w}</option>)}
      </select></header></section>
      <ReportCards rows={rows} week={week}/><Awards rows={rows} week={week} key={week}/></>:<p>Waiting for the first final results.</p>}
  </Page>;
}
