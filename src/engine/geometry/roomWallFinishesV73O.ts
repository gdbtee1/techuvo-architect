/** V73O: room/exterior wall-side painting with geometry-based, level-local containment.
 * No topology mutation, raycaster, physics, side effects, or template-name matching.
 */
import {detectPlanarRooms,type PlanarRoom} from './planarRooms';
import type {Point2D,Wall,WallMaterialId,WallFaceSideV73O,WallPaintScopeV73O} from '../../types/architecture';
export const oppositeFaceV73O=(s:WallFaceSideV73O):WallFaceSideV73O=>s==='positive'?'negative':'positive';
function pointInPolygon(p:Point2D,poly:readonly Point2D[]):boolean {
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
}
function faceSamples(w:Wall,side:WallFaceSideV73O):Point2D[] {
  const dx=w.end.x-w.start.x,dy=w.end.y-w.start.y;
  const len=Math.hypot(dx,dy);
  if(len<0.10)return [];
  // Wall-local positive Z points to the left of the directed wall in plan coordinates.
  const sign=side==='positive'?1:-1,offset=Math.max(0.12,w.thickness/2+0.08);
  return [0.24,0.50,0.76].map(t=>({x:w.start.x+dx*t-sign*dy/len*offset,y:w.start.y+dy*t+sign*dx/len*offset}));
}
function singleRoomForSide(w:Wall,side:WallFaceSideV73O,rooms:readonly PlanarRoom[]):string|null {
  const samples=faceSamples(w,side);
  if(samples.length!==3)return null;
  const matching=rooms.filter(room=>samples.every(point=>pointInPolygon(point,room.points)));
  // Ambiguity (overlapping room outlines) must never cause paint to leak into adjacent rooms.
  return matching.length===1?matching[0].id:null;
}
export function faceRegionV73O(w:Wall,side:WallFaceSideV73O,rooms:readonly PlanarRoom[]):'room'|'exterior'|'unresolved' {
  const room=singleRoomForSide(w,side,rooms);
  if(room)return 'room';
  if(!w.curveControl && singleRoomForSide(w,oppositeFaceV73O(side),rooms))return 'exterior';
  return 'unresolved';
}
export type WallPaintPreviewV73O = {scope:'room'|'exterior'|'face';targetIds:string[];roomId:string|null;reason:string};
export function previewWallPaintV73O(walls:readonly Wall[],id:string,side:WallFaceSideV73O,scope:WallPaintScopeV73O='auto'):WallPaintPreviewV73O{
  const target=walls.find(w=>w.id===id);
  if(!target)return {scope:'face',targetIds:[],roomId:null,reason:'Wall no longer exists'};
  // Curved walls use the same side model but cannot safely infer whole-room identity
  // from the straight endpoint normal. Paint their selected side only.
  const rooms=detectPlanarRooms([...walls]);
  const roomId=target.curveControl?null:singleRoomForSide(target,side,rooms);
  const outer=!target.curveControl && !roomId && !!singleRoomForSide(target,oppositeFaceV73O(side),rooms);
  const requested=scope==='auto'?(roomId?'room':outer?'exterior':'face'):scope;
  if(requested==='room' && roomId){
    const ids=walls.filter(w=>!w.curveControl && (singleRoomForSide(w,'positive',rooms)===roomId || singleRoomForSide(w,'negative',rooms)===roomId)).map(w=>w.id);
    return {scope:'room',targetIds:ids,roomId,reason:'Entire enclosed room, only faces toward this room'};
  }
  if(requested==='exterior' && outer){
    const ids=walls.filter(w=>!w.curveControl && (faceRegionV73O(w,'positive',rooms)==='exterior'||faceRegionV73O(w,'negative',rooms)==='exterior')).map(w=>w.id);
    return {scope:'exterior',targetIds:ids,roomId:null,reason:'Outside faces of enclosed building walls'};
  }
  return {scope:'face',targetIds:[id],roomId:null,reason:requested==='face'?'Selected wall face only':'No unambiguous enclosed region; selected face only'};
}
export function applyWallFaceFinishV73O(walls:readonly Wall[],id:string,side:WallFaceSideV73O,finish:WallMaterialId,scope:WallPaintScopeV73O='auto'):{walls:Wall[];preview:WallPaintPreviewV73O}{
  const preview=previewWallPaintV73O(walls,id,side,scope);
  const target=walls.find(w=>w.id===id);
  if(!target)return {walls:[...walls],preview};
  const rooms=preview.scope==='face'?[]:detectPlanarRooms([...walls]);
  const affected=new Set(preview.targetIds);
  return {preview,walls:walls.map(w=>{
    if(!affected.has(w.id))return w;
    const finishSides:WallFaceSideV73O[]=preview.scope==='face'?[side]
      :preview.scope==='room' ? (['positive','negative'] as const).filter(s=>singleRoomForSide(w,s,rooms)===preview.roomId)
      : (['positive','negative'] as const).filter(s=>faceRegionV73O(w,s,rooms)==='exterior');
    if(!finishSides.length)return w;
    const next={...w.faceFinishesV73O};
    for(const s of finishSides)next[s]=finish;
    return {...w,faceFinishesV73O:next};
  })};
}
