// TECHUVO_UNIVERSAL_BUILDING_TOPOLOGY_V30A
// Read-only compiler. No material/template branching and no mutation of source plans.
// Output is a topology/diagnostic input for the future constrained roof solver,
// NOT a roof mesh or an authorization to use a height-field approximation.
import type { ArchitecturalSpace, BuildingLevel, FloorPlan, Point2D, Wall } from '../../types/architecture';
import { detectPlanarRooms } from './planarRooms';
import { wallSamples } from './curvedWall';

const EPS = 0.001; // Same editor coordinate join tolerance as planarRooms.
const AREA_EPS = 0.01;
const norm = (v: number) => Math.round(v / EPS) * EPS;
const key = (p: Point2D) => `${Math.round(p.x / EPS)},${Math.round(p.y / EPS)}`;
const point = (p: Point2D): Point2D => ({ x: norm(p.x), y: norm(p.y) });
const dist = (a: Point2D,b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);
const signedArea = (ps: readonly Point2D[]) => ps.reduce((s,p,i) => {
  const q=ps[(i+1)%ps.length]; return s+p.x*q.y-q.x*p.y;
},0)/2;
const absArea = (ps: readonly Point2D[]) => Math.abs(signedArea(ps));
const approx = (a:number,b:number,tolerance=EPS) => Math.abs(a-b)<=tolerance;

export type TopologyIssueCode =
 | 'INVALID_WALL' | 'DUPLICATE_WALL' | 'OPEN_WALL_GRAPH' | 'NO_ENCLOSED_MASS'
 | 'BOUNDARY_NON_MANIFOLD' | 'BOUNDARY_AREA_MISMATCH' | 'AMBIGUOUS_OCCUPANCY'
 | 'ACTIVE_LEVEL_SNAPSHOT_DRIFT' | 'SPACE_BOUNDARY_DRIFT' | 'UPPER_LEVEL_OVERLAP' | 'INVALID_PLAN';
export type TopologyIssueV30A = {levelId:string;code:TopologyIssueCode;severity:'error'|'warning';description:string};
export type TopologyRingV30A = {id:string;points:Point2D[];signedArea:number;kind:'outer'|'hole'};
export type BuildingTopologyLevelV30A = {
  id:string; name:string; elevation:number; height:number;
  source:'active-plan-walls'|'saved-level-walls'|'legacy-plan-walls';
  wallCount:number; detectedCells:number; occupiedCells:number;
  enclosedArea:number; boundaries:TopologyRingV30A[];
  // V30B must perform exact upper-mass subtraction; this metadata is not a roof mesh.
  upperMassLevelIds:string[];
  readyForRoof:boolean;
};
export type BuildingTopologyV30A = {
  planId:string; levels:BuildingTopologyLevelV30A[]; issues:TopologyIssueV30A[];
  safeToCompileRoof:boolean; compilerVersion:'V30A';
};

type InputLevel = {id:string;name:string;elevation:number;height:number;walls:Wall[];spaces:ArchitecturalSpace[];source:BuildingTopologyLevelV30A['source']};

