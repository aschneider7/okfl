"use client";

import {useEffect,useMemo,useState,useRef} from "react";
import {mergeScores} from "@/lib/gameDay";
import type {OKFLData} from "@/lib/types";
import {buildPowerRankings,type PowerRanking} from "@/lib/powerRankings";
import {buildLeagueDashboard,type LeagueDashboard} from "@/lib/liveLeague";

// The last good result, kept while someone moves between pages so they never see a stale or empty first paint.
let lastState:any=null;

export function useLeagueDashboard(data:OKFLData|null){
  const fallback=useMemo(()=>data?buildPowerRankings(data):[],[data]);
  const [state,setState]=useState<{loading:boolean;refreshing:boolean;failed:boolean;syncFailed:boolean;snapshot:any;power:PowerRanking[];modelLabel:string;checkedAt:number}>(()=>lastState??{
    loading:true, refreshing:false, failed:false, syncFailed:false, snapshot:null,
    power:[], modelLabel:"", checkedAt:0
  });
  useEffect(()=>{if(state.snapshot&&!state.loading)lastState={...state,refreshing:false}},[state]);
  const refreshNow=useRef(()=>{});
  useEffect(()=>{
    let active=true;
    let pending:AbortController|null=null;
    let feed:any=null;
    let lastFull=0;
    let lastScore=0;
    const refresh=async(automatic=false)=>{
      const nowMs=Date.now();
      const full=!automatic||nowMs-lastFull>=5*60*1000;
      if(automatic&&!full&&(!feed?.active||nowMs-lastScore<55000))return;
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
      const [league,model,scores]=await Promise.allSettled([
        full?read("/api/sleeper/live"):null,full?read("/api/power-rankings/live"):null,read("/api/game-day")
      ]);
      window.clearTimeout(timeout);
      pending=null;
      if(!active)return;
      if(scores.status==="fulfilled"){feed=scores.value;lastScore=nowMs}
      if(full)lastFull=nowMs;
      const latest=feed;
      const snapshot=league.status==="fulfilled"?league.value:null;
      const rankings=model.status==="fulfilled"?model.value?.snapshot:null;
      const hasRankings=Array.isArray(rankings?.rankings)&&rankings.rankings.length>0;
      const now=Date.now();
      setState(current=>{
        const syncFailed=full?
          league.status==="rejected"||model.status==="rejected"||
          (snapshot?.available===false&&!!current.snapshot?.synced_at)||
          (!hasRankings&&current.power.length>0):current.syncFailed;
        const failed=scores.status==="rejected"||syncFailed;
        return {
          loading:false,refreshing:false,failed,syncFailed,
          snapshot:mergeScores(snapshot&&snapshot.available!==false?snapshot:current.snapshot,latest),
          power:hasRankings?rankings.rankings:current.power,
          modelLabel:hasRankings?(rankings.modelLabel||"Live model"):current.modelLabel,
          checkedAt:scores.status==="rejected"?current.checkedAt:now
        };
      });
    };
    refreshNow.current=refresh;
    void refresh();
    const resume=()=>void refresh();
    const timer=window.setInterval(()=>void refresh(true),60000);
    window.addEventListener("focus",resume);
    window.addEventListener("online",resume);
    document.addEventListener("visibilitychange",resume);
    return()=>{
      active=false;
      pending?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus",resume);
      window.removeEventListener("online",resume);
      document.removeEventListener("visibilitychange",resume);
    };
  },[]);
  const dashboard:LeagueDashboard=useMemo(()=>buildLeagueDashboard(state.snapshot,state.power.length?state.power:fallback,data?.franchises??[]),[state.snapshot,state.power,fallback,data]);
  return {dashboard,modelLabel:state.modelLabel,status:{active:Boolean(state.snapshot?.feed?.active),syncStatus:state.snapshot?.latest_sync_run?.status as string|undefined,syncedAt:dashboard.syncedAt,refresh:()=>refreshNow.current(),refreshing:state.refreshing,failed:state.failed,checkedAt:state.checkedAt},loading:state.loading,power:state.power.length?state.power:fallback,snapshot:state.snapshot};
}
