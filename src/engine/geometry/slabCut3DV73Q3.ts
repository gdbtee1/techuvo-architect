/** V73Q3 — 3D ceiling/slab opening authoring, pure and preview-only.
 * A cut requested from the LOWER ceiling targets the immediately higher
 * structural slab. Every committed cut still uses the V73K/V53/V66 pipeline.
 */
import type {FloorPlan,Point2D} from '../../types/architecture';
export type SlabCutSurfaceV73Q3 = 'ceiling'|'slab';
export type SlabCutTargetV73Q3 = Readonly<{
  sourceLevelId:string; targetLevelId:string; source:SlabCutSurfaceV73Q3;
  elevation:number; fromBelow:boolean;
}>;
const GRID=0.05;
export function snapCutPointV73Q3(point:Point2D):Point2D {
  return {x:Number((Math.round(point.x/GRID)*GRID).toFixed(2)),
    y:Number((Math.round(point.y/GRID)*GRID).toFixed(2))};
}
export function cutTargetV73Q3(plan:FloorPlan,levelId:string,source:SlabCutSurfaceV73Q3):SlabCutTargetV73Q3|null{
  const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation);
  const index=levels.findIndex(level=>level.id===levelId);
  if(index<0)return null;
  const current=levels[index];
  const target=source==='ceiling'?levels[index+1]:current;
  if(!target||(source==='ceiling'&&target.elevation<=current.elevation))return null;
  // V32 ceiling surface sits below the upper slab. Use the same elevation
  // convention for the *temporary* underside drawing plane only.
  const y=source==='ceiling'?
    Math.min(current.elevation+current.height-.035,target.elevation-.27)-.045:
    target.elevation+.065;
  if(!Number.isFinite(y))return null;
  return {sourceLevelId:current.id,targetLevelId:target.id,source,elevation:y,
    fromBelow:source==='ceiling'};
}
export function appendCutPointV73Q3(points:readonly Point2D[],raw:Point2D):Point2D[]{
  if(!Number.isFinite(raw.x)||!Number.isFinite(raw.y)||points.length>=16)return [...points];
  const point=snapCutPointV73Q3(raw);
  const prev=points[points.length-1];
  if(prev&&Math.hypot(prev.x-point.x,prev.y-point.y)<.01)return [...points];
  return [...points.map(p=>({...p})),point];
}
export function moveCutPointV73Q3(points:readonly Point2D[],index:number,raw:Point2D):Point2D[]{
  if(!Number.isInteger(index)||index<0||index>=points.length||
     !Number.isFinite(raw.x)||!Number.isFinite(raw.y))return [...points];
  const point=snapCutPointV73Q3(raw);
  return points.map((p,i)=>i===index?point:{...p});
}
export function validCutSessionV73Q3(plan:FloorPlan,sourceId:string,targetId:string,source:SlabCutSurfaceV73Q3):boolean{
  const resolved=cutTargetV73Q3(plan,sourceId,source);
  return resolved?.targetLevelId===targetId;
}
