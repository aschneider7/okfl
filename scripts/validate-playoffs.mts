import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildLeagueDashboard,simulatePlayoffOdds} from "../lib/liveLeague.ts";
import {buildClinchingScenarios} from "../lib/leagueIntelligence.ts";
import {buildAwardsRace} from "../lib/leagueAwards.ts";
import {generateCommissionerRecap} from "../lib/commissionerRecap.ts";
import {byeTeams,playoffStatus,seriesLine,upcomingGames} from "../lib/playoffs.ts";

// The 2026 field after Week 15, before Sleeper advanced its bracket.
const archive=JSON.parse(readFileSync(new URL("../public/data/okfl.json",import.meta.url),"utf8"));
const field:Array<[string,number,number,number]>=[["F04",12,2,2499.9],["F08",9,5,2243.7],["F02",9,5,2195.3],["F01",8,6,2028.2],["F03",7,7,1922.6],["F10",6,8,2025.4],["F09",6,8,1991.8],["F06",5,9,2025.5],["F07",5,9,1824.2],["F05",3,11,1966.2]];
const roster=(id:string)=>field.findIndex(row=>row[0]===id)+1;
const rosters=field.map(([franchise_id,wins,losses,fpts],index)=>({roster_id:index+1,franchise_id,settings:{wins,losses,fpts}}));
const pair=(matchup_id:number,a:string,x:number,b:string,y:number,week=15)=>[{week,matchup_id,franchise_id:a,points:x},{week,matchup_id,franchise_id:b,points:y}];
const winners=[
  {r:1,m:1,t1:roster("F01"),t2:roster("F03")},{r:1,m:2,t1:roster("F10"),t2:roster("F02")},
  {r:2,m:3,t1:roster("F04"),t2:null,t2_from:{w:1}},{r:2,m:4,t1:roster("F08"),t2:null,t2_from:{w:2}},
  {r:2,m:5,t1:null,t2:null,t1_from:{l:1},t2_from:{l:2},p:5},
  {r:3,m:6,t1:null,t2:null,t1_from:{w:3},t2_from:{w:4},p:1},{r:3,m:7,t1:null,t2:null,t1_from:{l:3},t2_from:{l:4},p:3}
];
const losers=[{r:1,m:1,t1:roster("F05"),t2:roster("F09")},{r:1,m:2,t1:roster("F06"),t2:roster("F07")},{r:2,m:3,t1:null,t2:null,t1_from:{w:1},t2_from:{w:2},p:1}];
const week15=[...pair(1,"F01",146.18,"F03",145.8),...pair(2,"F10",167.86,"F02",152.44),...pair(3,"F05",151.78,"F09",162.54),...pair(4,"F06",150.08,"F07",132.82)];
const make=(matchups:any[],feed:any,extra={})=>buildLeagueDashboard({rosters,matchups,winners_bracket:winners,losers_bracket:losers,feed,...extra},[],archive.franchises);

const d=make(week15,{week:16,lastScored:15});
assert.deepEqual(upcomingGames(d).filter(g=>g.side==="winners").map(g=>[g.home,g.away]),[["F04","F01"],["F08","F10"],["F03","F02"]]);
assert.deepEqual(upcomingGames(d).filter(g=>g.side==="losers").map(g=>[g.home,g.away]),[["F09","F06"]]);
assert.deepEqual(byeTeams(d,15).map(t=>t.franchiseId),["F04","F08"]);
assert.equal(byeTeams(d,16).length,0);
const state=(id:string,board=d)=>playoffStatus(board,id)?.state;
assert.deepEqual(["F01","F03","F02","F04","F09"].map(id=>state(id)),["alive","out","out","alive","consolation"]);
assert.equal(playoffStatus(d,"F01")?.provisional,true,"A score-based win stays provisional until Sleeper confirms it");
assert.match(seriesLine(archive,d,"F04","F01"),/Shnoods leads/);

const odds=simulatePlayoffOdds(d,1000);
for(const id of ["F02","F03","F09"])assert.equal(odds.find(o=>o.franchiseId===id)?.champion,0,"Eliminated teams cannot win the title");
assert.ok(Math.abs(odds.reduce((sum,o)=>sum+o.champion,0)-100)<.01);
const paths=buildClinchingScenarios(d,odds);
assert.deepEqual(paths.map(p=>p.status).sort(),["Bye clinched","Bye clinched","Clinched","Clinched","Clinched","Clinched","Eliminated","Eliminated","Eliminated","Eliminated"]);

const live=make(week15,{week:15,lastScored:14});
assert.equal(state("F03",live),"alive","A game in progress cannot eliminate anyone");
assert.equal(make(week15,{week:14,lastScored:13},{rosters:rosters.map(r=>({...r,settings:{wins:6,losses:7}}))}).bracket?.length,0,"No bracket before the regular season ends");
const tied=make([...pair(1,"F01",140,"F03",140),...week15.slice(2)],{week:16,lastScored:15});
assert.equal(state("F03",tied),"out","PO-004: a tie goes to the higher seed");
const overruled=make(week15,{week:16,lastScored:15},{winners_bracket:winners.map(g=>g.m===1?{...g,w:roster("F03"),l:roster("F01")}:g)});
assert.equal(state("F01",overruled),"out","Sleeper's official result beats our score reading");
assert.equal(playoffStatus(overruled,"F03")?.provisional,false);

