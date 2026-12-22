import type {LeagueDashboard,LiveMatchup} from "./liveLeague";

export function mergeScores(saved:any,feed:any){
  if(!feed)return saved;
  const existing=new Map<number,any>((saved?.rosters??[]).map((r:any)=>[r.roster_id,r]));
  const rosters=feed.rosters.map((r:any)=>{
    const prior=existing.get(r.roster_id);
    return {...prior,...r,franchise_id:prior?.franchise_id??r.franchise_id};
  });
  const ids=new Map(rosters.map((r:any)=>[r.roster_id,r.franchise_id]));
  const weeks=new Set(feed.matchups.map((row:any)=>row.week));
  const merge=(recent:any[],old:any[]=[])=>[...new Map([...old,...recent].map(t=>[t.transaction_id,t])).values()];
  return {...saved,available:true,rosters,feed,
    nfl_state:{week:feed.week},
    matchups:[...(saved?.matchups??[]).filter((row:any)=>!weeks.has(row.week)),
      ...feed.matchups.map((row:any)=>({...row,franchise_id:ids.get(row.roster_id)}))],
    transactions:merge(feed.transactions,saved?.transactions),
    trades:merge(feed.trades,saved?.trades),
    winners_bracket:feed.bracket??saved?.winners_bracket??[]
  };
}

const averages:Record<string,number>={QB:18,RB:13,WR:13,TE:10,K:8,DEF:7};
export function lineup(snapshot:any,week:number,id:string){
  const row=snapshot?.matchups?.find((r:any)=>r.week===week&&r.franchise_id===id);
  const feed=snapshot?.feed;
  const starters:string[]=row?.starters??[];
  const players=Array.from(new Set<string>([...starters,...(row?.players??[])])).filter(pid=>pid&&pid!=="0").map(pid=>{
    const p=feed?.names[pid];
    const slot=starters.indexOf(pid);
    const points=Number(row.players_points?.[pid]??row.starters_points?.[slot]??0);
    const phase=week===feed?.week?feed.teams[p?.team]:undefined;
    return {pid,name:p?.name??"Player "+pid,position:p?.position,slot,points,phase};
  });
  const active=players.filter(p=>p.slot>=0);
  const known=active.length>0&&active.every(p=>p.phase);
  const remaining=known?active.filter(p=>p.phase!=="post").length:null;
  const projection=known?active.reduce((total,p)=>total+(p.phase==="pre"?(averages[p.position]??10):p.phase==="in"?Math.max(0,(averages[p.position]??10)-p.points)*.5:0),Number(row.points)):null;
  return {players,remaining,projection};
}

export function matchupInfo(snapshot:any,g:LiveMatchup){
  const home=lineup(snapshot,g.week,g.home.franchiseId),away=lineup(snapshot,g.week,g.away.franchiseId);
  const started=g.homePoints!==0||g.awayPoints!==0||[...home.players,...away.players].some(p=>p.slot>=0&&(p.phase==="post"||p.phase==="in"));
  const finished=g.complete||(home.remaining===0&&away.remaining===0);
  const status=finished?"Final":started?"Live":"Scheduled";
  const projected=home.projection!==null&&away.projection!==null;
  const margin=projected?home.projection!-away.projection!:g.homePoints-g.awayPoints;
  const strength=(g.home.power-g.away.power)/52;
  const chance=finished?null:Math.round(100/(1+Math.exp(-(strength+(started?margin/18:0)))));
  return {home,away,status,chance,close:status==="Live"&&Math.abs(g.homePoints-g.awayPoints)<=10};
}

export function ifScoresHold(d:LeagueDashboard){
  if(d.currentWeek>14||d.currentWeek!==d.completedWeek+1)return d;
  const table=d.standings.map(team=>({...team}));
  const games=d.matchups.filter(g=>g.week===d.currentWeek&&!g.complete);
  if(games.length*2!==table.length||!games.length||games.some(g=>!g.homePoints&&!g.awayPoints))return d;
  for(const g of games){
    for(const team of table){
      const home=team.franchiseId===g.home.franchiseId;
      if(!home&&team.franchiseId!==g.away.franchiseId)continue;
      const diff=home?g.homePoints-g.awayPoints:g.awayPoints-g.homePoints;
      team.points+=home?g.homePoints:g.awayPoints;
      if(diff>0)team.wins++;else if(diff<0)team.losses++;else team.ties++;
    }
  }
  table.sort((a,b)=>2*(b.wins-a.wins)+b.ties-a.ties||b.points-a.points);
  return {...d,standings:table,completedWeek:d.currentWeek};
}

export function highlights(snapshot:any,games:LiveMatchup[]){
  const starters=[],bench=[];
  for(const g of games)for(const team of [g.home,g.away]){
    const {players}=lineup(snapshot,g.week,team.franchiseId);
    for(const p of players){
      if(p.slot>=0){if(p.points>0)starters.push({...p,team:team.franchise});continue}
      const replaceable=players.filter(s=>s.slot>=0&&p.position&&s.position===p.position).sort((a,b)=>a.points-b.points)[0];
      if(replaceable&&p.points>replaceable.points)bench.push({...p,team:team.franchise,over:replaceable.name,gain:p.points-replaceable.points});
    }
  }
  return {starters:starters.sort((a,b)=>b.points-a.points).slice(0,5),bench:bench.sort((a,b)=>b.gain-a.gain).slice(0,5)};
}
