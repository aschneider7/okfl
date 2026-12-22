import type {LeagueDashboard} from "@/lib/liveLeague";
import {champion,gameLabel,gameStakes,playoffStatus,seriesLine,titleGame,upcomingGames} from "@/lib/playoffs";

/** What every playoff and consolation game this week decides. Renders nothing before the playoffs. */
export function Stakes({dashboard:d,data}:{dashboard:LeagueDashboard;data:any}){
  if(!d.bracket?.length)return null;
  const name=(id:string|null)=>d.standings.find(team=>team.franchiseId===id)?.franchise??"TBD";
  const winner=champion(d),games=upcomingGames(d);
  if(winner)return <section className="stakes"><header><h2>{name(winner)} won the 2026 title</h2></header><p>The season is over. Next up is keepers and the draft.</p></section>;
  if(!games.length)return null;
  const title=games.filter(titleGame),rest=games.filter(game=>!titleGame(game));
  const out=d.standings.filter(team=>playoffStatus(d,team.franchiseId)?.state==="out");
  const provisional=d.bracket.some(game=>titleGame(game)&&game.winner&&!game.official);
  return <section className="stakes" aria-label="Playoff stakes">
    <header><h2>What’s at stake</h2><small>Week {games[0].week}</small></header>
    <div className="stakesTitle">{title.map(game=><article key={game.key}>
      <small>{gameLabel(game)}</small><h3>{name(game.home)} vs {name(game.away)}</h3>
      <p>{gameStakes(game)} {seriesLine(data,d,game.home!,game.away!)}</p>
    </article>)}</div>
    {rest.map(game=><p className="stakesRow" key={game.key}><small>{gameLabel(game)}</small><b>{name(game.home)} vs {name(game.away)}</b><span>{gameStakes(game)}</span></p>)}
    {(out.length>0||provisional)&&<footer>{out.length>0&&<span>Knocked out: <b>{out.map(team=>team.franchise).join(", ")}</b></span>}
      {provisional&&<span>Pairings are based on final scores until Sleeper advances the bracket.</span>}</footer>}
  </section>;
}
