import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=(path)=>readFileSync(new URL(`../${path}`,import.meta.url),"utf8");
const page=read("app/page.tsx"),home=read("components/Home.tsx"),css=read("app/theme.css"),shell=read("components/AppShell.tsx"),layout=read("app/layout.tsx");

for(const part of ["Front","LeadStory","Standings","SearchHome","PowerRankingsPreview","LeagueRefresh"])assert.ok(page.includes(`<${part}`),`Home is missing ${part}.`);
for(const token of ["yourWeek","board","leadStory","results"])assert.ok(home.includes(token)&&css.includes(`.${token}`),`Home is missing .${token}.`);
assert.ok(page.includes("if(!data||loading)"),"Home must not flash archive data while live scores load.");
for(const href of ["/account","/live-league","/start-sit","/playoff-odds","/trades","/mock-draft","/weekly-recap","/league-awards","/franchises","/keepers","/rules","/records"])assert.ok(shell.includes(`"${href}"`),`Navigation is missing ${href}.`);
assert.ok(css.includes("@media(max-width:860px)")&&css.includes("safe-area-inset-bottom"),"The phone layout must keep its breakpoint and safe area.");
assert.ok(css.includes("prefers-reduced-motion:reduce"),"Motion must respect the reader's setting.");
assert.ok(layout.indexOf('"./theme.css"')>layout.indexOf('"./clubhouse.css"'),"The design layer must load last.");
const tiny=[...css.matchAll(/font-size:(\d+(?:\.\d+)?)px/g)].filter(([,size])=>Number(size)<13);
assert.equal(tiny.length,0,"The design layer must not use text under 13px.");
console.log("Home, navigation, phone layout and readability checks passed.");
