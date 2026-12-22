import {NextResponse} from "next/server";
import {GET as readGameDay} from "@/app/api/game-day/route";
import {isCommissioner} from "@/lib/commissionerAuth";
import {pregameRows} from "@/lib/forecastSnapshot";
import {createAdminSupabase} from "@/lib/supabaseServer";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;

// Runs daily. A player's row keeps updating until his game starts, then stays frozen at the last pregame number.
export async function GET(request:Request){
  const secret=process.env.CRON_SECRET;
  if(!(secret&&request.headers.get("authorization")===`Bearer ${secret}`)&&!await isCommissioner(request))return NextResponse.json({error:"Unauthorized"},{status:401});
  try{
    const response=await readGameDay();
    if(!response.ok)throw new Error("Score feed unavailable. No projections were saved.");
    const feed=await response.json();
    const rows=feed.active?pregameRows(feed,new Date()):[];
    if(!rows.length)return NextResponse.json({ok:true,saved:0,week:feed.week});
    const {error}=await createAdminSupabase().from("forecast_snapshots").upsert(rows,{onConflict:"season,week,player_id"});
    if(error)throw new Error(/forecast_snapshots/.test(error.message)?"Run supabase/017_forecast_snapshots.sql first.":error.message);
    return NextResponse.json({ok:true,saved:rows.length,week:feed.week});
  }catch(error){
    console.error("Forecast snapshot failed",error);
    return NextResponse.json({error:error instanceof Error?error.message:"Could not save projections."},{status:500});
  }
}
