"use client";

import {useEffect,useState} from "react";
import {useAuth} from "@/components/AuthProvider";

const KEY="okfl:my-team";

/** The signed-in franchise, or the team this device picked. Empty until someone chooses. */
export function useMyTeam(){
  const {account}=useAuth();
  const [saved,setSaved]=useState("");
  useEffect(()=>{
    try{setSaved(localStorage.getItem(KEY)??"")}catch{}
    const sync=(event:Event)=>setSaved((event as CustomEvent<string>).detail);
    window.addEventListener(KEY,sync);
    return()=>window.removeEventListener(KEY,sync);
  },[]);
  const choose=(id:string)=>{
    try{localStorage.setItem(KEY,id)}catch{}
    window.dispatchEvent(new CustomEvent(KEY,{detail:id}));
  };
  return {team:account?.franchiseId||saved,choose,signedIn:Boolean(account?.franchiseId)};
}
