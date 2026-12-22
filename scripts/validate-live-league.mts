import assert from "node:assert/strict";
import {buildLeagueDashboard,simulatePlayoffOdds} from "../lib/liveLeague.ts";
import {buildAwardsRace} from "../lib/leagueAwards.ts";
import {mergeLiveFranchiseData} from "../lib/liveFranchiseData.ts";

const franchises=Array.from({length:10},(_,index)=>({id:`F${String(index+1).padStart(2,"0")}`,name:`Team ${index+1}`,display_name:`Team ${index+1}`,current_manager:`Manager ${index+1}`,original_manager:`Manager ${index+1}`}));
const power=franchises.map((team,index)=>({rank:index+1,franchiseId:team.id,franchise:team.name,manager:team.current_manager,score:90-index*5,tier:"Contender",movement:0,previousRank:index+1,record:"0-0",dimensions:[],strength:{key:"power",label:"Power",score:90-index*5,weight:100,detail:"Test"},concern:{key:"power",label:"Power",score:90-index*5,weight:100,detail:"Test"},summary:"Test"}));
const rosters=franchises.map((team,index)=>({roster_id:index+1,franchise_id:team.id,franchise:team.name,players:[`P${index+1}`],settings:{wins:index<5?1:0,losses:index<5?0:1,fpts:120-index,fpts_decimal:0}}));
const matchups=[...Array.from({length:5},(_,index)=>[{week:1,matchup_id:index+1,franchise_id:franchises[index].id,points:120-index,players_points:{[`P${index+1}`]:30-index}},{week:1,matchup_id:index+1,franchise_id:franchises[9-index].id,points:100-index,players_points:{[`P${10-index}`]:20-index}}]).flat(),...Array.from({length:5},(_,index)=>[{week:2,matchup_id:index+1,franchise_id:franchises[index].id,points:0},{week:2,matchup_id:index+1,franchise_id:franchises[9-index].id,points:0}]).flat()];
const snapshot={synced_at:new Date().toISOString(),rosters,matchups,trades:[],transactions:[{status:"complete",type:"waiver",roster_ids:[1],adds:[{player_id:"P1"}]}]};
const dashboard=buildLeagueDashboard(snapshot,power,franchises);
assert.equal(dashboard.standings.length,10);
assert.equal(dashboard.completedWeek,1);
assert.equal(dashboard.currentWeek,2);
assert.equal(dashboard.matchups.length,10);
const odds=simulatePlayoffOdds(dashboard,1000);
assert.equal(odds.length,10);
assert.ok(Math.abs(odds.reduce((sum,team)=>sum+team.playoff,0)-600)<0.01,"Six playoff berths must be awarded in every simulation.");
assert.ok(Math.abs(odds.reduce((sum,team)=>sum+team.champion,0)-100)<0.01,"Every simulation must produce one champion.");
assert.ok(Math.abs(odds.reduce((sum,team)=>sum+team.projectedWins,0)-70)<0.01,"The simulator must fill every missing regular-season matchup through Week 14.");
assert.ok(odds.every((team)=>team.playoff>=0&&team.playoff<=100&&team.champion>=0&&team.champion<=100));
const preseasonSnapshot={...snapshot,rosters:rosters.map((roster)=>({...roster,settings:{wins:0,losses:0,ties:0,fpts:0,fpts_decimal:0}})),matchups:[]};
const preseasonDashboard=buildLeagueDashboard(preseasonSnapshot,power,franchises);
const preseasonOdds=simulatePlayoffOdds(preseasonDashboard,5000);
assert.ok(preseasonOdds.every((team)=>team.playoff>10&&team.playoff<95),"Preseason playoff odds must preserve meaningful uncertainty.");
assert.ok(preseasonOdds.every((team)=>team.projectedWins>=4.5&&team.projectedWins<=9.5),"Preseason projected records must remain within a realistic range.");
const liveWeekDashboard=buildLeagueDashboard({...preseasonSnapshot,nfl_state:{week:1},matchups:matchups.slice(0,10)},power,franchises);
assert.equal(liveWeekDashboard.completedWeek,0,"An in-progress scoring week must not be treated as final.");
const directory=Object.fromEntries(franchises.map((_,index)=>[`P${index+1}`,{full_name:`Player ${String.fromCharCode(65+index)}`,position:index<3?"QB":"WR",team:"TST"}]));
const awards=buildAwardsRace(snapshot,directory,power,dashboard);
assert.equal(awards.playerRaces.length,4);
assert.equal(awards.managerRaces.length,2);
assert.equal(awards.weeklyLeaders["1"].length,5);
assert.equal(awards.playerRaces[0].candidates[0].name,"Player A");
const archiveData:any={
  franchises,
  franchise_metrics:franchises.map((team)=>({franchise_id:team.id,franchise:team.name,wins:10,losses:10,ties:0,pf:2000,pa:2000,win_pct:50,avg_score:100,trade_count:5,championships:0,runner_ups:0,average_finish:5,legacy_score:50,legacy_tier:"Test",profile_labels:[],season_finishes:[],keeper_count:0,draft_picks:0,late_round_hits:0,draft_positions:{},bottom_three:0,best_finish:1,worst_finish:10})),
  regular_standings:[],weekly_games:[],players:[],trades:[],trade_analysis:[],draft_picks:[],draft_grades:[],keepers:[],rules:[],season_finishes:[],championship_history:[],round_values:[],transactions:[],manager_seasons:[],metadata:{}
};
const merged=mergeLiveFranchiseData(archiveData,dashboard,{...snapshot,trades:[{sides:[{franchise_id:"F01"},{franchise_id:"F02"}]}]});
const firstMetric=merged.franchise_metrics.find((row:any)=>row.franchise_id==="F01");
assert.equal(firstMetric.wins,11,"The current Sleeper win must be added to the archived career record.");
assert.equal(firstMetric.losses,10);
assert.equal(firstMetric.pf,2120,"Current points for must be added exactly once.");
assert.equal(firstMetric.pa,2100,"Current points against must be added exactly once.");
assert.equal(firstMetric.trade_count,6,"Current-season trades must update the franchise profile.");
assert.equal(merged.regular_standings.filter((row:any)=>row.season===2026).length,10);
assert.equal(merged.weekly_games.filter((row:any)=>row.season===2026).length,10);
assert.equal(mergeLiveFranchiseData(merged,dashboard,snapshot),merged,"A certified 2026 archive must prevent live double-counting.");
console.log({live_teams:dashboard.standings.length,simulations:1000,playoff_slots:6,award_races:awards.playerRaces.length+awards.managerRaces.length,live_franchise_records:merged.franchise_metrics.length});

