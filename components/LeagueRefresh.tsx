import type {useLeagueDashboard} from "./useLeagueDashboard";

const format=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});

export function LeagueRefresh({status}:{status:ReturnType<typeof useLeagueDashboard>["status"]}){
  const {syncedAt,refreshing,failed,checkedAt,refresh}=status;
  const synced=syncedAt?Date.parse(syncedAt):NaN;
  return <div className="leagueRefresh" data-error={failed}>
    <div role="status">
      <strong>{Number.isFinite(synced)?(status.syncStatus&&status.syncStatus!=="success"?"Sync attempt · ":"Sleeper sync · ")+format.format(synced):"League updates"}</strong>
      <span>{refreshing?"Checking for updates…":failed?"Some data may be out of date":checkedAt?"Scores checked "+format.format(checkedAt)+(status.active?" · Every minute":""):"Waiting for updates"}</span>
    </div>
    <button type="button" disabled={refreshing} onClick={refresh}>
      <span aria-hidden="true">↻</span> {failed?"Retry":"Refresh"}
    </button>
  </div>;
}
