import { useMemo, useState } from "react";
import { Grid2X2, Pencil, Check, X, Link2, AlertTriangle } from "lucide-react";
import { useArchitectStore } from "../../store/useArchitectStore";
import {
  nearbyWallGapsV62,
  openWallTipsV62,
  renameSceneRoomV62,
  sceneRoomsV62,
  type SceneRoomV62,
  type NearGapV62,
} from "../../engine/geometry/roomSceneV62";
import "./RoomSceneOutlinerV62.css";

export default function RoomSceneOutlinerV62({levelId,query}:{levelId:string;query:string}) {
  const plan=useArchitectStore(state=>state.plan);
  const selectedSpaceId=useArchitectStore(state=>state.selectedSpaceId);
  const [draft,setDraft]=useState<{id:string;value:string}|null>(null);
  const [message,setMessage]=useState("");
  const level=plan.levels?.find(item=>item.id===levelId);
  const isActive=plan.activeLevelId===levelId;
  const walls=isActive?plan.walls:level?.walls??[];
  const spaces=isActive?plan.spaces:level?.spaces;
  const rooms=useMemo(()=>sceneRoomsV62({walls,spaces}),[walls,spaces]);
  const manualFloors=(spaces??[]).filter(s=>s.id.startsWith("manual-slab-") &&
    (!query || s.name.toLowerCase().includes(query.toLowerCase()) || level?.name.toLowerCase().includes(query.toLowerCase())));
  const gaps=useMemo(()=>nearbyWallGapsV62(walls),[walls]);
  const openTips=useMemo(()=>openWallTipsV62(walls),[walls]);
  if(!level)return null;
  const visible=rooms.filter(room=>!query || room.name.toLowerCase().includes(query.toLowerCase()) ||
    level.name.toLowerCase().includes(query.toLowerCase()));

  function selectRoom(room:SceneRoomV62) {
    if(!isActive)useArchitectStore.getState().switchLevel(levelId);
    useArchitectStore.getState().selectFloorRoom(room);
    setMessage("");
  }
  function saveName(room:SceneRoomV62) {
    if(!draft)return;
    const value=draft.value.trim().replace(/\s+/g," ");
    if(!value || value.length>64){setMessage("Room names must be 1–64 characters.");return;}
    let updated=false;
    useArchitectStore.setState(state=>{
      const next=renameSceneRoomV62(state.plan,levelId,room,value);
      if(next===state.plan)return state;
      updated=true;
      return {past:[...state.past,state.plan].slice(-50),future:[],plan:next};
    });
    setMessage(updated?"": "Room could not be renamed; check its boundary.");
    if(updated)setDraft(null);
  }
  function connectGap(gap:NearGapV62) {
    // Only an explicit user click may move an endpoint. There is no automatic
    // topology repair here: an intentional doorway must never be bridged.
    if(!isActive)useArchitectStore.getState().switchLevel(levelId);
    const state=useArchitectStore.getState();
    const wall=state.plan.walls.find(w=>w.id===gap.from.wallId);
    if(!wall){setMessage("The wall changed; retry from the updated plan.");return;}
    const before=wall[gap.from.endpoint];
    if(Math.hypot(before.x-gap.from.point.x,before.y-gap.from.point.y)>0.005){
      setMessage("The endpoint has moved; recheck the gap.");return;
    }
    state.updateWall(gap.from.wallId,{[gap.from.endpoint]:{...gap.to.point}});
    const after=useArchitectStore.getState().plan.walls.find(w=>w.id===gap.from.wallId)?.[gap.from.endpoint];
    setMessage(after && Math.hypot(after.x-gap.to.point.x,after.y-gap.to.point.y)<0.005
      ? "Wall endpoints joined. Room boundaries recalculated."
      : "The wall validator rejected that join; edit the endpoint manually.");
  }

  return <div className="ta-v62-roomtree" aria-label={`${level.name} detected rooms`}>
    <div className="ta-v62-roomcount"><Grid2X2 size={12} /> Rooms ({rooms.length})</div>
    {visible.map(room=><div className="ta-v62-roomline" key={room.id}>
      {draft?.id===room.id ? <div className="ta-v62-edit">
        <input aria-label={`Rename ${room.name}`} autoFocus maxLength={64}
          value={draft.value} onChange={event=>setDraft({...draft,value:event.target.value})}
          onKeyDown={event=>{event.stopPropagation();if(event.key==="Enter")saveName(room);if(event.key==="Escape")setDraft(null);}}/>
        <button type="button" title="Save room name" aria-label="Save room name" onClick={()=>saveName(room)}><Check size={14}/></button>
        <button type="button" title="Cancel" aria-label="Cancel room rename" onClick={()=>setDraft(null)}><X size={14}/></button>
      </div> : <>
        <button type="button" className={`ta-v62-room-select ${selectedSpaceId===room.spaceId && room.spaceId ? "active" : ""}`}
          title={`Select ${room.name} (${room.area.toFixed(1)} m²)`} onClick={()=>selectRoom(room)}
          onDoubleClick={()=>setDraft({id:room.id,value:room.name})}>
          <span>{room.name}</span><small>{room.area.toFixed(1)} m²</small>
        </button>
        <button type="button" className="ta-v62-rename" title={`Rename ${room.name}`} aria-label={`Rename ${room.name}`}
          onClick={()=>setDraft({id:room.id,value:room.name})}><Pencil size={12}/></button>
      </>}
    </div>)}
    {manualFloors.length>0 && <div className="ta-v62-roomcount"><Grid2X2 size={12}/> Floor slabs ({manualFloors.length})</div>}
    {manualFloors.map(s=><div key={s.id} className="ta-v62-roomline">
      <button type="button" className={`ta-v62-room-select ${selectedSpaceId===s.id?"active":""}`}
        title={`Select ${s.name}`} onClick={()=>{
          if(!isActive)useArchitectStore.getState().switchLevel(levelId);
          useArchitectStore.getState().selectSpace(s.id);
        }}>{s.name}</button>
    </div>)}
    {!query && rooms.length===0 && walls.length>=3 && <div className="ta-v62-diagnostic">
      <div><AlertTriangle size={12}/> No closed rooms detected</div>
      <small>{openTips.length ? `${openTips.length} unjoined wall endpoints. Zoom in and connect corners in Wall mode.` : "No open endpoints found. Check for overlapping, crossing, or off-grid wall segments."}</small>
      {gaps.slice(0,3).map((gap,index)=><button type="button" key={`${gap.from.wallId}:${gap.from.endpoint}:${index}`}
        onClick={()=>connectGap(gap)} title="Connect these endpoints (only if this is not an intended opening)">
        <Link2 size={12}/> Join {gap.distance.toFixed(2)} m gap
      </button>)}
    </div>}
    {message && <div className="ta-v62-feedback" role="status">{message}</div>}
  </div>;
}