import {mergeScores,matchupInfo,ifScoresHold,highlights} from "../lib/gameDay.ts";
const feed={
  week:2,rosters,teams:{TST:"in"},names:{P1:{name:"First",team:"TST",position:"QB"},B:{name:"Backup",position:"QB"}},
  matchups:matchups.slice(10).map((row,i)=>({...row,roster_id:franchises.findIndex(f=>f.id===row.franchise_id)+1,
    points:i===0?0:10,starters:i===0?["P1"]:[],players:i===0?["P1","B"]:[],players_points:{P1:0,B:18}})),
  transactions:[],trades:[],bracket:[]
};
const combined=mergeScores(snapshot,feed);
const scoring=buildLeagueDashboard(combined,power,franchises);
const games=scoring.matchups.filter(g=>g.week===2);
assert.equal(games.length,5);
assert.equal(matchupInfo(combined,games[0]).status,"Live");
assert.equal(matchupInfo(combined,games[0]).home.remaining,1);
assert.equal(highlights(combined,games).bench[0].gain,18);
assert.equal(scoring.completedWeek,1);
assert.equal(scoring.standings[0].streak,"W1");
const held=ifScoresHold(scoring);
assert.equal(held.standings.filter(t=>t.ties===1).length,8);
assert.equal(scoring.standings.filter(t=>t.ties===1).length,0);
const corrected=mergeScores(combined,{...feed,matchups:feed.matchups.map(row=>({...row,points:9}))});
assert.equal(corrected.matchups.length,20);
assert.equal(corrected.matchups.at(-1).points,9);
const postseason=buildLeagueDashboard({...combined,feed:{week:16,lastScored:15},rosters:rosters.map(r=>({...r,settings:{wins:7,losses:7}})),matchups:feed.matchups.map(row=>({...row,week:15}))},power,franchises);
assert.equal(postseason.currentWeek,16);
assert.equal(postseason.completedWeek,14);
assert.equal(postseason.matchups[0].complete,true);
assert.equal(ifScoresHold(postseason),postseason);
console.log("Game Day scoring, playoff separation, corrections and lineup checks passed.");

