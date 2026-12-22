import {highlights} from "./gameDay.ts";
import {bracketGame,gameLabel,gameStakes,titleGame,upcomingGames} from "./playoffs.ts";
import type {AwardsRace} from "@/lib/leagueAwards";
import type {LeagueDashboard} from "@/lib/liveLeague";
import type {PowerRanking} from "@/lib/powerRankings";

export type RecapSection={key:string;label:string;body:string};
export type CommissionerRecap={id?:string;season:number;week:number;status:"draft"|"published";headline:string;dek:string;quote:string;sections:RecapSection[];publishedAt?:string|null;updatedAt?:string|null;updatedBy?:string|null};

const score=(value:number)=>value.toFixed(2);

export function recapWeek(d:LeagueDashboard){
  return Math.max(d.completedWeek,...d.matchups.filter(g=>g.complete).map(g=>g.week));
}

export function generateCommissionerRecap(dashboard:LeagueDashboard,awards:AwardsRace|null,_power:PowerRanking[],week:number,snapshot?:any,archive?:any):CommissionerRecap{
  const games=dashboard.matchups.filter(g=>g.week===week&&g.complete);
  const rank=(row:{playoff:ReturnType<typeof bracketGame>})=>!row.playoff?0:titleGame(row.playoff)?-1:1;
  // Last season's finishes turn an elimination into a story: champions dethroned, last place to the semis.
  const finishes=(archive?.season_finishes??[]).filter((row:any)=>Number(row.season)===2025);
  const finish=(id:string)=>Number(finishes.find((row:any)=>row.franchise_id===id)?.finish)||0;
  const results=games.map(g=>{
    const home=g.homePoints>=g.awayPoints;
    return {winner:home?g.home:g.away,loser:home?g.away:g.home,high:Math.max(g.homePoints,g.awayPoints),
      low:Math.min(g.homePoints,g.awayPoints),playoff:bracketGame(dashboard,g),gap:Math.round(Math.abs(g.homePoints-g.awayPoints)*100)/100};
  }).sort((a,b)=>rank(a)-rank(b)||a.gap-b.gap);
  const byGap=[...results].sort((a,b)=>a.gap-b.gap);
  const close=byGap[0],blowout=byGap.at(-1);
  const knockouts=results.filter(row=>row.playoff&&titleGame(row.playoff)&&row.gap);
  const dethroned=knockouts.find(row=>finish(row.loser.franchiseId)===1);
  const {starters,bench}=highlights(snapshot,games);
  const star=starters.find(p=>!p.name.startsWith("Player "))??awards?.weeklyLeaders[String(week)]?.[0];
  const bestLoss=[...results].filter(r=>r.gap>0).sort((a,b)=>b.low-a.low)[0];
  const stories=results.map(({winner,loser,high,low,gap,playoff},i)=>{
    const w=winner.franchise,l=loser.franchise;
    if(gap&&playoff&&titleGame(playoff)){
      const mistake=bench.find(b=>b.team===l&&Math.round(b.gain*100)>Math.round(gap*100));
      const lead=`${gameLabel(playoff)}: ${w} beat ${l}, ${score(high)}–${score(low)}.`;
      if(playoff.place===1)return `${lead} ${w} is your 2026 OKFL champion. ${l} played the whole damn season to finish second.`;
      const parts=[lead];
      if(finish(loser.franchiseId)===1)parts.push(`The defending champion is out. ${l} can return the trophy by mail.`);
      else parts.push(gap<1?`${score(gap)} points. ${l}’s season ended by less than one lousy catch.`:`${l}’s season is over. The group chat has been notified.`);
      if(mistake)parts.push(`${l} sat ${mistake.name} for ${mistake.over}. That was ${score(mistake.gain)} points, and ${score(gap)} would’ve kept the season alive. Fucking brutal.`);
      parts.push(finish(winner.franchiseId)===10?`${w} finished dead last in 2025 and is now ${playoff.round===1?"one win from the title game":"playing for the title"}. This league is a disease.`:`${w} is ${playoff.round===1?"on to the semifinals":"playing for the title"}.`);
      if(!playoff.official&&gap<1)parts.push("Stat corrections are still in play, so nobody buy a banner yet.");
      return parts.join(" ");
    }
    if(!gap)return `${w} and ${l} tied at ${score(high)}. Two quarterbacks apiece and nobody could find one more damn yard.`;
    const line=`${playoff?gameLabel(playoff)+": ":""}${w} beat ${l}, ${score(high)}–${score(low)}.${playoff?" "+gameStakes(playoff):""}`;
    const mistake=bench.find(b=>b.team===l&&Math.round(b.gain*100)>Math.round(gap*100));
    if(mistake)return line+` ${l} sat ${mistake.name} for ${mistake.over}. That’s ${score(mistake.gain)} points on the bench in a ${score(gap)}-point loss. The call was coming from inside the fucking lineup.`;
    if(gap<1)return line+` The margin was ${score(gap)}. One catch for zero yards would’ve flipped it. That’s right. Catch the fucking ball, fall down immediately, become a legend.`;
    if(gap<5)return line+` Somewhere, ${l} is looking up how the NFL defines a lateral. That’s how you know it’s been a shit week.`;
    if(gap>=30)return line+` Take ${Math.floor(gap/6-.001)} touchdowns off ${w}’s score and ${l} still loses. At some point you’ve got to stop blaming the kicker.`;
    const lines=[
      `${l} needed ${score(gap)} more just to tie. Good news for the group chat, though. The trade offers are about to get desperate.`,
      `The exact difference was ${score(gap)}. In the postgame press conference, that translates to “I almost started him.”`,
      `${w} gets the win. ${l} gets a full week to explain why the projections were bullshit and the start/sit advice was somehow binding.`,
      `That’s a ${score(gap)}-point invoice for ${l}. Payment is due the next time somebody posts the standings.`,
      `${l} gets to spend Tuesday doing the only thing worse than losing by ${score(gap)}. Deciding whether a third-string running back is worth $37.`
    ];
    return line+" "+lines[(week+i)%lines.length];
  });
  const sections:RecapSection[]=[{key:"matchups",label:"The group chat, with receipts",body:stories.join("\n\n")||"Waiting on final scores."}];
  if(knockouts.length){
    const next=upcomingGames(dashboard).filter(game=>titleGame(game)&&game.week===week+1);
    const name=(id:string|null)=>dashboard.standings.find(team=>team.franchiseId===id)?.franchise??"TBD";
    sections.push({key:"knockouts",label:"Pour one out",body:`Eliminated this week: ${knockouts.map(row=>row.loser.franchise).join(" and ")}.${next.length?` Still standing: ${next.map(game=>`${name(game.home)} vs ${name(game.away)}`).join(", and ")}.`:""}`});
  }
  if(star)sections.push({key:"awards",label:"Somebody earned their damn spot",body:`${star.name} put up ${score(star.points)} points. ${"pid" in star?star.team+" actually started him. A surprisingly important part of fantasy football.":"Please check your bench before celebrating."}`});
  if(bench.length){
    const b=bench[0];
    sections.push({key:"bench",label:"Hindsight is a real asshole",body:`${b.team} got ${score(b.points-b.gain)} from ${b.over}. ${b.name} scored ${score(b.points)} from the comfort of the bench. That’s ${score(b.gain)} points of premium, completely useless depth.`});
  }
  if(bestLoss){
    const beaten=results.filter(r=>r.high<bestLoss.low).length;
    if(beaten)sections.push({key:"luck",label:"Schedule screwed",body:`${bestLoss.loser.franchise} scored ${score(bestLoss.low)}. That beats ${beaten} of this week’s winning teams. ${bestLoss.playoff&&titleGame(bestLoss.playoff)?"In a knockout game, that’s worth exactly jack shit.":"Unfortunately, the schedule had other plans and apparently a personal grudge."}`});
  }
  if(week===dashboard.completedWeek&&week<=14&&dashboard.standings.length===10){
    const [inside,outside]=dashboard.standings.slice(5,7);
    sections.push({key:"playoffs",label:"The cut line",body:`${inside.franchise} ${week===14?"took":"holds"} sixth at ${inside.wins}–${inside.losses}. ${outside.franchise} ${week===14?"finished":"sits"} seventh at ${outside.wins}–${outside.losses}. ${week===14?"One gets a playoff game. The other gets to tell everyone how dangerous they would’ve been.":"There are "+(14-week)+" weeks left to make this someone else’s problem."}`});
  }
  return {season:2026,week,status:"draft",
    headline:dethroned?`${dethroned.winner.franchise} ends ${dethroned.loser.franchise}’s title defense`:!close?"Week "+week+" results":!close.gap?"A dead heat and two very annoyed managers":close.gap<5?`${close.winner.franchise} survives by ${score(close.gap)}. Check on ${close.loser.franchise}.`:`${blowout!.winner.franchise} puts ${blowout!.loser.franchise} on the wrong end of a ${score(blowout!.gap)}-point beating`,
    dek:`Week ${week} after dark · ${knockouts.length?`${knockouts.length} knockout ${knockouts.length===1?"game":"games"}${games.length>knockouts.length?`, ${games.length-knockouts.length} for draft position`:""}`:`${games.length} final matchups`}. ${week>14?"Playoff football, where the bench regrets last until September.":"Full PPR. Zero points for a really good excuse."}`,
    quote:close&&close.gap<1?"One point per reception. Zero for repeatedly refreshing the damn app.":"",sections};
}
export function normalizeRecap(value:any):CommissionerRecap{
  return {id:value?.id?String(value.id):undefined,season:Number(value?.season)||2026,week:Math.max(1,Math.min(18,Number(value?.week)||1)),status:value?.status==="published"?"published":"draft",headline:String(value?.headline||"").trim().slice(0,180),dek:String(value?.dek||"").trim().slice(0,400),quote:String(value?.quote||"").trim().slice(0,500),sections:(Array.isArray(value?.sections)?value.sections:[]).slice(0,8).map((row:any,index:number)=>({key:String(row?.key||`section-${index}`).slice(0,40),label:String(row?.label||"Section").trim().slice(0,80),body:String(row?.body||"").trim().slice(0,8000)})),publishedAt:value?.published_at??value?.publishedAt??null,updatedAt:value?.updated_at??value?.updatedAt??null,updatedBy:value?.updated_by_name??value?.updatedBy??null};
}
