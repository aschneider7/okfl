"use client";

import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {useEffect,useState} from "react";
import {CommandPalette} from "@/components/CommandPalette";
import {useAuth} from "@/components/AuthProvider";

type NavItem = readonly [href: string, label: string];
type NavGroup = {label: string; links: readonly NavItem[]};

const primary: readonly NavItem[]=[["/","Home"],["/live-league","Live"],["/start-sit","Lineup"],["/weekly-recap","Times"],["/franchises","Teams"]];
const dock: readonly NavItem[]=[["/","Home"],["/live-league","Live"],["/start-sit","Lineup"],["/weekly-recap","Times"]];
const navGroups: readonly NavGroup[] = [
  {label:"This season",links:[["/playoff-odds","Playoffs"],["/power-rankings","Power rankings"],["/report-cards","Manager grades"],["/league-awards","Awards race"],["/luck-index","Luck index"],["/clinching-scenarios","Clinching paths"]]},
  {label:"Your team",links:[["/account","My Franchise"],["/keepers","Keepers"],["/league-votes","League votes"],["/calendar","League Calendar"],["/franchises","All teams"],["/compare","Compare teams"]]},
  {label:"Trades and draft",links:[["/trades","Trade center"],["/trade-war-room","Deadline war room"],["/draft-rankings","My rankings"],["/mock-draft","Mock draft"],["/live-draft","Live draft"],["/drafts","Draft history"]]},
  {label:"History",links:[["/records","Record book"],["/time-machine","Past seasons"],["/player-ownership","Player history"],["/waiver-hall","Waiver hall"],["/rules","Rulebook"]]},
];

const commissionerGroup:NavGroup={label:"Commissioner",links:[["/commissioner","Control center"],["/commissioner/recap","Recap Studio"],["/commissioner/calendar","Calendar Controls"],["/commissioner/settings","League settings"]]};
const links=[...primary,...navGroups.flatMap((group)=>group.links),...commissionerGroup.links];
const matchesPath=(path:string,href:string)=>path===href||(href!=="/"&&href!=="/commissioner"&&path.startsWith(`${href}/`));

const icons:Record<string,React.ReactNode>={
  Home:<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>,
  Live:<><rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M12 5v12M8 21h8"/></>,
  Lineup:<path d="M4 6h10M4 12h10M4 18h7M17 8l3-3 3 3M20 5v9" transform="translate(-1.5 0)"/>,
  Times:<path d="M4 4h13v16H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-2 2M7.500 8h6M7.500 12h6M7.500 16h4"/>,
  Menu:<path d="M4 7h16M4 12h16M4 17h16"/>,
};
const Icon=({name}:{name:string})=><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{icons[name]}</svg>;

export function AppShell({children}: {children: React.ReactNode}) {
  const path=usePathname();
  const router=useRouter();
  const {account,loading:authLoading}=useAuth();
  const [open,setOpen]=useState(false);
  const [navigating,setNavigating]=useState(false);
  const [leagueNotice,setLeagueNotice]=useState<{noticeActive:boolean;noticeTitle:string;noticeBody:string;noticeHref:string}|null>(null);

  const visibleGroups=account?.role==="commissioner"?[...navGroups,commissionerGroup]:navGroups;
  const current=links.find(([href])=>matchesPath(path,href))?.[1]||"League workspace";

  useEffect(()=>{
    setNavigating(false);
    setOpen(false);
  },[path]);

  useEffect(()=>{
    if(account?.mustChangePassword&&path!=="/account/change-password"&&path!=="/login"){
      router.replace(`/account/change-password?next=${encodeURIComponent(path)}`);
    }
  },[account,path,router]);

  useEffect(()=>{
    document.documentElement.classList.toggle("nav-open",open);
    return()=>document.documentElement.classList.remove("nav-open");
  },[open]);

  useEffect(()=>{
    const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false)};
    window.addEventListener("keydown",closeOnEscape);
    return()=>window.removeEventListener("keydown",closeOnEscape);
  },[]);

  useEffect(()=>{
    let active=true;
    const loadNotice=()=>fetch("/api/league-settings",{cache:"no-store"}).then((response)=>response.json()).then((body)=>{if(active)setLeagueNotice(body.settings||null)}).catch(()=>{});
    const update=(event:Event)=>{if(active)setLeagueNotice((event as CustomEvent).detail||null)};
    void loadNotice();
    window.addEventListener("okfl:settings-updated",update);
    return()=>{active=false;window.removeEventListener("okfl:settings-updated",update)};
  },[path]);

  const beginNavigation=(href:string)=>{if(href!==path)setNavigating(true)};

  const link=([href,label]:NavItem,icon=false)=>{const active=matchesPath(path,href);return <Link key={href} href={href} onClick={()=>{beginNavigation(href);if(active)setOpen(false)}} className={active?"active":""} aria-current={active?"page":undefined}>{icon&&<Icon name={label}/>}<span>{label}</span></Link>};
  const inMenu=!primary.some(([href])=>matchesPath(path,href));

  return <div className="shell v9Shell">
    <header className="bar"><div>
      <Link href="/" className="barBrand" onClick={()=>beginNavigation("/")} aria-label="OKFL home"><img src="/okfl-mark.png" alt="" width="29" height="42"/><b>OKFL</b></Link>
      <span className="barPage">{path==="/"?"":current}</span>
      <nav className="barNav" aria-label="Primary navigation">{primary.map((item)=>link(item))}
        <button type="button" onClick={()=>setOpen(!open)} className={open||inMenu?"active":""} aria-expanded={open} aria-controls="mobile-league-navigation">More</button></nav>
      <div className="barTools"><CommandPalette/><Link href={account?"/account":"/login"} className={account?.mustChangePassword?"barAccount action":"barAccount"} onClick={()=>beginNavigation(account?"/account":"/login")}>{authLoading?"…":account?.mustChangePassword?"Change password":account?.displayName||"Sign in"}</Link></div>
    </div></header>

    <aside id="mobile-league-navigation" className={open?"drawer open":"drawer"} aria-hidden={!open} inert={!open}>
      <div className="drawerHead"><b>Everything else</b><button type="button" onClick={()=>setOpen(false)}>Close</button></div>
      <nav aria-label="All pages">{visibleGroups.map((group)=><section key={group.label}><h2>{group.label}</h2>{group.links.map((item)=>link(item))}</section>)}</nav>
    </aside>

    <div className={navigating?"navProgress active":"navProgress"} aria-hidden="true"><i/></div>

    <main className="main">
      {leagueNotice?.noticeActive&&<div className="leagueNotice"><div><span>League notice</span><b>{leagueNotice.noticeTitle}</b><p>{leagueNotice.noticeBody}</p></div>{leagueNotice.noticeHref&&<Link href={leagueNotice.noticeHref}>Open update</Link>}</div>}
      <div className="routeStage" key={path}>{children}</div>
    </main>

    <nav className="dock" aria-label="Primary mobile navigation">
      {dock.map((item)=>link(item,true))}
      <button type="button" onClick={()=>setOpen(!open)} className={open||(inMenu||path.startsWith("/franchises"))?"active":""} aria-expanded={open} aria-controls="mobile-league-navigation"><Icon name="Menu"/><span>Menu</span></button>
    </nav>

    {open&&<button className="shade" onClick={()=>setOpen(false)} aria-label="Close menu"/>}
  </div>;
}
