/** TECHUVO V73H — deterministic, non-mutating stair-core construction gate.
 * The same floor-region and opening evidence used by the viewport is supplied
 * by the V73H evidence adapter. This rejects unsafe landing/void combinations;
 * it NEVER authorizes a commit before actual mesh/collider parity exists.
 */
import type {Point2D} from '../../types/architecture';
import type {StairCoreConstructionV73E} from './stairCoreConstructionV73E';
import type {PlacementResultV73G} from './stairCorePlacementV73G';

export type LevelEvidenceV73H={
  levelId:string;
  /** Accepted V67B regions, not raw space names or conceptual footprints. */
  floorRegions: {id:string;polygon:Point2D[]}[];
  /** What the actual shared V53 cutter will consume for this level. */
  linkedCuts: {id:string;polygon:Point2D[]}[];
  legacyCuts: {minX:number;maxX:number;minZ:number;maxZ:number}[];
  floorResolutionIssues:string[];
  ignoredCuts:string[];
};
export type GateIssueV73H={severity:'error'|'warning'|'blocker';code:string;detail:string;levelId?:string;connectionId?:string};
export type LandingCheckV73H={connectionId:string;levelId:string;floorSamplesCovered:number;floorSamplesTotal:number;intersectedExistingCuts:string[];coverageStatus:'supported-in-model'|'uncovered'|'unknown'};
export type StairCoreGateV73H={
  version:'V73H';
  previewGeometryAccepted:boolean;
  structuralCommitAllowed:false;
  hasBlockingIssues:boolean;
  inspectedConnections:number;
  landings:LandingCheckV73H[];
  issues:GateIssueV73H[];
  notVerified:string[];
};
const EPS=1e-7;
const validPolygon=(p:readonly Point2D[])=>p.length>=3&&p.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y))&&Math.abs(p.reduce((s,a,i)=>{
  const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y;
},0))>EPS;
function insideOrBoundary(p:Point2D,poly:readonly Point2D[]):boolean{
  if(!validPolygon(poly))return false;
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i],cross=(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
    if(Math.abs(cross)<1e-6&&(p.x-a.x)*(p.x-b.x)+(p.y-a.y)*(p.y-b.y)<1e-5)return true;
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
}
function samplePolygon(poly:readonly Point2D[]):Point2D[]{
  if(!validPolygon(poly))return [];
  // Deterministic interior grid for arbitrary, possibly concave landing polygons.
  const xmin=Math.min(...poly.map(p=>p.x)),xmax=Math.max(...poly.map(p=>p.x));
  const ymin=Math.min(...poly.map(p=>p.y)),ymax=Math.max(...poly.map(p=>p.y));
  const result:Point2D[]=[];
  for(let y=0;y<7;y++)for(let x=0;x<7;x++){
    const p={x:xmin+(x+.5)*(xmax-xmin)/7,y:ymin+(y+.5)*(ymax-ymin)/7};
    if(insideOrBoundary(p,poly))result.push(p);
  }
  const centroid={x:poly.reduce((s,p)=>s+p.x,0)/poly.length,y:poly.reduce((s,p)=>s+p.y,0)/poly.length};
  if(insideOrBoundary(centroid,poly))result.push(centroid);
  return result;
}
function strictlyInside(p:Point2D,poly:readonly Point2D[]):boolean{
  if(!insideOrBoundary(p,poly))return false;
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b.x-a.x,dy=b.y-a.y;
    const cross=dx*(p.y-a.y)-dy*(p.x-a.x);
    if(Math.abs(cross)<1e-6 && (p.x-a.x)*(p.x-b.x)+(p.y-a.y)*(p.y-b.y)<=1e-5)return false;
  }
  return true;
}
function crosses(a:Point2D,b:Point2D,c:Point2D,d:Point2D):boolean{
  const cross=(p:Point2D,q:Point2D,r:Point2D)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  return cross(a,b,c)*cross(a,b,d)<-EPS&&cross(c,d,a)*cross(c,d,b)<-EPS;
}
/** Detect positive-area overlap for convex or concave simple polygons.
 * Collinear edge contact alone is not treated as lost landing area. */
function polygonsOverlapInterior(a:readonly Point2D[],b:readonly Point2D[]):boolean{
  if(!validPolygon(a)||!validPolygon(b))return false;
  if(a.some(p=>strictlyInside(p,b))||b.some(p=>strictlyInside(p,a)))return true;
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    if(crosses(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))return true;
  }
  return samplePolygon(a).some(p=>strictlyInside(p,b))||samplePolygon(b).some(p=>strictlyInside(p,a));
}
/** A conservative check: sample coverage never proves a production boolean or a
 * code-compliant landing. Missing samples DO conclusively block the proposed
 * model placement until the floor region is corrected. */