// Imported plans maintain a duplicated active plan.walls array. It must win over a
// stale level snapshot, but the mismatch must remain visible to roof engineering.
function sameWallSnapshot(a:readonly Wall[],b:readonly Wall[]):boolean {
  if(a.length!==b.length)return false;
  const f=(w:Wall)=>[w.id,key(w.start),key(w.end),w.curveControl?key(w.curveControl):'',norm(w.height),norm(w.thickness)].join('|');
  const la=a.map(f).sort(),lb=b.map(f).sort();
  return la.every((v,i)=>v===lb[i]);
}
function sourceLevels(plan:FloorPlan,issues:TopologyIssueV30A[]):InputLevel[] {
  if(!plan.levels?.length)return [{id:plan.activeLevelId??'legacy-main',name:'Ground Floor',elevation:0,height:2.7,walls:plan.walls,spaces:Array.isArray(plan.spaces)?plan.spaces:[],source:'legacy-plan-walls'}];
  const activeId=plan.activeLevelId??plan.levels[0].id;
  return [...plan.levels].sort((a,b)=>a.elevation-b.elevation||a.index-b.index).map((l:BuildingLevel)=>{
    const active=l.id===activeId;
    if(active&&!sameWallSnapshot(plan.walls,l.walls))issues.push({levelId:l.id,code:'ACTIVE_LEVEL_SNAPSHOT_DRIFT',severity:'warning',description:'The editable active plan.walls differ from the saved level.walls; V30A uses active walls. Save/synchronize the level before adopting a roof replacement.'});
    return {id:l.id,name:l.name,elevation:l.elevation,height:l.height,walls:active?plan.walls:l.walls,
      spaces:active?(Array.isArray(plan.spaces)?plan.spaces:(Array.isArray(l.spaces)?l.spaces:[])):
        (Array.isArray(l.spaces)?l.spaces:[]),source:active?'active-plan-walls':'saved-level-walls'};
  });
}
function polygonContains(p:Point2D,poly:readonly Point2D[]):boolean {
  let hit=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    const intersects=((a.y>p.y)!==(b.y>p.y)) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x;
    if(intersects)hit=!hit;
  }
  return hit;
}
function faceSample(ps:readonly Point2D[]):Point2D {
  // Area-weighted polygon centroid, rather than the average of vertices (bad on L-shapes).
  let cx=0,cy=0,crossSum=0;
  for(let i=0;i<ps.length;i++){
    const a=ps[i],b=ps[(i+1)%ps.length],c=a.x*b.y-b.x*a.y;
    crossSum+=c;cx+=(a.x+b.x)*c;cy+=(a.y+b.y)*c;
  }
  if(Math.abs(crossSum)<1e-10)return ps[0];
  const candidate={x:cx/(3*crossSum),y:cy/(3*crossSum)};
  if(polygonContains(candidate,ps))return candidate;
  // Concave polygon centroid can be outside. Sample the fan triangles to find an interior point.
  for(let i=1;i<ps.length-1;i++){
    const p={x:(ps[0].x+ps[i].x+ps[i+1].x)/3,y:(ps[0].y+ps[i].y+ps[i+1].y)/3};
    if(polygonContains(p,ps))return p;
  }
  return candidate;
}
function stableId(points:readonly Point2D[]):string {
  // Deterministic hash for a loop; not a semantic identity guarantee after large remodels.
  const ks=points.map(key), anchor=ks.reduce((idx,k,i)=>k<ks[idx]?i:idx,0);
  const joined=[...ks.slice(anchor),...ks.slice(0,anchor)].join(';');
  let h=2166136261;for(const char of joined)h=Math.imul(h^char.charCodeAt(0),16777619);
  return `ring-${(h>>>0).toString(36)}`;
}
function onSegment(p:Point2D,a:Point2D,b:Point2D):number|null {
  const dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;
  if(len2<1e-12)return null;
  const t=((p.x-a.x)*dx+(p.y-a.y)*dy)/len2;
  if(t<-EPS || t>1+EPS)return null;
  const x=a.x+t*dx,y=a.y+t*dy;
  return Math.hypot(p.x-x,p.y-y)<=EPS?Math.max(0,Math.min(1,t)):null;
}
function canonicalBoundaries(cells:readonly Point2D[][]): {rings:TopologyRingV30A[]; errors:string[]} {
  type Segment={a:Point2D;b:Point2D;count:number};
  const allVertices=[...new Map(cells.flatMap(c=>c.map(p=>[key(p),point(p)] as const))).values()];
  if(allVertices.length>6500)return {rings:[],errors:['Too many boundary vertices to compile safely in V30A']};
  const segments=new Map<string,Segment>();
  for(const cell of cells){
    const ccw=signedArea(cell)>=0?cell:[...cell].reverse();
    for(let i=0;i<ccw.length;i++){
      const a=point(ccw[i]),b=point(ccw[(i+1)%ccw.length]);
      if(dist(a,b)<EPS)continue;
      const parts:[number,Point2D][]=[[0,a],[1,b]];
      for(const v of allVertices){const t=onSegment(v,a,b);if(t!==null&&t>EPS&&t<1-EPS)parts.push([t,v]);}
      parts.sort((a,b)=>a[0]-b[0]);
      for(let j=0;j<parts.length-1;j++){
        const u=parts[j][1],v=parts[j+1][1];if(dist(u,v)<EPS)continue;
        const id=[key(u),key(v)].sort().join('|');
        const old=segments.get(id);
        if(old)old.count++;else segments.set(id,{a:u,b:v,count:1});
      }
    }
  }
  const errors:string[]=[];
  if([...segments.values()].some(e=>e.count>2))errors.push('Non-manifold boundary: more than two faces share a segment');
  const boundary=[...segments.values()].filter(e=>e.count===1);
  const outgoing=new Map<string,number[]>();
  boundary.forEach((edge,i)=>outgoing.set(key(edge.a),[...(outgoing.get(key(edge.a))??[]),i]));
  const used=new Set<number>(),rings:TopologyRingV30A[]=[];
  for(let start=0;start<boundary.length;start++){
    if(used.has(start))continue;
    const ring:Point2D[]=[];let current=start,closed=false;
    for(let steps=0;steps<=boundary.length;steps++){
      if(used.has(current))break;
      used.add(current);
      const e=boundary[current];ring.push(e.a);
      if(key(e.b)===key(boundary[start].a)){closed=true;break;}
      const choices=(outgoing.get(key(e.b))??[]).filter(i=>!used.has(i));
      if(choices.length!==1){errors.push(`Ambiguous or open exterior boundary at ${key(e.b)}`);break;}
      current=choices[0];
    }
    if(!closed||ring.length<3){errors.push('Incomplete exterior boundary cycle');continue;}
    const area=signedArea(ring);
    if(Math.abs(area)<AREA_EPS){errors.push('Zero-area exterior boundary loop');continue;}
    rings.push({id:stableId(ring),points:ring,signedArea:area,kind:area>0?'outer':'hole'});
  }
  return {rings:rings.sort((a,b)=>Math.abs(b.signedArea)-Math.abs(a.signedArea)),errors:[...new Set(errors)]};
}
function invalidWall(w:Wall):boolean {
  // Imported/hand-written JSON must not crash topology diagnostics when a wall
  // is missing required point fields. Reject such walls before geometry work.
  if(!w || typeof w!=='object' || !w.start || !w.end ||
    typeof w.start!=='object' || typeof w.end!=='object')return true;
  const coords=[w.start.x,w.start.y,w.end.x,w.end.y,w.height,w.thickness,...(w.curveControl?[w.curveControl.x,w.curveControl.y]:[])];
  return coords.some(v=>!Number.isFinite(v))||dist(w.start,w.end)<0.005||w.height<=0||w.thickness<=0;
}

