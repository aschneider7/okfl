import type {LeagueDashboard,LiveMatchup,LiveStanding} from "./liveLeague";

// One resolved bracket game. Sleeper takes a day or more to advance its bracket after the
// games finish, so a winner can come from the final score first. `official` says which it was.
export type BracketGame={
  key:string;side:"winners"|"losers";week:number;round:number;match:number;place:number|null;
  home:string|null;away:string|null;homeFrom:string;awayFrom:string;
  winner:string|null;loser:string|null;official:boolean;
};

const from=(source:any)=>source?.w?`Winner of game ${source.w}`:source?.l?`Loser of game ${source.l}`:"TBD";

export function resolveBrackets(snapshot:any,matchups:LiveMatchup[],standings:LiveStanding[]):BracketGame[]{
  const ids=new Map<number,string>((snapshot?.rosters??[]).map((row:any)=>[Number(row.roster_id),row.franchise_id]));
  const seed=new Map(standings.map((team,index)=>[team.franchiseId,index]));
  const games:BracketGame[]=[];
  for(const side of ["winners","losers"] as const){
    const results=new Map<number,BracketGame>();
    const rows=[...(snapshot?.[`${side}_bracket`]??[])].sort((a:any,b:any)=>a.r-b.r||a.m-b.m);
    for(const row of rows){
      const team=(slot:any,source:any)=>typeof slot==="number"?ids.get(slot)??null:
        source?.w?results.get(source.w)?.winner??null:source?.l?results.get(source.l)?.loser??null:null;
      const home=team(row.t1,row.t1_from),away=team(row.t2,row.t2_from),week=14+Number(row.r);
      let winner=row.w?ids.get(Number(row.w))??null:null;
      const official=Boolean(winner);
      if(!winner&&home&&away){
        const played=matchups.find(g=>g.week===week&&g.complete&&[g.home.franchiseId,g.away.franchiseId].includes(home)&&[g.home.franchiseId,g.away.franchiseId].includes(away));
        if(played){
          const gap=played.homePoints-played.awayPoints;
          // PO-004: a tied playoff game goes to the higher seed.
          winner=gap===0?((seed.get(home)??99)<(seed.get(away)??99)?home:away):gap>0?played.home.franchiseId:played.away.franchiseId;
        }
      }
      const game:BracketGame={key:`${side}-${row.m}`,side,week,round:Number(row.r),match:Number(row.m),place:row.p?Number(row.p):null,
        home,away,homeFrom:from(row.t1_from),awayFrom:from(row.t2_from),winner,loser:winner?(winner===home?away:home):null,official};
      results.set(game.match,game);
      games.push(game);
    }
  }
  return games;
}

export const titleGame=(game:BracketGame)=>game.side==="winners"&&(!game.place||game.place===1);

export function gameLabel(game:BracketGame|null|undefined){
  if(!game)return "";
  if(game.side==="losers")return "Consolation";
  if(game.place===1)return "Championship";
  if(game.place===3)return "Third place";
  if(game.place===5)return "Fifth place";
  return game.round===1?"Wild card":"Semifinal";
}

export function gameStakes(game:BracketGame){
  if(game.side==="losers")return "Decides draft-slot order for places 7–10.";
  if(game.place===1)return "Winner takes the title and the pot.";
  if(game.place)return "Winner picks a draft slot before the loser.";
  return game.round===1?"Winner reaches the semifinals. Loser is done.":"Winner plays for the title.";
}

const has=(game:BracketGame,id:string)=>game.home===id||game.away===id;

export function bracketGame(dashboard:LeagueDashboard,game:LiveMatchup){
  return dashboard.bracket?.find(row=>row.week===game.week&&has(row,game.home.franchiseId)&&has(row,game.away.franchiseId))??null;
}

