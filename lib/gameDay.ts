import {liveEstimate,type Forecast} from "./projections.ts";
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
    winners_bracket:feed.bracket??saved?.winners_bracket??[],
    losers_bracket:feed.losers??saved?.losers_bracket??[]
  };
}

// Last week's "Out" lingers until teams file a new report. More than two days before kickoff,
// trust the projections instead when a source still expects the player to score.
export function staleOut(injury:string|undefined,forecast:Forecast|undefined,kickoff:string|undefined,now=Date.now()){
  return injury==="Out"&&Date.parse(kickoff??"")-now>48*3600000&&Math.max(forecast?.sleeper??0,forecast?.espn??0)>=4;
}

const averages:Record<string,number>={QB:18,RB:13,WR:13,TE:10,K:8,DEF:7};
export function lineup(snapshot:any,week:number,id:string){
  const row=snapshot?.matchups?.find((r:any)=>r.week===week&&r.franchise_id===id);
  const feed=snapshot?.feed;
  const starters:string[]=row?.starters??[];
  const fullSchedule=feed?.teams&&Object.keys(feed.teams).length>=24;
  const players=Array.from(new Set<string>([...starters,...(row?.players??[])])).filter(pid=>pid&&pid!=="0").map(pid=>{
    const p=feed?.names[pid]??snapshot?.profiles?.[pid];
    const slot=starters.indexOf(pid);
    const points=Number(row.players_points?.[pid]??row.starters_points?.[slot]??0);
    const current=week===feed?.week;
    const phase=current?(feed.teams[p?.team]??(fullSchedule&&p?.team?"bye":undefined)):undefined;
    const forecast:Forecast|undefined=current?feed.forecasts?.[pid]:undefined;
    const left=phase==="post"?0:feed?.left?.[p?.team]??(phase==="in" ? .5 : 1);
    const reserve=snapshot.rosters?.find((r:any)=>r.franchise_id===id)?.reserve?.includes(pid);
    const doubtful=current&&phase==="pre"&&!reserve&&staleOut(p?.injury,forecast,feed?.kickoffs?.[p?.team]);
    const injury=doubtful?"Out last week, not cleared yet":p?.injury;
    const out=phase==="bye"||reserve||!doubtful&&["Out","IR","Suspended","PUP","NFI"].includes(p?.injury);
    const unavailable=phase==="bye"?"Bye":reserve?"IR":out?p.injury:!phase?"No game data":phase!=="pre"?"Locked":"";
    const base=forecast?.base??averages[p?.position]??8;
    const projection=out||!current?points:liveEstimate(base,points,left,phase);
    const deviation=Math.max(4,Math.min(13,base*.45+2));
    return {pid,name:p?.name??"Player "+pid,position:p?.position,team:p?.team,injury,opponent:feed?.opponents?.[p?.team],kickoff:feed?.kickoffs?.[p?.team],slot,slotName:feed?.slots?.[slot]??p?.position,points,phase,forecast,unavailable,projection,variance:out?0:deviation**2*left};
  });
  const active=players.filter(p=>p.slot>=0);
  const known=active.length>0&&active.every(p=>p.phase);
  const remaining=known?active.filter(p=>p.phase!=="post"&&p.variance>0).length:null;
  const projection=known?active.reduce((sum,p)=>sum+p.projection-p.points,Number(row.points)):null;
  const variance=active.reduce((sum,p)=>sum+p.variance,0);
  return {players,remaining,projection,variance};
}

export function winPercent(margin:number,variance:number){
  const signal=1.7*margin/Math.sqrt(Math.max(1,variance));
  return Math.max(1,Math.min(99,Math.round(100/(1+Math.exp(-signal)))));
}

export function matchupInfo(snapshot:any,g:LiveMatchup){
  const home=lineup(snapshot,g.week,g.home.franchiseId),away=lineup(snapshot,g.week,g.away.franchiseId);
  const started=g.homePoints!==0||g.awayPoints!==0||[...home.players,...away.players].some(p=>p.slot>=0&&(p.phase==="post"||p.phase==="in"));
  const finished=g.complete||(started&&home.remaining===0&&away.remaining===0);
  const status=finished?"Final":started?"Live":"Scheduled";
  const projected=home.projection!==null&&away.projection!==null;
  const margin=projected?home.projection!-away.projection!:g.homePoints-g.awayPoints;
  const strength=(g.home.power-g.away.power)/52;
  const chance=finished?null:projected?winPercent(margin,home.variance+away.variance):Math.round(100/(1+Math.exp(-(strength+(started?margin/18:0)))));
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