export function assessStairCoreCommitGateV73H(
  preview:StairCoreConstructionV73E,
  placement:PlacementResultV73G,
  evidence:readonly LevelEvidenceV73H[],
):StairCoreGateV73H {
  const issues:GateIssueV73H[]=[],landings:LandingCheckV73H[]=[];
  const add=(severity:GateIssueV73H['severity'],code:string,detail:string,levelId?:string,connectionId?:string)=>
    issues.push({severity,code,detail,...(levelId?{levelId}:{}),...(connectionId?{connectionId}:{})});
  if(!preview.geometryValid)add('error','GEOMETRY_REJECTED','The stair construction compiler rejected this proposal');
  if(!placement.geometryAccepted)add('error','PLACEMENT_REJECTED','Wall, staircase, or other placement conflicts remain');
  const byLevel=new Map(evidence.map(e=>[e.levelId,e]));
  const destinations=preview.cuts.filter(c=>c.surface==='destination-slab');
  const sourceCount=preview.cuts.filter(c=>c.surface==='source-ceiling').length;
  if(!destinations.length||sourceCount!==destinations.length)
    add('error','INCOMPLETE_CORE_CONNECTIONS','Every story connection must have source ceiling and destination slab intents');
  for(const cut of destinations){
    const level=byLevel.get(cut.levelId);
    const samples=cut.preserveLandingPolygon?samplePolygon(cut.preserveLandingPolygon):[];
    let covered=0;
    const intersections:string[]=[];
    if(!level){add('error','LEVEL_EVIDENCE_MISSING','No shared floor/cutout evidence exists for the destination level',cut.levelId,cut.connectionId);
    } else {
      for(const raw of level.floorResolutionIssues)
        add('warning','FLOOR_REGION_DIAGNOSTIC',raw,level.levelId,cut.connectionId);
      for(const raw of level.ignoredCuts)
        add('blocker','SHARED_CUT_REJECTED',raw,level.levelId,cut.connectionId);
      for(const p of samples){
        if(level.floorRegions.some(r=>insideOrBoundary(p,r.polygon)))covered++;
      }
      const overlaps=[] as string[];
      for(const h of level.linkedCuts)if(polygonsOverlapInterior(cut.preserveLandingPolygon??[],h.polygon))overlaps.push(h.id);
      for(let i=0;i<level.legacyCuts.length;i++){
        const r=level.legacyCuts[i],poly=[{x:r.minX,y:r.minZ},{x:r.maxX,y:r.minZ},{x:r.maxX,y:r.maxZ},{x:r.minX,y:r.maxZ}];
        if(polygonsOverlapInterior(cut.preserveLandingPolygon??[],poly))overlaps.push(`legacy:${i}`);
      }
      intersections.push(...overlaps);
      if(overlaps.length)add('error','ARRIVAL_INTERSECTS_EXISTING_OPENING',
        `Protected landing overlaps ${overlaps.join(', ')}`,level.levelId,cut.connectionId);
      if(samples.length&&covered!==samples.length)add('error','ARRIVAL_FLOOR_COVERAGE_GAP',
        `Only ${covered}/${samples.length} landing samples are covered by V67B accepted floor regions`,level.levelId,cut.connectionId);
      if(!level.floorRegions.length)add('error','NO_ACCEPTED_FLOOR_REGIONS','No accepted floor regions at the destination level',level.levelId,cut.connectionId);
    }
    if(samples.length===0)add('error','INVALID_LANDING_POLYGON','No valid protected landing polygon',cut.levelId,cut.connectionId);
    landings.push({connectionId:cut.connectionId,levelId:cut.levelId,
      floorSamplesCovered:covered,floorSamplesTotal:samples.length,intersectedExistingCuts:intersections,
      coverageStatus:!level?'unknown':covered===samples.length&&samples.length>0&&!intersections.length?'supported-in-model':'uncovered'});
    if(!cut.polygons.length)add('error','NO_DESTINATION_SLAB_CUT','The required destination floor opening has no cut candidates',cut.levelId,cut.connectionId);
    for(const polygon of cut.polygons){
      if(!validPolygon(polygon))add('error','INVALID_CUT_POLYGON','A destination slab cut candidate is degenerate',cut.levelId,cut.connectionId);
    }
  }
  // A positive sampling assessment must NEVER change these hard structural gates:
  // V73E cut footprints are NOT unioned/triangulated into matched visual+physics slabs,
  // and their swept headroom/rail/structural interfaces are not yet accepted.
  add('blocker','BOOLEAN_CUT_PARITY_NOT_IMPLEMENTED',
    'Individual cut candidates have not been unioned, intersected with actual slabs, and triangulated for render and Rapier');
  add('blocker','STAIR_COLLIDER_PARITY_NOT_IMPLEMENTED',
    'The stair preview solids do not yet produce the same validated mesh for appearance and physics');
  add('blocker','SWEPT_HEADROOM_AND_GUARD_NOT_VERIFIED',
    'Headroom, protective guards, and the complete route through the connected floors need verification');
  return {version:'V73H',previewGeometryAccepted:preview.geometryValid&&placement.geometryAccepted,
    structuralCommitAllowed:false,hasBlockingIssues:issues.some(i=>i.severity!=='warning'),
    inspectedConnections:destinations.length,landings,issues,
    notVerified:['Exact Boolean floor and ceiling cutout topology',
      'Identical structural surface and Rapier collider meshes',
      'Human-volume headroom and guardrail clearance',
      'Browser walkthrough and jurisdiction-specific code compliance']};
}
