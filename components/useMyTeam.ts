"use client";

import {useEffect,useState} from "react";
import {useAuth} from "@/components/AuthProvider";

const KEY="okfl:my-team";

/** The signed-in franchise, or the team this device picked. Empty until someone chooses. */
export function useMyTeam(){
  const {account}=useAuth();
  const [saved,setSaved]=useState("");
  useEffect(()=>{try{setSaved(localStorage.getItem(KEY)??"")}catch{}},[]);
  const choose=(id:string)=>{setSaved(id);try{localStorage.setItem(KEY,id)}catch{}};
  return {team:account?.franchiseId||saved,choose,signedIn:Boolean(account?.franchiseId)};
}
