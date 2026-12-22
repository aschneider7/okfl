/** Win chance drawn as field position. The home team drives left to right; midfield is a toss-up. */
export function Field({home,away,chance}:{home:string;away:string;chance:number}){
  return <div className="field" role="img" aria-label={`${home} ${chance}% to win, ${away} ${100-chance}%`}>
    <span className="fieldBall" style={{left:`${6+chance*.88}%`}}><svg viewBox="0 0 34 22" aria-hidden="true"><path d="M1 11C6 2 13 1 17 1s11 1 16 10c-5 9-12 10-16 10S6 20 1 11Z" fill="#a4552a" stroke="#fff" strokeWidth="1.6"/><path d="M11 11h12M13 8.5v5M17 8.5v5M21 8.5v5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"/></svg></span>
  </div>;
}
