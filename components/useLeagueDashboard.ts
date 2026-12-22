"use client";

import {useEffect,useMemo,useState,useRef} from "react";
import type {OKFLData} from "@/lib/types";
import {buildPowerRankings,type PowerRanking} from "@/lib/powerRankings";
import {buildLeagueDashboard,type LeagueDashboard} from "@/lib/liveLeague";

export function useLeagueDashboard(data:OKFLData|null){
  const fallback=useMemo(()=>data?buildPowerRankings(data):[],[data]);
  const [state,setState]=useState({
    loading:true, refreshing:false, failed:false, snapshot:null as any,
    power:[] as PowerRanking[], modelLabel:"", checkedAt:0
  });
  const refreshNow=useRef(()=>{});
  useEffect(()=>{
    let active=true;
    let pending:AbortController|null=null;
    const refresh=async()=>{
      if(pending||document.hidden)return;
      const controller=new AbortController();
      pending=controller;
      const timeout=window.setTimeout(()=>controller.abort(),15000);
      setState(current=>({...current,refreshing:true}));
      const read=async(url:string)=>{
        const response=await fetch(url,{cache:"no-store",signal:controller.signal});
        if(!response.ok)throw new Error("Dashboard request failed");
        return response.json();
      };
      const [league,model]=await Promise.allSettled([
        read("/api/sleeper/live"),read("/api/power-rankings/live")
      ]);
      window.clearTimeout(timeout);
      pending=null;
      if(!active)return;
      const snapshot=league.status==="fulfilled"?league.value:null;
      const rankings=model.status==="fulfilled"?model.value?.snapshot:null;
      const hasRankings=Array.isArray(rankings?.rankings)&&rankings.rankings.length>0;
      const now=Date.now();
      setState(current=>{
        const failed=!snapshot||model.status==="rejected"||
          (snapshot?.available===false&&!!current.snapshot)||
          (!hasRankings&&current.power.length>0);
        return {
          loading:false,refreshing:false,failed,
          snapshot:snapshot&&snapshot.available!==false?snapshot:current.snapshot,
          power:hasRankings?rankings.rankings:current.power,
          modelLabel:hasRankings?(rankings.modelLabel||"Live model"):current.modelLabel,
          checkedAt:failed?current.checkedAt:now
        };
      });
    };
    refreshNow.current=refresh;
    void refresh();
    const timer=window.setInterval(refresh,5*60*1000);
    window.addEventListener("focus",refresh);
    window.addEventListener("online",refresh);
    document.addEventListener("visibilitychange",refresh);
    return()=>{
      active=false;
      pending?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus",refresh);
      window.removeEventListener("online",refresh);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[]);
  const dashboard:LeagueDashboard=useMemo(()=>buildLeagueDashboard(state.snapshot,state.power.length?state.power:fallback,data?.franchises??[]),[state.snapshot,state.power,fallback,data]);
  return {dashboard,modelLabel:state.modelLabel,status:{syncStatus:state.snapshot?.latest_sync_run?.status as string|undefined,syncedAt:dashboard.syncedAt,refresh:()=>refreshNow.current(),refreshing:state.refreshing,failed:state.failed,checkedAt:state.checkedAt},loading:state.loading,power:state.power.length?state.power:fallback,snapshot:state.snapshot};
}
