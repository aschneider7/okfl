import type {Profile} from "./projections";
// The full NFL directory is too large for the Next data cache. Keep only display fields.
type Player=Profile;
let directory:Promise<Record<string,Player>>|undefined;
let expires=0;
export function players(){
  if(!directory||Date.now()>expires){
    expires=Date.now()+3600000;
    directory=fetch("https://api.sleeper.app/v1/players/nfl",{cache:"no-store",signal:AbortSignal.timeout(9000)})
      .then(async response=>{
        if(!response.ok)throw new Error("No directory");
        const result:Record<string,Player>={};
        for(const [id,p] of Object.entries<any>(await response.json())){
          result[id]={name:p.full_name||p.team||id,team:p.team,position:p.position,espn:p.espn_id,injury:p.injury_status};
        }
        return result;
      }).catch(()=>{expires=Date.now()+300000;return {}});
  }
  return directory;
}