import {scoreProjection,blend,timeLeft,liveEstimate,fits} from "../lib/projections.ts";
import {winPercent} from "../lib/gameDay.ts";
import {generateCommissionerRecap,recapWeek} from "../lib/commissionerRecap.ts";
assert.equal(scoreProjection({pts_ppr:9,rec:5,rec_yd:40},{rec:1,rec_yd:.1}),9);
assert.equal(scoreProjection({pts_ppr:4,fgm_yds:47},{fgm_yds:.1}),4.7);
assert.equal(blend("WR",10,20,[],[]).base,15);
assert(blend("WR",10,20,[[12,2],[18,3]],[]).base>15);
assert.equal(blend("WR",0,null,[],[14]).base,0);
assert.equal(timeLeft("in",3,900),.5);
assert.equal(liveEstimate(20,12,0,"post"),12);
assert(liveEstimate(20,12,.5,"in")>liveEstimate(20,12,.1,"in"));
assert.equal(winPercent(0,50),50);
assert(winPercent(5,20)>winPercent(5,120));
assert.equal(fits("FLEX","TE"),true);
assert.equal(fits("FLEX","QB"),false);
assert.equal(recapWeek(postseason),15);
const recap=generateCommissionerRecap(postseason,null,power,15);
assert.match(recap.sections[0].body,/tied/);
assert.equal(recap.status,"draft");
console.log("Full PPR, fallback weighting, clock, odds, FLEX and playoff recap checks passed.");

import {weeklyReports,weeklyAwards,recordTick} from "../lib/weeklyReports.ts";
const positions=["QB","QB","RB","RB","WR","WR","WR","TE","RB","K","DEF","TE"];
const playerIds=positions.map((_,i)=>String(i+1));
const sample={
  feed:{week:2,names:Object.fromEntries(playerIds.map((pid,i)=>[pid,{name:"Test "+pid,position:positions[i]}]))},
  matchups:franchises.map(team=>({franchise_id:team.id,week:1,starters:playerIds.slice(0,11),players:playerIds,players_points:Object.fromEntries(playerIds.map(pid=>[pid,pid==="12"?30:10]))})),
  drafts:[{picks:[{player_id:"1",franchise_id:"F01"}]}],
  transactions:[{status:"complete",type:"waiver",week:1,adds:[{franchise_id:"F01",player_id:"2"}]}]
};
const cards=weeklyReports(dashboard,sample,1);
assert.equal(cards.length,10);
assert.equal(cards[0].lost,20,"A second TE can fill FLEX but cannot be counted twice");
assert.equal(cards[0].categories[0].points,10);
assert.equal(cards[0].categories[2].points,10);
assert.equal(cards[0].letter,"C");
assert(weeklyAwards(cards).some(a=>a.title==="Waiver wizard"));
const tick={home:0,away:0,chance:55,time:1};
assert.equal(recordTick([tick],{...tick,time:2}).length,1);
assert.equal(recordTick([tick],{...tick,chance:75,time:3}).length,2);
console.log("Report cards, FLEX, awards and War Room history passed.");
