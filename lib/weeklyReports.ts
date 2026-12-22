import {lineup} from "./gameDay.ts";
import type {LeagueDashboard,LiveMatchup} from "./liveLeague";

type Player=ReturnType<typeof lineup>["players"][number];
type Origin="Draft"|"Trade"|"Waivers";
export function grade(value:number){
  return value>=95?"A":value>=88?"B":value>=80?"C":value>=70?"D":"F";
}

// Take the best at each fixed position first, then fill FLEX from the remaining skill players.
function bestLineup(players:Player[]){
  const pool=players.filter(p=>p.position).sort((a,b)=>b.points-a.points);
  const picks:Player[]=[];
  for(const slot of ["QB","QB","RB","RB","WR","WR","WR","TE","K","DEF","FLEX"]){
    const i=pool.findIndex(p=>slot==="FLEX"?["RB","WR","TE"].includes(p.position):slot===p.position);
    if(i<0)return null;
    picks.push(...pool.splice(i,1));
  }
  return picks;
}

function origins(snapshot:any,week:number,id:string){
  const sources=new Map<string,Origin>();
  for(const draft of snapshot?.drafts??[])for(const pick of draft.picks??[]){
    if(pick.franchise_id===id)sources.set(String(pick.player_id),"Draft");
  }
  const moves=(snapshot?.transactions??[]).filter((t:any)=>t.status==="complete"&&Number(t.week??t.leg)<=week)
    .sort((a:any,b:any)=>Number(a.created_at_ms??a.created)-Number(b.created_at_ms??b.created));
  for(const move of moves)for(const add of move.adds??[]){
    if(add.franchise_id===id)sources.set(String(add.player_id),move.type==="trade"?"Trade":"Waivers");
  }
  return sources;
}

export function weeklyReports(d:LeagueDashboard,snapshot:any,week:number){
  const games=d.matchups.filter(g=>g.week===week&&g.complete);
  const entries=games.flatMap(g=>[g.home,g.away].map(team=>{
    const home=g.home===team;
    const {players}=lineup(snapshot,week,team.franchiseId);
    return {team,players,score:home?g.homePoints:g.awayPoints,against:home?g.awayPoints:g.homePoints,opponent:home?g.away:g.home};
  }));
  const starts=entries.flatMap(e=>e.players.filter(p=>p.slot>=0));
  return entries.map(({team,players,score,against,opponent})=>{
    const actual=players.filter(p=>p.slot>=0);
    const optimal=players.every(p=>p.position)?bestLineup(players):null;
    const total=(list:Player[])=>list.reduce((s,p)=>s+p.points,0);
    const lost=optimal?Math.max(0,Math.round((total(optimal)-total(actual))*100)/100):null;
    const efficiency=lost!=null&&total(actual)+lost>0?100*total(actual)/(total(actual)+lost):null;
    const source=origins(snapshot,week,team.franchiseId);
    const categories=(["Draft","Trade","Waivers"] as Origin[]).map(label=>{
      const group=actual.filter(p=>source.get(p.pid)===label);
      const expected=group.reduce((sum,p)=>{
        const peers=starts.filter(other=>other.position===p.position);
        return sum+total(peers)/peers.length;
      },0);
      const points=total(group);
      return {label,points,players:group,grade:expected>0?grade(85*points/expected):"—",expected};
    });
    const missed=optimal?.filter(p=>p.slot<0)??[];
    const sat=actual.filter(p=>optimal&&!optimal.includes(p));
    const allPlay=entries.filter(e=>e.score<score).length;
    return {week,team,score,against,opponent,allPlay,efficiency,lost,missed,sat,categories,actual,
      letter:efficiency==null?"—":grade(efficiency)};
  }).sort((a,b)=>(b.efficiency??-1)-(a.efficiency??-1)||b.score-a.score);
}

export type Reports=ReturnType<typeof weeklyReports>;
export function weeklyAwards(rows:Reports){
  const awards:{title:string;name:string;story:string}[]=[];
  if(!rows.length)return awards;
  const high=[...rows].sort((a,b)=>b.score-a.score)[0];
  const low=[...rows].sort((a,b)=>a.score-b.score)[0];
  const worst=[...rows].sort((a,b)=>(b.lost??0)-(a.lost??0))[0];
  const lucky=rows.filter(r=>r.score>r.against).sort((a,b)=>a.allPlay-b.allPlay)[0];
  const hurt=rows.filter(r=>r.score<r.against).sort((a,b)=>b.score-a.score)[0];
  const best=rows[0];
  const squeaker=rows.filter(r=>r.score>r.against&&r.score-r.against<5).sort((a,b)=>(a.score-a.against)-(b.score-b.against))[0];
  const add=(title:string,r:Reports[number],story:string)=>awards.push({title,name:r.team.franchise,story});
  if(best.efficiency!=null)add("Manager of the week",best,`${best.efficiency.toFixed(1)}% of the best available lineup. ${best.score.toFixed(2)} on the board.`);
  if(squeaker)add("Stat correction watch",squeaker,"Won by "+(squeaker.score-squeaker.against).toFixed(2)+" over "+squeaker.opponent.franchise+". Nobody breathe until Thursday.");
  add("High roller",high,`${high.score.toFixed(2)} points against ${high.opponent.franchise}. Somebody check the salary cap.`);
  if(worst.lost&&worst.lost>0)add("Dumbass of the week",worst,`${worst.lost.toFixed(2)} points left on the bench. ${worst.missed[0]?.name} had a great view.`);
  if(hurt)add("Bad beat",hurt,`${hurt.score.toFixed(2)} points beat ${hurt.allPlay} of ${rows.length-1} other teams. Unfortunately, the schedule picked ${hurt.opponent.franchise}.`);
  if(lucky&&lucky.allPlay<rows.length/2)add("The Houdini",lucky,`Beat only ${lucky.allPlay} other scores and still got the W. Delete the evidence.`);
  add("Participation trophy",low,`${low.score.toFixed(2)} points. At least the lineup made it to the stadium.`);
  const waiver=rows.flatMap(r=>r.categories[2].players.map(p=>({r,p}))).sort((a,b)=>b.p.points-a.p.points)[0];
  if(waiver&&waiver.p.points>0)add("Waiver wizard",waiver.r,`${waiver.p.name} put up ${waiver.p.points.toFixed(2)} after arriving via waivers or free agency.`);
  return awards;
}

export type Tick={time:number;chance:number;home:number;away:number};
export function recordTick(history:Tick[],next:Tick){
  const last=history.at(-1);
  if(last&&last.chance===next.chance&&last.home===next.home&&last.away===next.away)return history;
  return [...history,next].slice(-720);
}
export function gameKey(game:LiveMatchup){
  return ["okfl",2026,game.matchupId,game.home.franchiseId,game.away.franchiseId].join("-");
}
