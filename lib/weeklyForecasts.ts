import {blend,scoreProjection,type Profile} from "./projections";

const positions:Record<number,string>={1:"QB",2:"RB",3:"WR",4:"TE",5:"K",16:"DEF"};
const key=(name:string,pos:string)=>pos+":"+name.toLowerCase().replace(/\s+(jr\.?|sr\.?|ii|iii|iv)$/,"").replace(/[^a-z0-9]/g,"");
const cache=new Map<string,{until:number;value:Promise<Map<string,number>>}>();
function cached(id:string,seconds:number,load:()=>Promise<Map<string,number>>){
  const prior=cache.get(id);
  if(prior&&prior.until>Date.now())return prior.value;
  const value=load().catch(()=>{cache.delete(id);return new Map<string,number>()});
  cache.set(id,{value,until:Date.now()+seconds*1000});
  return value;
}
async function json(url:string,headers?:Record<string,string>){
  const r=await fetch(url,{headers,cache:"no-store",signal:AbortSignal.timeout(6000)});
  if(!r.ok)throw Error("Projection source unavailable");
  return r.json();
}

export async function weeklyForecasts(season:number,week:number,rules:Record<string,number>,names:Record<string,Profile>,rows:any[],teamIds:Record<string,string>){
  const weeks=[week,week-1,week-2].filter(w=>w>0);
  const [espn,...sleeper]=await Promise.all([
    cached("espn"+season+"-"+week,300,async()=>{
      const filter={players:{limit:800,sortPercOwned:{sortAsc:false,sortPriority:1},filterStatsForScoringPeriodIds:{value:weeks}}};
      const result=await json("https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/"+season+"/segments/0/leaguedefaults/3?view=kona_player_info&scoringPeriodId="+week,{"X-Fantasy-Filter":JSON.stringify(filter)});
      const scores=new Map<string,number>();
      for(const {player:p} of result.players){
        const pos=positions[p.defaultPositionId];
        for(const stat of p.stats??[]){
          if(stat.seasonId!==season||stat.statSourceId!==1||!Number.isFinite(stat.appliedTotal))continue;
          const prefix=stat.scoringPeriodId+":";
          scores.set(prefix+p.id,stat.appliedTotal);
          scores.set(prefix+key(p.fullName,pos),stat.appliedTotal);
          if(pos==="DEF")scores.set(prefix+"DEF:"+p.proTeamId,stat.appliedTotal);
        }
      }
      return scores;
    }),
    ...weeks.map(w=>cached("sleeper"+season+"-"+w,w===week?300:86400,async()=>{
      const params=Object.values(positions).map(p=>"&position[]="+p).join("");
      const result=await json("https://api.sleeper.com/projections/nfl/"+season+"/"+w+"?season_type=regular"+params);
      const scores=new Map<string,number>();
      for(const row of result){
        if(Number(row.week)!==w||Number(row.season)!==season)continue;
        const score=scoreProjection(row.stats,rules);
        if(score!=null&&Number.isFinite(score))scores.set(String(row.player_id),score);
      }
      return scores;
    }))
  ]);
  function lookup(p:Profile,w:number){
    const prefix=w+":";
    if(p.position==="DEF")return espn.get(prefix+"DEF:"+teamIds[p.team])??null;
    return (p.espn?espn.get(prefix+p.espn):undefined)??espn.get(prefix+key(p.name,p.position))??null;
  }
  const errors:Record<string,number[][]>={},recent:Record<string,number[]>={};
  for(const row of rows){
    const index=weeks.indexOf(row.week);
    if(index<1)continue;
    for(const [id,points] of Object.entries<number>(row.players_points??{})){
      const player=names[id];
      if(!player||!Number.isFinite(points))continue;
      (recent[id]??=[]).push(points);
      const a=sleeper[index].get(id),b=lookup(player,row.week);
      if(a==null||b==null||!row.starters?.includes(id))continue;
      (errors[player.position]??=[]).push([Math.abs(a-points),Math.abs(b-points)]);
    }
  }
  return Object.fromEntries(Object.entries(names).map(([id,p])=>[id,blend(p.position,sleeper[0].get(id)??null,lookup(p,week),errors[p.position]??[],recent[id]??[])]));
}
