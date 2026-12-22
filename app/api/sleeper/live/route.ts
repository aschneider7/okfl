import {players} from "@/lib/playerDirectory";
import { NextResponse } from "next/server";
import { readSleeperSnapshot } from "@/lib/sleeperSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [snapshot,directory]=await Promise.all([readSleeperSnapshot(),players()]);
    const ids=new Set<string>(snapshot?.matchups.flatMap((row:any)=>row.players??[])??[]);
    const profiles=Object.fromEntries([...ids].map(id=>[id,directory[id]]));
    return NextResponse.json(snapshot?{...snapshot,profiles}:{available:false},{headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    return NextResponse.json({
      available:false,
      error:error instanceof Error ? error.message : String(error)
    },{status:503});
  }
}
