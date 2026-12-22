import {lineup,matchupInfo,winPercent} from "./gameDay.ts";
import {bracketGame,gameLabel,gameStakes,titleGame,upcomingGames,type BracketGame} from "./playoffs.ts";
import {fits} from "./projections.ts";
import type {LeagueDashboard,LiveStanding} from "./liveLeague";

export type BoardGame={key:string;label:string;stakes:string;title:boolean;week:number;home:LiveStanding;away:LiveStanding;
  homePoints:number;awayPoints:number;homeProjection:number|null;awayProjection:number|null;status:"Scheduled"|"Live"|"Final";chance:number|null};

/** This week's games, taken from the bracket when Sleeper has not posted playoff pairings yet. */
export function weekBoard(d:LeagueDashboard,snapshot:any,mine=""):BoardGame[]{
  const details=(game:BracketGame|null)=>({label:gameLabel(game),stakes:game?gameStakes(game):"",title:Boolean(game&&titleGame(game))});
  const posted=d.matchups.filter(game=>game.week===d.currentWeek);
  const games:BoardGame[]=posted.length?posted.map(game=>{
    const info=matchupInfo(snapshot,game);
    return {key:game.matchupId,...details(bracketGame(d,game)),week:game.week,home:game.home,away:game.away,homePoints:game.homePoints,awayPoints:game.awayPoints,
      homeProjection:info.home.projection,awayProjection:info.away.projection,status:info.status as BoardGame["status"],chance:info.chance};
  }):upcomingGames(d).flatMap(game=>{
    const team=(id:string|null)=>d.standings.find(row=>row.franchiseId===id);
    const home=team(game.home),away=team(game.away);
    if(!home||!away)return [];
    const live=snapshot?.feed?.week===game.week,left=live?lineup(snapshot,game.week,home.franchiseId):null,right=live?lineup(snapshot,game.week,away.franchiseId):null;
    const known=left?.projection!=null&&right?.projection!=null;
    return [{key:game.key,...details(game),week:game.week,home,away,homePoints:0,awayPoints:0,homeProjection:left?.projection??null,awayProjection:right?.projection??null,
      status:"Scheduled" as const,chance:known?winPercent(left!.projection!-right!.projection!,left!.variance+right!.variance):null}];
  });
  const isMine=(game:BoardGame)=>[game.home.franchiseId,game.away.franchiseId].includes(mine);
  return games.sort((a,b)=>Number(b.title)-Number(a.title)||Number(isMine(b))-Number(isMine(a)));
}

export type LineupNote={tone:"fix"|"watch"|"set";text:string};

/** The one lineup thing worth a manager's attention this week. */
export function lineupNote(snapshot:any,week:number,id:string):LineupNote|null{
  const {players}=lineup(snapshot,week,id);
  const starters=players.filter(p=>p.slot>=0&&(p.phase==="pre"||p.phase==="bye"));
  if(!starters.length)return null;
  const swaps=starters.flatMap(starter=>{
    const best=players.filter(p=>p.slot<0&&fits(starter.slotName,p.position)&&!p.unavailable).sort((a,b)=>b.projection-a.projection)[0];
    return best?[{starter,best,gain:best.projection-starter.projection}]:[];
  }).sort((a,b)=>Number(Boolean(b.starter.unavailable))-Number(Boolean(a.starter.unavailable))||b.gain-a.gain);
  const top=swaps[0],gone=starters.find(p=>p.unavailable);
  if(gone&&(!top||!top.starter.unavailable))return {tone:"fix",text:`${gone.name} is ${gone.unavailable==="Bye"?"on bye":gone.unavailable.toLowerCase()}, and nobody on your bench fits his spot.`};
  if(top?.starter.unavailable)return {tone:"fix",text:`${top.starter.name} is ${top.starter.unavailable==="Bye"?"on bye":top.starter.unavailable.toLowerCase()}. ${top.best.name} is your best replacement at ${top.best.projection.toFixed(1)} points.`};
  if(top&&top.gain>=2)return {tone:"fix",text:`${top.best.name} projects ${top.gain.toFixed(1)} points better than ${top.starter.name}.`};
  const watch=starters.filter(p=>p.injury).sort((a,b)=>b.projection-a.projection)[0];
  if(watch)return {tone:"watch",text:`Keep an eye on ${watch.name}: ${watch.injury!.charAt(0).toLowerCase()+watch.injury!.slice(1)}.`};
  return {tone:"set",text:"Your lineup looks set."};
}
