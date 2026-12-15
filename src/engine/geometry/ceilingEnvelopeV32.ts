// TECHUVO_ENVELOPE_V32 — explicit per-storey ceiling ownership.
// Never assume an upstairs slab's underside will fill a missing downstairs ceiling.
// The same V25/V26 stair cutout shapes are used for floor and ceiling finishes.
import type { FloorPlan, ArchitecturalStaircase, Point2D } from '../../types/architecture';
import type { FloorRect } from './stairOpeningGeometry';
import type { FloorOpeningV24 } from './linkedStairVoidsV24';
import {compileBimSlabVoidsV66} from './slabVoidV66';

type RoomCandidate = { id: string; points: Point2D[]; area: number };
export type CeilingPieceV32 = { id:string; boundary:Point2D[] };
export type CeilingLayerV32 = {
  levelId:string; elevation:number; rooms:CeilingPieceV32[];
  legacyOpenings:FloorRect[]; linkedOpenings:FloorOpeningV24[];
  skippedOpenVoids:number;
};
const finite=(p:{x:number;y:number})=>Number.isFinite(p.x)&&Number.isFinite(p.y);
const area=(p:readonly Point2D[])=>Math.abs(p.reduce((a,v,i)=>{
  const w=p[(i+1)%p.length];return a+v.x*w.y-w.x*v.y;
},0)/2);
const inside=(p:Point2D,poly:readonly Point2D[])=>{
  let ok=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)ok=!ok;
  }
  return ok;
};
const centroid=(p:readonly Point2D[])=>({x:p.reduce((s,q)=>s+q.x,0)/p.length,y:p.reduce((s,q)=>s+q.y,0)/p.length});
const valid=(p:readonly Point2D[])=>p.length>=3&&p.length<=4096&&p.every(finite)&&area(p)>=0.5;
const isOpenToAbove=(s:{name:string;openToAbove?:boolean})=>
  s.openToAbove===true || /^(atrium|open.to.above|vertical shaft)$/i.test(s.name.trim());

/** The fallback room set is inferred from live walls; never use saved room polygons alone when they are stale. */
export function compileCeilingEnvelopeV32(
  plan: FloorPlan,
  roomsFromWalls:Readonly<Record<string,readonly RoomCandidate[]>>,
  staircaseOpening:(stair:ArchitecturalStaircase)=>FloorRect|null,
):CeilingLayerV32[] {
  const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation);
  return levels.map((level,i)=>{
    const upper=levels[i+1];
    const sourceSpaces=(level.id===plan.activeLevelId ? plan.spaces : null) ?? level.spaces ?? [];
    const rooms=roomsFromWalls[level.id]??[];
    const used=new Set<string>();
    const selection:CeilingPieceV32[]=[];
    let skippedOpenVoids=0;
    const eligible=(s:typeof sourceSpaces[number])=>
      (s.visible&&(s.kind==='interior'||s.kind==='garage'))||
      (!upper&&s.kind==='void'&&/stairwell/i.test(s.name));
    const detected=rooms.filter(r=>valid(r.points));
    if(detected.length){
      // A customer may add or merge rooms while old semantic `spaces` survive.
      // Wall-derived polygons own the geometry; saved spaces only supply meaning.
      // This also prevents an old polygon from duplicating a newly merged room.
      for(const room of detected){
        const center=centroid(room.points);
        const linked=sourceSpaces.filter(s=>valid(s.boundary)&&
          (inside(center,s.boundary)||inside(centroid(s.boundary),room.points)))
          .sort((a,b)=>Math.abs(Math.log(area(a.boundary)/area(room.points)))-
                       Math.abs(Math.log(area(b.boundary)/area(room.points))));
        const semantic=linked[0];
        if(semantic&&(!eligible(semantic)||isOpenToAbove(semantic as typeof semantic &{openToAbove?:boolean}))){
          if(isOpenToAbove(semantic as typeof semantic &{openToAbove?:boolean}))skippedOpenVoids++;
          continue;
        }
        if(!used.has(room.id)){
          used.add(room.id);
          selection.push({id:semantic?.id??room.id,boundary:[...room.points]});
        }
      }
    }else{
      // No live room rings: preserve semantic floor plans (e.g. imported data)
      // until walls are available; don't invent empty geometries.
      for(const s of sourceSpaces){
        if(isOpenToAbove(s as typeof s & {openToAbove?:boolean})){
          skippedOpenVoids++;continue;
        }
        if(eligible(s)&&valid(s.boundary))selection.push({id:s.id,boundary:[...s.boundary]});
      }
    }
    const legacyOpenings:FloorRect[]=upper?(level.staircases??[])
      .filter(s=>s.visible&&s.destinationLevelId===upper.id&&s.assemblyVersion!==47)
      .flatMap(s=>{const r=staircaseOpening(s);return r?[r]:[];}):[];
    // A floor opening affects the underside ceiling immediately below it.
    // Stair V47 cutouts are handled by V55's stair ceiling helper; only
    // explicit manual/shaft holes are appended here to avoid duplicate cuts.
    const linkedOpenings:FloorOpeningV24[]=upper?[
      ...(upper.floorOpenings??[]).filter(h=>h.kind==='stairwell'&&
        ((h.source==='linked-stair-v24'&&h.sourceLevelId===level.id&&h.destinationLevelId===upper.id)||
         (h.source==='manual'&&h.destinationLevelId===upper.id))),
      ...compileBimSlabVoidsV66(plan,upper.id).cuts,
    ]:[];
    // The underside of an upper slab is NOT used as a coverage prerequisite.
    const at=level.elevation+level.height-0.035;
    const elevation=upper?Math.min(at,upper.elevation-0.27):at;
    return{levelId:level.id,elevation,rooms:selection,legacyOpenings,linkedOpenings,skippedOpenVoids};
  });
}
