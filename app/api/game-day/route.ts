import {SLEEPER_LEAGUE_ID,SYNC_SEASON,mapUsers,buildRosterMap,mapTransactions} from "@/lib/sleeperSync";

import {weeklyForecasts} from "@/lib/weeklyForecasts";
import {timeLeft,type Profile} from "@/lib/projections";

export const dynamic="force-dynamic";
const api="https://api.sleeper.app/v1";
const base=api+"/league/"+SLEEPER_LEAGUE_ID;

async function read(url:string,seconds=30){
  const response=await fetch(url,{next:{revalidate:seconds},signal:AbortSignal.timeout(7000)});
  if(!response.ok)throw new Error("Feed unavailable");
  return response.json();
}

// The full NFL directory is too large for the Next data cache. Keep only display fields.
type Player=Profile;
let directory:Promise<Record<string,Player>>|undefined;
let expires=0;
function players(){
  if(!directory||Date.now()>expires){
    expires=Date.now()+3600000;
    directory=fetch(api+"/players/nfl",{cache:"no-store",signal:AbortSignal.timeout(9000)})
      .then(async response=>{
        if(!response.ok)throw new Error("No directory");
        const result:Record<string,Player>={};
        for(const [id,p] of Object.entries<any>(await response.json())){
          result[id]={name:p.full_name||p.team||id,team:p.team,position:p.position,espn:p.espn_id,injury:p.injury_status};
        }
        return result;
      }).catch(()=>{expires=Date.now()+300000;return {}});
  }
  return directory;
}

async function schedule(week:number){
  const data=await read("https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates="+SYNC_SEASON+"&seasontype=2&week="+week);
  const teams:Record<string,string>={};
  const left:Record<string,number>={},teamIds:Record<string,string>={},opponents:Record<string,string>={},kickoffs:Record<string,string>={};
  for(const event of data.events){
    if(event.week?.number!==week||event.season?.year!==SYNC_SEASON)continue;
    for(const side of event.competitions[0].competitors){
      const code=side.team.abbreviation;
      const team=code==="WSH"?"WAS":code;
      teamIds[team]=String(side.team.id);
      const opp=event.competitions[0].competitors.find((c:any)=>c.team.id!==side.team.id)?.team.abbreviation;
      opponents[team]=(side.homeAway==="home"?"vs ":"@ ")+(opp==="WSH"?"WAS":opp);
      kickoffs[team]=event.date;
      teams[team]=event.status.type.completed?"post":event.status.type.state;
      left[team]=timeLeft(teams[team],event.status.period||1,event.status.clock??900);
      if(code==="WSH"){teams.WSH=teams.WAS;left.WSH=left.WAS;teamIds.WSH=teamIds.WAS;opponents.WSH=opponents.WAS;kickoffs.WSH=kickoffs.WAS}
    }
  }
  return {teams,left,teamIds,opponents,kickoffs};
}

export async function GET(){
  try{
    const [state,league,users,rosters,directory,bracket]=await Promise.all([
      read(api+"/state/nfl",300),read(base),read(base+"/users",3600),read(base+"/rosters"),
      players(),read(base+"/winners_bracket").catch(()=>null)
    ]);
    const active=Number(state.season)===SYNC_SEASON&&state.season_type==="regular"&&["in_season","post_season"].includes(league.status);
    const week=Math.min(18,Math.max(1,Number(league.settings.leg)||1,active?Number(state.week):1));
    const {userToFranchise}=mapUsers(users,{userById:{},aliasMap:{}});
    const {rosterToFranchise:ids}=buildRosterMap(rosters,userToFranchise,{});
    const weeks=[...new Set([week,Math.max(1,week-1),Math.max(1,week-2)])];
    const [groups,scores,transactions]=await Promise.all([
      Promise.all(weeks.map(async w=>{
        const rows=await read(base+"/matchups/"+w);
        if(!Array.isArray(rows)||(!rows.length&&w<week)||(rows.length>0&&rows.length!==rosters.length))throw new Error("Incomplete matchups");
        return rows.map(row=>({...row,week:w,points:row.custom_points??row.points}));
      })),
      schedule(week).catch(()=>({teams:{},left:{},teamIds:{},opponents:{},kickoffs:{}})),
      read(base+"/transactions/"+week,120).catch(()=>[])
    ]);
    const matchups=groups.flat();
    const completed=transactions.filter((tx:any)=>tx.status==="complete");
    const moves=mapTransactions([completed],ids);
    const names:Record<string,Player>={};
    const include=(id:string)=>{if(directory[id])names[id]=directory[id]};
    for(const row of matchups)for(const id of row.players??[])include(id);
    for(const tx of completed)for(const id of [...Object.keys(tx.adds??{}),...Object.keys(tx.drops??{})])include(id);
    const history=matchups.filter(row=>row.week<week&&row.week<=Number(league.settings.last_scored_leg));
    const forecasts=await weeklyForecasts(SYNC_SEASON,week,league.scoring_settings,names,history,scores.teamIds).catch(()=>({}));
    return Response.json({
      active,week,...scores,forecasts,slots:league.roster_positions,names,matchups,bracket,finished:league.status==="complete",
      rosters:rosters.map((r:any)=>({roster_id:r.roster_id,franchise_id:ids[r.roster_id],settings:r.settings,reserve:r.reserve??[]})),
      transactions:moves.mapped.map(({transaction_id,adds,drops,status,created,type,leg,roster_ids})=>({transaction_id,adds,drops,status,created,type,leg,roster_ids})),trades:moves.mappedTrades,
      lastScored:Number(league.settings.last_scored_leg)||0
    },{headers:{"Cache-Control":"public, s-maxage=20, must-revalidate"}});
  }catch{
    return Response.json({error:"Score feed temporarily unavailable"},{status:503});
  }
}