export function compileBuildingTopologyV30A(plan:FloorPlan):BuildingTopologyV30A {
  // TypeScript types do not validate JSON at runtime. A report/manifest inside
  // public/templates, or an incomplete import, must fail closed with a clear
  // diagnostic instead of throwing on undefined walls.filter().
  const shape=plan as unknown as Record<string,unknown> | null;
  const badLevels=Array.isArray(shape?.levels) && shape.levels.some(l=>
    !l || typeof l!=='object' || !Array.isArray((l as {walls?:unknown}).walls));
  if(!shape || typeof shape!=='object' || !Array.isArray(shape.walls) ||
     (shape.levels!==undefined && !Array.isArray(shape.levels)) || badLevels) {
    return {planId:typeof shape?.id==='string'?shape.id:'invalid-plan',compilerVersion:'V30A',levels:[],
      issues:[{levelId:'invalid-plan',code:'INVALID_PLAN',severity:'error',
        description:'Not a valid Techuvo floor plan: walls and every level.walls must be arrays.'}],
      safeToCompileRoof:false};
  }
  const issues:TopologyIssueV30A[]=[];
  const levels=sourceLevels(plan,issues);
  const compiled:BuildingTopologyLevelV30A[]=[];
  for(const level of levels){
    const report=(code:TopologyIssueCode,severity:TopologyIssueV30A['severity'],description:string)=>issues.push({levelId:level.id,code,severity,description});
    const invalid=level.walls.filter(invalidWall);
    if(invalid.length)report('INVALID_WALL','error',`${invalid.length} walls have invalid coordinates/dimensions.`);
    const walls=level.walls.filter(w=>!invalidWall(w));
    const dupes=new Set<string>(),seen=new Set<string>();
    for(const w of walls){const k=[key(w.start),key(w.end)].sort().join('|');if(seen.has(k))dupes.add(k);seen.add(k);}
    if(dupes.size)report('DUPLICATE_WALL','error',`${dupes.size} overlapping wall centreline segments detected.`);
    const faces=detectPlanarRooms(walls);
    // A free wall tail can coexist with an enclosed room. Preserve the room but
    // reject roof promotion until the dangling geometry is resolved.
    if(faces.length){
      const faceEdges=faces.flatMap(f=>f.points.map((a,i)=>[a,f.points[(i+1)%f.points.length]] as const));
      let unused=0;
      for(const wall of walls){
        const samples=wallSamples(wall);
        const mid=samples[Math.floor(samples.length/2)];
        if(!faceEdges.some(([a,b])=>onSegment(mid,a,b)!==null))unused++;
      }
      if(unused)report('OPEN_WALL_GRAPH','error',`${unused} wall segments do not belong to any closed cell, including possible dangling extensions.`);
    }
    if(!faces.length&&walls.length)report('NO_ENCLOSED_MASS','error','Walls do not form an enclosed floor region. Roof generation must fail closed.');
    // Architectural spaces ONLY label intended outdoor/void use. They never create roofable
    // geometry or replace a missing wall. Stale spaces are reported rather than silently trusted.
    const excludedKinds=new Set(['terrace','patio','pool','garden','balcony','void']);
    const occupied:Point2D[][]=[];
    const intentionallyExcluded:Point2D[][]=[];
    for(const face of faces){
      const sample=faceSample(face.points);
      const annotations=level.spaces.filter(s=>s.visible&&s.boundary?.length>=3&&polygonContains(sample,s.boundary));
      // Boundary polygons can nest. Only a space that substantially covers THIS face
      // can classify it; a tiny courtyard must not classify an entire estate as void.
      const substantial=(s:ArchitecturalSpace)=>absArea(s.boundary)>=face.area*0.80;
      const outdoor=annotations.filter(s=>substantial(s)&&excludedKinds.has(s.kind) && !(s.kind==='void'&&/stair|atrium/i.test(s.name)));
      const indoor=annotations.filter(s=>substantial(s)&&(s.kind==='interior'||s.kind==='garage'));
      if(outdoor.length&&indoor.length)report('AMBIGUOUS_OCCUPANCY','warning',`Conflicting room annotations near (${norm(sample.x)},${norm(sample.y)}).`);
      if(outdoor.length&&!indoor.length){intentionallyExcluded.push(face.points);continue;}
      occupied.push(face.points);
    }
    // Catch stale polygons that have no actual enclosed room beneath them. This is a warning
    // because historic templates may include separate patios/porches as intentional spaces.
    let stale=0;
    for(const space of level.spaces.filter(s=>s.visible&&(s.kind==='interior'||s.kind==='garage')&&s.boundary?.length>=3)){
      const sample=faceSample(space.boundary);
      if(!faces.some(f=>polygonContains(sample,f.points)))stale++;
    }
    if(stale)report('SPACE_BOUNDARY_DRIFT','warning',`${stale} saved indoor space boundaries have no matching enclosed wall cell; roof must use wall topology, not these saved polygons.`);
    const boundaries=canonicalBoundaries(occupied);
    for(const error of boundaries.errors)report('BOUNDARY_NON_MANIFOLD','error',error);
    let cellArea=occupied.reduce((a,c)=>a+absArea(c),0);
    // Nested closed wall rings are not safely representable as ordinary adjacent
    // faces. An explicitly outdoor/void nested ring is a hole. An unannotated
    // nested ring must be rejected, not quietly roofed over as occupied space.
    const nested=new Set<string>();
    for(let i=0;i<boundaries.rings.length;i++){
      const inside=boundaries.rings.some((outer,j)=>i!==j && outer.signedArea>0 &&
        Math.abs(outer.signedArea)>Math.abs(boundaries.rings[i].signedArea)+AREA_EPS &&
        polygonContains(boundaries.rings[i].points[0],outer.points));
      if(inside)nested.add(boundaries.rings[i].id);
    }
    for(const ring of boundaries.rings.filter(r=>nested.has(r.id)&&r.kind==='outer')){
      report('AMBIGUOUS_OCCUPANCY','error',`Nested enclosed ring ${ring.id} has no explicit outdoor/void classification; identify courtyard vs enclosed interior.`);
    }
    // The excluded face is only a hole if contained strictly inside an occupied
    // region. Exterior terraces remain exterior, not voids punched into a roof.
    for(const hole of intentionallyExcluded){
      const sample=hole[0];
      const surrounded=occupied.some(o=>absArea(o)>absArea(hole)+AREA_EPS&&polygonContains(sample,o));
      if(!surrounded)continue;
      const ring=[...hole].reverse().map(point);
      const a=signedArea(ring);
      if(a>=-AREA_EPS){report('BOUNDARY_NON_MANIFOLD','error','An intentional courtyard hole has invalid winding.');continue;}
      boundaries.rings.push({id:stableId(ring),points:ring,signedArea:a,kind:'hole'});
      cellArea-=absArea(hole);
    }
    const ringArea=boundaries.rings.reduce((a,r)=>a+r.signedArea,0);
    if(occupied.length&&(!boundaries.rings.length||!approx(ringArea,cellArea,Math.max(0.1,cellArea*0.001)))){
      report('BOUNDARY_AREA_MISMATCH','error',`Union area ${ringArea.toFixed(2)} m² differs from cell area ${cellArea.toFixed(2)} m².`);
    }
    if(!occupied.length&&walls.length&&!issues.some(i=>i.levelId===level.id&&i.code==='NO_ENCLOSED_MASS'))
      report('NO_ENCLOSED_MASS','error','No usable enclosed building mass remains after intentional outdoor voids.');
    const higher=levels.filter(l=>l.elevation>level.elevation+EPS);
    compiled.push({id:level.id,name:level.name,elevation:level.elevation,height:level.height,
      source:level.source,wallCount:level.walls.length,detectedCells:faces.length,occupiedCells:occupied.length,
      enclosedArea:cellArea,boundaries:boundaries.rings,
      upperMassLevelIds:higher.map(l=>l.id),
      readyForRoof:occupied.length>0&&!issues.some(i=>i.levelId===level.id&&i.severity==='error')});
  }
  return {planId:plan.id,compilerVersion:'V30A',levels:compiled,issues,
    safeToCompileRoof:compiled.some(l=>l.readyForRoof)&&!issues.some(i=>i.severity==='error')};
}