/** Games in the earliest playoff week that still has an undecided title game. */
export function upcomingGames(dashboard:LeagueDashboard){
  const games=dashboard.bracket??[];
  const open=games.filter(game=>titleGame(game)&&!game.winner);
  if(!open.length)return [];
  const week=Math.min(...open.map(game=>game.week));
  return games.filter(game=>game.week===week&&game.home&&game.away&&!game.winner)
    .sort((a,b)=>Number(titleGame(b))-Number(titleGame(a))||a.side.localeCompare(b.side)*-1||(a.place??0)-(b.place??0));
}

export function champion(dashboard:LeagueDashboard){
  return dashboard.bracket?.find(game=>game.side==="winners"&&game.place===1)?.winner??null;
}

/** Teams sitting out the first playoff week. */
export function byeTeams(dashboard:LeagueDashboard,week:number){
  const bracket=(dashboard.bracket??[]).filter(titleGame);
  if(week!==15||!bracket.length)return [];
  const playing=new Set(bracket.filter(game=>game.round===1).flatMap(game=>[game.home,game.away]));
  const later=bracket.filter(game=>game.round===2).flatMap(game=>[game.home,game.away]);
  return dashboard.standings.filter((team,index)=>index<2&&later.includes(team.franchiseId)&&!playing.has(team.franchiseId));
}

export type PlayoffStatus={state:"alive"|"champion"|"out"|"consolation";label:string;detail:string;next:BracketGame|null;provisional:boolean};

export function playoffStatus(dashboard:LeagueDashboard,id:string):PlayoffStatus|null{
  const games=dashboard.bracket??[];
  if(!games.some(game=>game.side==="winners"))return null;
  const name=(team:string|null)=>dashboard.standings.find(row=>row.franchiseId===team)?.franchise??"TBD";
  const next=games.find(game=>has(game,id)&&!game.winner)??null;
  const versus=next?`${gameLabel(next)} vs ${name(next.home===id?next.away:next.home)}`:"";
  if(champion(dashboard)===id){
    const final=games.find(game=>game.side==="winners"&&game.place===1)!;
    return {state:"champion",label:"League champion",detail:"Hang the banner.",next:null,provisional:!final.official};
  }
  const loss=games.find(game=>titleGame(game)&&game.loser===id);
  if(loss)return {state:"out",label:"Eliminated",detail:`Lost to ${name(loss.winner)} in the ${gameLabel(loss).toLowerCase()}${loss.place===1?" game":""}${versus?` · Next: ${versus}`:""}`,next,provisional:!loss.official};
  if(games.some(game=>titleGame(game)&&has(game,id))){
    const won=games.filter(game=>titleGame(game)&&game.winner===id).at(-1);
    return {state:"alive",label:"Still alive",detail:versus?`Next: ${versus}`:"Waiting on an opponent",next,provisional:Boolean(won&&!won.official)};
  }
  return {state:"consolation",label:"Missed the playoffs",detail:versus?`Next: ${versus}`:"Playing for draft-slot order",next,provisional:false};
}

/** Head-to-head across the archive plus this season's finished games. */
export function seriesLine(data:any,dashboard:LeagueDashboard,a:string,b:string){
  let first=0,second=0;
  const count=(left:number,right:number)=>{if(left>right)first++;else if(right>left)second++};
  for(const row of data?.weekly_games??[])if(row.franchise_id===a&&row.opponent_id===b&&Number(row.season)!==2026)count(Number(row.score),Number(row.opp_score));
  for(const game of dashboard.matchups){
    if(!game.complete)continue;
    if(game.home.franchiseId===a&&game.away.franchiseId===b)count(game.homePoints,game.awayPoints);
    if(game.home.franchiseId===b&&game.away.franchiseId===a)count(game.awayPoints,game.homePoints);
  }
  if(!first&&!second)return "First recorded meeting.";
  const name=(id:string)=>dashboard.standings.find(row=>row.franchiseId===id)?.franchise??id;
  return first===second?`The recorded series is tied ${first}–${second}.`:`${name(first>second?a:b)} leads the recorded series ${Math.max(first,second)}–${Math.min(first,second)}.`;
}
