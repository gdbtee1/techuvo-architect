/** Techuvo V73E — immutable stair-core construction GEOMETRY CONTRACT.
 *
 * No plan/store mutations, triangulation, Boolean cuts, R3F objects or Rapier
 * colliders are made here. This compiles the EXACT world-space tread and
 * intermediate-landing footprint candidates and separately evaluates where
 * a floor/ceiling opening will be required. Any downstream geometry producer
 * must consume an accepted version of these primitives, NOT invent a new
 * opening rectangle from a stair bounding box.
 *
 * A successful preview is NOT permission to modify a property. The semantic
 * floor coverage, wall penetration, headroom swept volumes, opening unions,
 * supports and physics parity are explicit unresolved construction gates.
 */
import type { FloorPlan, Point2D } from '../../types/architecture';
import {
  previewStairCoreV73D,
  type CoreSpecV73D,
  type CoreVertex3V73D,
} from './stairCorePlannerV73D';

export type StairSolidV73E = {
  id: string;
  connectionId: string;
  levelId: string;
  kind: 'tread' | 'turn-landing';
  /** World X/Z footprint (x/y in floor plan). Convex polygon. */
  polygon: Point2D[];
  /** Top of the visible solid AND the walking surface, world Y. */
  topElevation: number;
  thickness: number;
  /** Physical collider is a future commit step, never installed in preview. */
  colliderStatus: 'preview-only';
};
export type StairCutIntentV73E = {
  id: string;
  connectionId: string;
  levelId: string;
  surface: 'source-ceiling' | 'destination-slab';
  planeElevation: number;
  undersideElevation: number;
  polygons: Point2D[][];
  preserveLandingPolygon: Point2D[] | null;
  sourcePrimitiveIds: string[];
  /** NOT APPROVED for cutout Boolean or mesh updates. */
  status: 'review-required';
};
export type StairConstructionIssueV73E = {
  code: string;
  severity: 'error' | 'warning';
  detail: string;
  levelId?: string;
  elementId?: string;
};
export type StairCoreConstructionV73E = {
  version: 'V73E';
  readonly: true;
  geometryValid: boolean;
  readyToApply: false;
  coreId: string;
  solids: StairSolidV73E[];
  cuts: StairCutIntentV73E[];
  issues: StairConstructionIssueV73E[];
  unresolvedGates: readonly string[];
};
export type StairConstructionProfileV73E = {
  headroom?: number;
  structuralSlabDepth?: number;
  treadThickness?: number;
  landingThickness?: number;
};

const EPS = 1e-7;
const finite = (...numbers: number[]) => numbers.every(Number.isFinite);
const cross = (a: Point2D,b: Point2D,c: Point2D) =>
  (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const left = (a:Point2D,b:Point2D,c:Point2D) => cross(a,b,c);
const mix = (a:CoreVertex3V73D,b:CoreVertex3V73D,t:number):Point2D => ({
  x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,
});
function quadOnRun(a:Point2D,b:Point2D,width:number):Point2D[] {
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  if(length<EPS)throw new Error('COLLAPSED_STAIR_RUN');
  const nx=-dy*width/(2*length),ny=dx*width/(2*length);
  return [{x:a.x+nx,y:a.y+ny},{x:b.x+nx,y:b.y+ny},
    {x:b.x-nx,y:b.y-ny},{x:a.x-nx,y:a.y-ny}];
}
function interiorOverlapConvex(a: readonly Point2D[],b: readonly Point2D[]):boolean {
  if(a.length<3||b.length<3)return false;
  for(const poly of [a,b]){
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length];
      const nx=q.y-p.y,ny=p.x-q.x;
      const pa=a.map(v=>v.x*nx+v.y*ny),pb=b.map(v=>v.x*nx+v.y*ny);
      const apart=Math.min(...pa)>=Math.max(...pb)-EPS||Math.min(...pb)>=Math.max(...pa)-EPS;
      if(apart)return false;
    }
  }
  return true;
}
function inside(point:Point2D,poly:readonly Point2D[]):boolean {
  let result=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    const ab=Math.hypot(b.x-a.x,b.y-a.y);
    if(ab>EPS && Math.abs(cross(a,b,point))/ab<1e-5 &&
      (point.x-a.x)*(point.x-b.x)+(point.y-a.y)*(point.y-b.y)<=1e-5)return true;
    if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)result=!result;
  }
  return result;
}
const centroid=(p:readonly Point2D[]):Point2D=>({x:p.reduce((s,q)=>s+q.x,0)/p.length,y:p.reduce((s,q)=>s+q.y,0)/p.length});
const UNKNOWN_GATES = [
  'Real floor/ceiling polygons must be triangulated and candidate cuts clipped to their actual solids',
  'Overlapping cuts and legacy voids require a validated polygon-union operation',
  'Swept headroom, guards, wall/door collisions and stair support require geometry checks',
  'Visible tread/landing geometries and Rapier colliders must come from the same accepted solids',
  'Arrival landings need positive floor support and safe connections to adjacent rooms',
  'A browser walkthrough and jurisdiction-specific design review are still required',
] as const;

