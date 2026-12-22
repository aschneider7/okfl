import {SYNC_SEASON} from "./season.ts";

/** Projections for rostered players whose games have not started, one row per player and week. */
export function pregameRows(feed:any,now:Date){
  return (feed.matchups??[]).filter((row:any)=>row.week===feed.week).flatMap((row:any)=>{
    const franchise=feed.rosters.find((roster:any)=>roster.roster_id===row.roster_id)?.franchise_id;
    return (row.players??[]).flatMap((id:string)=>{
      const player=feed.names?.[id],forecast=feed.forecasts?.[id],kickoff=feed.kickoffs?.[player?.team];
      if(!franchise||!player||!forecast||!kickoff||feed.teams?.[player.team]!=="pre"||Date.parse(kickoff)<=now.getTime())return [];
      return [{season:SYNC_SEASON,week:feed.week,player_id:id,player_name:player.name,position:player.position,nfl_team:player.team,
        franchise_id:franchise,starter:Boolean(row.starters?.includes(id)),injury:player.injury??null,
        blended:forecast.base,sleeper:forecast.sleeper??null,espn:forecast.espn??null,sleeper_weight:forecast.weight??null,source:forecast.source??"",
        kickoff,captured_at:now.toISOString()}];
    });
  });
}
