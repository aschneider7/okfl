export type Profile={name:string;team:string;position:string;espn?:string;injury?:string};
export type Forecast={sleeper:number|null;espn:number|null;base:number;weight:number;samples:number;source:string};
const baseline:Record<string,number>={QB:18,RB:12,WR:12,TE:10,K:8,DEF:7};
export function scoreProjection(stats:Record<string,number>,rules:Record<string,number>){
  if(!stats||stats.pts_ppr==null)return null;
  return Object.entries({...rules,rec:1} as Record<string,number>).reduce((sum,[key,factor])=>
    sum+factor*(stats[key]??(key==="fgmiss"?Math.max(0,(stats.fga??0)-(stats.fgm??0)):0)),0);
}

export function blend(position:string,sleeper:number|null,espn:number|null,errors:number[][],recent:number[]):Forecast{
  // Shrink small position samples toward equal weights. Never let a single week dominate.
  const total=errors.reduce(([a,b],[x,y])=>[a+x,b+y],[0,0]);
  const share=(total[1]+50)/(total[0]+total[1]+100);
  const weight=Math.max(.35,Math.min(.65,share));
  const fallback=recent.length?recent.reduce((a,b)=>a+b,0)/recent.length:baseline[position]??8;
  const base=sleeper!=null&&espn!=null?sleeper*weight+espn*(1-weight):sleeper??espn??fallback;
  const source=sleeper!=null&&espn!=null?"Blend":sleeper!=null?"Sleeper":espn!=null?"ESPN":recent.length?"Recent average":"Position average";
  return {base,sleeper,espn,source,weight,samples:errors.length};
}

export function timeLeft(phase:string,period:number,clock:number){
  if(phase==="post")return 0;
  if(phase!=="in")return 1;
  if(period>4)return Math.max(.005,Math.min(600,clock)/3600);
  return Math.max(.005,Math.min(1,((4-period)*900+clock)/3600));
}

export function liveEstimate(base:number,points:number,left:number,phase:string){
  if(phase==="post")return points;
  if(phase!=="in")return base;
  // Actual points are banked. Regress current pace toward the pregame rate.
  const adjustment=Math.max(-.25*base,Math.min(.4*base,(points-base*(1-left))*.35));
  return points+Math.max(0,base+adjustment)*left;
}

export function fits(slot:string,position:string){
  return slot===position||(slot==="FLEX"&&["RB","WR","TE"].includes(position));
}