export function compileStairCoreConstructionV73E(
  plan:FloorPlan,spec:CoreSpecV73D,profile:StairConstructionProfileV73E={}
):StairCoreConstructionV73E {
  const core=previewStairCoreV73D(plan,spec);
  const issues:StairConstructionIssueV73E[]=core.issues.map(issue=>({...issue}));
  const solids:StairSolidV73E[]=[],cuts:StairCutIntentV73E[]=[];
  const headroom=profile.headroom??2.05,slab=profile.structuralSlabDepth??0.24;
  const treadThickness=profile.treadThickness??0.045,landingThickness=profile.landingThickness??0.18;
  const add=(code:string,detail:string,levelId?:string,elementId?:string,severity:'error'|'warning'='error')=>
    issues.push({code,detail,severity,...(levelId?{levelId}:{}),...(elementId?{elementId}:{})});
  const result=():StairCoreConstructionV73E=>({version:'V73E',readonly:true,
    geometryValid:core.valid&&!issues.some(i=>i.severity==='error'),readyToApply:false,
    coreId:spec.id,solids,cuts,issues,unresolvedGates:UNKNOWN_GATES});
  if(!finite(headroom,slab,treadThickness,landingThickness)||headroom<1.8||headroom>3.5||
      slab<=0||slab>1||treadThickness<=0||treadThickness>0.3||
      landingThickness<=0||landingThickness>0.8){
    add('INVALID_CONSTRUCTION_PROFILE','Slab, landing, tread or headroom dimensions are invalid');return result();
  }
  if(!core.valid)return result();
  const byId=new Map((plan.levels??[]).map(level=>[level.id,level]));
  for(const connection of core.connections){
    const source=byId.get(connection.sourceLevelId),destination=byId.get(connection.destinationLevelId);
    if(!source||!destination){add('LEVEL_MISSING','Connection references a missing level');continue;}
    const primitiveIds:string[]=[];
    for(const flight of connection.flights){
      const deltaY=flight.to.elevation-flight.from.elevation;
      const horizontalLength=Math.hypot(flight.to.x-flight.from.x,flight.to.y-flight.from.y);
      if(deltaY<=0||horizontalLength<EPS||flight.riserCount<1){
        add('INVALID_FLIGHT','Stair run is collapsed or has invalid rise',source.id,flight.id);continue;
      }
      for(let i=0;i<flight.riserCount;i++){
        const a=mix(flight.from,flight.to,i/flight.riserCount),b=mix(flight.from,flight.to,(i+1)/flight.riserCount);
        const id=`${flight.id}:tread:${i}`;
        solids.push({id,connectionId:connection.id,levelId:source.id,kind:'tread',
          polygon:quadOnRun(a,b,spec.flightWidth),
          topElevation:flight.from.elevation+deltaY*(i+1)/flight.riserCount,
          thickness:treadThickness,colliderStatus:'preview-only'});
        primitiveIds.push(id);
      }
    }
    const mid=connection.landings[0];
    const midSolid:StairSolidV73E={id:mid.id,connectionId:connection.id,levelId:source.id,
      kind:'turn-landing',polygon:mid.polygon.map(p=>({...p})),topElevation:mid.elevation,
      thickness:landingThickness,colliderStatus:'preview-only'};
    solids.push(midSolid);primitiveIds.push(midSolid.id);
    const parts=solids.filter(s=>s.connectionId===connection.id);
    // The ceiling is owned by the source room, not the floor slab of the next
    // storey. These may sit at different absolute elevations in tall rooms.
    const surfaces=[
      {surface:'source-ceiling' as const,levelId:source.id,plane:source.elevation+source.height,under:source.elevation+source.height},
      {surface:'destination-slab' as const,levelId:destination.id,plane:destination.elevation,under:destination.elevation-slab},
    ];
    for(const item of surfaces){
      if(!finite(item.plane,item.under)){add('INVALID_SURFACE_ELEVATION','Structural surface elevation is non-finite',item.levelId);continue;}
      const hits=parts.filter(part=>part.topElevation+headroom>item.under+EPS);
      const polygons=hits.map(part=>part.polygon.map(p=>({...p})));
      const protectedLanding=item.surface==='destination-slab'?connection.landings[1].polygon.map(p=>({...p})):null;
      if(protectedLanding){
        for(const part of hits){
          if(interiorOverlapConvex(part.polygon,protectedLanding))
            add('CUT_INTRUDES_ARRIVAL_LANDING','Proposed cut would remove protected arrival floor',item.levelId,part.id);
        }
      }
      cuts.push({id:`${connection.id}:${item.surface}`,connectionId:connection.id,
        levelId:item.levelId,surface:item.surface,planeElevation:item.plane,
        undersideElevation:item.under,polygons,preserveLandingPolygon:protectedLanding,
        sourcePrimitiveIds:hits.map(s=>s.id),status:'review-required'});
      // Flag intersections with stored manual or other linked voids for union
      // review, never silently subtract two independently generated regions.
      if(item.surface==='destination-slab'){
        for(const existing of destination.floorOpenings??[]){
          if(existing.polygon?.some(p=>!finite(p.x,p.y)))continue;
          if(polygons.some(poly=>interiorOverlapConvex(poly,existing.polygon??[])))
            add('OPENING_UNION_REVIEW_REQUIRED',`Core opening overlaps saved opening ${existing.id}`,destination.id,existing.id,'warning');
        }
      }
    }
    // Saved room polygons are not the full floor coverage source (detected and
    // manually authored slabs also exist). These are conservative diagnostics.
    const knownSpaces=(destination.spaces??[]).filter(s=>s.visible!==false&&s.kind!=='void'&&s.boundary?.length>=3);
    const arrival=centroid(connection.landings[1].polygon);
    if(!knownSpaces.length)add('DESTINATION_FLOOR_COVERAGE_UNVERIFIED',
      'Destination has no saved solid floor region; generated/manual slab support requires runtime verification',destination.id,connection.landings[1].id,'warning');
    else if(!knownSpaces.some(space=>inside(arrival,space.boundary)))
      add('ARRIVAL_SUPPORT_UNVERIFIED','Arrival landing center is not within a saved solid floor region',destination.id,connection.landings[1].id,'warning');
    // This is not yet a validated wall-solid intersection: identify potentially
    // intersecting partition baselines to review during 3D collision checks.
    const trial=solids.filter(s=>s.connectionId===connection.id);
    const wallCandidates=(source.walls??[]).filter(w=>trial.some(part=>{
      const p=part.polygon;
      if(inside(w.start,p)||inside(w.end,p))return true;
      return p.some((a,i)=>{
        const b=p[(i+1)%p.length];
        const side1=left(a,b,w.start),side2=left(a,b,w.end);
        const side3=left(w.start,w.end,a),side4=left(w.start,w.end,b);
        return side1*side2<-EPS&&side3*side4<-EPS;
      });
    }));
    if(wallCandidates.length)add('WALL_INTERSECTION_REVIEW_REQUIRED',
      `Flight or landing footprints intersect ${wallCandidates.length} wall baseline(s); heights and physical openings not evaluated`,source.id,undefined,'warning');
    if(primitiveIds.length<2)add('EMPTY_STAIR_GEOMETRY','No usable stair steps generated',source.id);
  }
  // Zero-input mutation contract: original plan and V73D spec are never written.
  return result();
}