const done=make([...week15,...pair(1,"F04",150,"F01",120,16),...pair(2,"F08",130,"F10",140,16),...pair(1,"F04",150,"F10",120,17)],{week:17,lastScored:17,finished:true});
assert.equal(state("F04",done),"champion");
assert.equal(simulatePlayoffOdds(done,100).find(o=>o.franchiseId==="F04")?.champion,100);

const recap=generateCommissionerRecap(d,null,[],15,undefined,archive),text=recap.sections.map(s=>s.body).join("\n");
assert.equal(recap.headline,"Sean ends Blow’s title defense");
assert.match(text,/defending champion is out/);
assert.match(text,/dead last in 2025/);
assert.match(text,/Eliminated this week: Shnoods|Eliminated this week: Sammy and Blow/);
assert.match(text,/Consolation: Maurice beat Jacob/);

// Waiver finds: only post-claim points for the claiming team, never a team's own draft pick.
const directory={P:{full_name:"Drafted Star",position:"WR"},Q:{full_name:"Real Find",position:"QB"}};
const scored=(week:number,franchise_id:string,points:Record<string,number>)=>({week,matchup_id:null,franchise_id,points:100,players_points:points});
const awards=buildAwardsRace({rosters,drafts:[{picks:[{player_id:"P",franchise_id:"F08"}]}],
  transactions:[{status:"complete",type:"free_agent",week:3,adds:[{player_id:"P",franchise_id:"F08"}]},{status:"complete",type:"waiver",week:5,adds:[{player_id:"Q",franchise_id:"F01"}]}],
  matchups:[scored(4,"F08",{P:40}),scored(4,"F02",{Q:50}),scored(5,"F01",{Q:20}),scored(6,"F01",{Q:10})]},directory,[],done);
const finds=awards.playerRaces.find(r=>r.key==="waiver")!.candidates;
assert.deepEqual(finds.map(f=>[f.name,f.points]),[["Real Find",30]]);
assert.equal(awards.final,true,"Awards lock after the championship");
assert.equal(buildAwardsRace({rosters,matchups:[]},directory,[],d).throughWeek,15);
console.log("Playoff bracket, eliminations, odds, recap and awards checks passed.");
if(process.env.SHOW)console.log(recap.headline+"\n"+recap.dek+"\n\n"+recap.sections.map(s=>s.label+"\n"+s.body).join("\n\n"));

import {pregameRows} from "../lib/forecastSnapshot.ts";
const before=new Date("2026-12-24T16:00:00Z"),feed={week:16,rosters:[{roster_id:1,franchise_id:"F01"}],teams:{PHI:"pre",HOU:"in"},kickoffs:{PHI:"2026-12-25T01:15:00Z",HOU:"2026-12-24T15:00:00Z"},
  names:{a:{name:"Waiting",position:"RB",team:"PHI"},b:{name:"Playing",position:"WR",team:"HOU"},c:{name:"No game",position:"TE",team:"BYE"}},
  forecasts:{a:{base:12,sleeper:11,espn:13,weight:.5,source:"Blend"},b:{base:9},c:{base:5}},matchups:[{week:16,roster_id:1,starters:["a"],players:["a","b","c"]},{week:15,roster_id:1,players:["a"]}]};
const saved=pregameRows(feed,before);
assert.deepEqual(saved.map((r:any)=>[r.player_id,r.blended,r.starter,r.franchise_id]),[["a",12,true,"F01"]],"Only players who have not kicked off are saved");
assert.equal(pregameRows(feed,new Date("2026-12-25T02:00:00Z")).length,0,"A frozen pregame number is never overwritten");
console.log("Pregame projection snapshot checks passed.");

import {lineup,staleOut} from "../lib/gameDay.ts";
const projected={sleeper:20,espn:19,base:19.5,weight:.5,samples:40,source:"Blend"},tuesday=Date.parse("2026-12-22T22:00:00Z"),sunday="2026-12-28T01:20:00Z";
assert.equal(staleOut("Out",projected,sunday,tuesday),true,"Last week's Out is not this week's verdict");
assert.equal(staleOut("Out",projected,sunday,Date.parse("2026-12-26T12:00:00Z")),false,"Within two days of kickoff, Out means out");
assert.equal(staleOut("Out",{...projected,sleeper:0,espn:0},sunday,tuesday),false,"No source expects him to play");
assert.equal(staleOut("IR",projected,sunday,tuesday),false);
const soon=new Date(Date.now()+5*86400000).toISOString();
const team=(injury:string)=>lineup({feed:{week:16,names:{t:{name:"T",position:"QB",team:"JAX",injury}},teams:{JAX:"pre"},kickoffs:{JAX:soon},forecasts:{t:projected}},rosters:[{franchise_id:"F01"}],matchups:[{week:16,franchise_id:"F01",points:0,starters:["t"],players:["t"]}]},16,"F01").players[0];
assert.equal(team("Out").projection,19.5);assert.equal(team("Out").unavailable,"");
assert.equal(team("IR").projection,0);
console.log("Injury freshness checks passed.");
