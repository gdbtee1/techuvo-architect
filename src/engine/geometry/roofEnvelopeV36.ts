// TECHUVO V36 — One opt-in, FAIL-CLOSED roof/wall coverage transaction.
// This module is independent of project/template names and does not modify state.
// It distinguishes unfinished sketch walls from enclosed roofable wall topology.
// Important: this is an architectural safety gate, NOT a finished valley solver.
import * as THREE from 'three';
import type {FloorPlan, Wall, Point2D} from '../../types/architecture';
import {detectPlanarRooms} from './planarRooms';
import {wallPoint} from './curvedWall';
import {buildRoofPreviewV31} from './roofPreviewV31';
import {buildRoofFacadeConnectionV35} from './roofFacadeConnectionV35';
import {offsetRoofContourV30F} from './roofEaveAssemblyV30F';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';

type P=Point2D;
export type V36Code='UNFINISHED_WALLS_IGNORED'|'NO_ENCLOSED_MASS'|'INVALID_TOPOLOGY'|
  'ROOF_GEOMETRY_REJECTED'|'ROOF_OUTSIDE_FOOTPRINT'|'UNCOVERED_ROOF_AREA'|
  'UNSUPPORTED_WALL_JUNCTIONS'|'ROOF_CONTROL_UNSUPPORTED'|'MAX_GEOMETRY_EXCEEDED';
export type V36Issue={code:V36Code;severity:'warning'|'error';message:string;levelId?:string};
export type V36Report={accepted:boolean;candidateAccepted:boolean;issues:V36Issue[];
  sourceWalls:number;roofableWalls:number;ignoredWallIds:string[];
  occupiedSampleCount:number;uncoveredSampleCount:number;fittedWallSegments:number;
  unsupportedWallSegments:number;roofTriangles:number};
export type V36Assembly={roof:THREE.BufferGeometry|null;wallInfill:THREE.BufferGeometry|null;report:V36Report};
const EPS=.006;
const withinSegment=(p:P,a:P,b:P)=>{
  const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
  if(d2<1e-10)return false;
  const t=((p.x-a.x)*dx+(p.y-a.y)*dy)/d2;
  return t>=-EPS&&t<=1+EPS&&Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)<EPS;
};
const pointInside=(p:P,ring:readonly P[])=>{
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
};
/**
 * Whole-wall selection for ROOF INPUT ONLY. Dangling sketch walls do not
 * enlarge exterior bounds. Editable plan, open walls, undo history are untouched.
 * The graph kernel is the same on every saved template and every new house.
 */
export function roofableWallSubsetV36(walls:readonly Wall[]):{walls:Wall[];ignoredIds:string[];roomCount:number}{
  // Imported JSON is untrusted: invalid or enormous sketches must not crash the roof compiler.
  if(walls.length>800)return{walls:[],ignoredIds:walls.map(w=>w?.id??'invalid-wall'),roomCount:0};
  const finiteWall=(w:Wall)=>Boolean(w?.start&&w?.end&&w.height>0&&w.thickness>0&&
    [w.start.x,w.start.y,w.end.x,w.end.y,w.height,w.thickness,
    ...(w.curveControl?[w.curveControl.x,w.curveControl.y]:[])].every(Number.isFinite));
  const clean=walls.filter(finiteWall);
  const rooms=detectPlanarRooms(clean);
  if(!rooms.length)return{walls:[],ignoredIds:walls.map(w=>w?.id??'invalid-wall'),roomCount:0};
  const edges=rooms.flatMap(r=>r.points.map((a,i)=>[a,r.points[(i+1)%r.points.length]] as const));
  const valid:Wall[]=[],ignoredIds:string[]=[];
  for(const w of walls){
    if(!finiteWall(w)){ignoredIds.push(w?.id??'invalid-wall');continue;}
    // Three true curve positions guard against a wall merely touching a corner.
    const probes=[0.25,0.50,0.75].map(t=>wallPoint(w,t));
    const sharesBoundary=probes.every(p=>edges.some(([a,b])=>withinSegment(p,a,b)));
    if(sharesBoundary)valid.push(w);else ignoredIds.push(w.id);
  }
  return{walls:valid,ignoredIds,roomCount:rooms.length};
}
/** Resolve active plan.walls and each saved level without ever modifying user JSON. */
export function roofInputPlanV36(plan:FloorPlan):{plan:FloorPlan;ignoredWallIds:string[];sourceWalls:number;roofableWalls:number}{
  const activeId=plan.activeLevelId??plan.levels?.[0]?.id;
  const rawLevels=(plan.levels?.length?plan.levels:[{id:activeId??'ground',name:'Ground Floor',index:0,
    elevation:0,height:2.7,walls:plan.walls,openings:plan.openings,sceneObjects:plan.sceneObjects,spaces:plan.spaces}]);
  const subsets=rawLevels.map(l=>{
    const current=l.id===activeId?plan.walls:l.walls;
    return{id:l.id,source:current,...roofableWallSubsetV36(current)};
  });
  const levels=plan.levels?.map(l=>({...l,walls:subsets.find(x=>x.id===l.id)?.walls??[]}));
  const active=subsets.find(x=>x.id===activeId)??subsets[0];
  return{plan:{...plan,walls:active?.walls??[],levels},
    ignoredWallIds:subsets.flatMap(x=>x.ignoredIds),
    sourceWalls:subsets.reduce((s,x)=>s+x.source.length,0),
    roofableWalls:subsets.reduce((s,x)=>s+x.walls.length,0)};
}
/** A mitered 90° corner is sqrt(2) times farther from a wall corner than
 * the eave setback. A circular distance-to-wall guard incorrectly rejects
 * every ordinary rectangular roof at its corners. Compare with the EXACT
 * shared offset contour used by V31, not an arbitrary distance threshold. */
export function checkActualRoofEavesV36(topology:ReturnType<typeof compileBuildingTopologyV30A>,
  positions:readonly number[],normals:readonly number[],overhang:number):{
    ok:boolean;sampled:number;unsupported:number;issues:string[]}{
  const issues:string[]=[],eaves:P[][]=[];
  const courtyards=topology.levels.flatMap(l=>l.boundaries.filter(b=>b.kind==='hole').map(b=>b.points));
  for(const level of topology.levels){
    for(const ring of level.boundaries.filter(b=>b.kind==='outer')){
      const eave=offsetRoofContourV30F(ring.points,overhang);
      if(!eave.ok){issues.push(`INVALID_EAVE:${level.id}:${eave.code}`);continue;}
      eaves.push(eave.eaveContour);
    }
  }
  if(!eaves.length||!positions.length||positions.length%9!==0||positions.length!==normals.length)
    issues.push('INVALID_OR_EMPTY_ROOF');
  if(issues.length)return{ok:false,sampled:0,unsupported:0,issues};
  const near=(p:P,poly:readonly P[],tolerance=.045)=>poly.some((a,i)=>{
    const b=poly[(i+1)%poly.length],dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;
    const t=len2?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len2)):0;
    return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)<=tolerance;
  });
  let sampled=0,unsupported=0;
  for(let i=0;i<positions.length;i+=9){
    const ny=(normals[i+1]+normals[i+4]+normals[i+7])/3;
    if(ny<=.10)continue;
    const a={x:positions[i],y:positions[i+2]},b={x:positions[i+3],y:positions[i+5]},
      c={x:positions[i+6],y:positions[i+8]};
    const probes=[a,b,c,{x:(a.x+b.x+c.x)/3,y:(a.y+b.y+c.y)/3},
      {x:(a.x+b.x)/2,y:(a.y+b.y)/2},{x:(b.x+c.x)/2,y:(b.y+c.y)/2},
      {x:(c.x+a.x)/2,y:(c.y+a.y)/2}];
    for(const p of probes){
      sampled++;
      if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||
        !eaves.some(poly=>pointInside(p,poly)||near(p,poly))||
        // A small eave can project into a courtyard; it cannot cover the
        // courtyard's central open-to-sky region.
        courtyards.some(poly=>pointInside(p,poly)&&!near(p,poly,overhang*1.5+.05)))unsupported++;
    }
  }
  if(!sampled)issues.push('NO_ROOF_TOP_SURFACE');
  if(unsupported)issues.push(`ROOF_EXTENDS_OUTSIDE_ACTUAL_EAVE:${unsupported}/${sampled}`);
  return{ok:issues.length===0,sampled,unsupported,issues};
}

/** Bounded non-indexed top triangles for coverage and contact checks. */
function meshTopTriangles(roof:THREE.BufferGeometry){
  const attr=roof.getAttribute('position');
  if(!attr||attr.count>600_000||attr.count%3)return null;
  type Triangle={a:[number,number,number];b:[number,number,number];c:[number,number,number];bbox:[number,number,number,number]};
  const out:Triangle[]=[],buckets=new Map<string,number[]>(),cell=2.5;
  const bin=(v:number)=>Math.floor(v/cell),key=(x:number,z:number)=>`${x}:${z}`;
  let refs=0;
  for(let i=0;i<attr.count;i+=3){
    const a:[number,number,number]=[attr.getX(i),attr.getY(i),attr.getZ(i)],
      b:[number,number,number]=[attr.getX(i+1),attr.getY(i+1),attr.getZ(i+1)],
      c:[number,number,number]=[attr.getX(i+2),attr.getY(i+2),attr.getZ(i+2)];
    if([...a,...b,...c].some(v=>!Number.isFinite(v)))return null;
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const normY=uz*vx-ux*vz,mag=Math.hypot(uy*vz-uz*vy,normY,ux*vy-uy*vx);
    if(mag<1e-10||normY/mag<.1)continue;
    const bbox:[number,number,number,number]=[Math.min(a[0],b[0],c[0]),Math.max(a[0],b[0],c[0]),
      Math.min(a[2],b[2],c[2]),Math.max(a[2],b[2],c[2])];
    const size=(bin(bbox[1])-bin(bbox[0])+1)*(bin(bbox[3])-bin(bbox[2])+1);
    if(size>8000)return null;
    const id=out.length;out.push({a,b,c,bbox});
    for(let x=bin(bbox[0]);x<=bin(bbox[1]);x++)for(let z=bin(bbox[2]);z<=bin(bbox[3]);z++){
      const k=key(x,z),ids=buckets.get(k)??[];ids.push(id);buckets.set(k,ids);
      if(++refs>2_000_000)return null;
    }
  }
  const heightAt=(x:number,z:number,minY:number)=>{
    const ids=buckets.get(key(bin(x),bin(z)))??[];
    for(const id of ids){
      const f=out[id];if(x<f.bbox[0]-.001||x>f.bbox[1]+.001||z<f.bbox[2]-.001||z>f.bbox[3]+.001)continue;
      const d=(f.b[2]-f.c[2])*(f.a[0]-f.c[0])+(f.c[0]-f.b[0])*(f.a[2]-f.c[2]);
      if(Math.abs(d)<1e-9)continue;
      const u=((f.b[2]-f.c[2])*(x-f.c[0])+(f.c[0]-f.b[0])*(z-f.c[2]))/d;
      const v=((f.c[2]-f.a[2])*(x-f.c[0])+(f.a[0]-f.c[0])*(z-f.c[2]))/d;
      if(u<-.002||v<-.002||1-u-v<-.002)continue;
      const y=u*f.a[1]+v*f.b[1]+(1-u-v)*f.c[1];
      if(y>=minY-.1)return y;
    }
    return null;
  };
  return{heightAt,triangles:out.length};
}
/** Detect missing roof over a deterministic grid of enclosed exposed building cells. */
export function roofCoverageV36(plan:FloorPlan,roof:THREE.BufferGeometry):{sampled:number;uncovered:number;triangles:number}{
  const topology=compileBuildingTopologyV30A(plan);
  const top=meshTopTriangles(roof);
  if(!top)return{sampled:0,uncovered:1,triangles:0};
  let sampled=0,uncovered=0;
  for(const level of topology.levels){
    const uppers=topology.levels.filter(l=>l.elevation>level.elevation+.01)
      .flatMap(l=>l.boundaries.filter(b=>b.kind==='outer').map(b=>b.points));
    for(const outer of level.boundaries.filter(b=>b.kind==='outer')){
      const xs=outer.points.map(p=>p.x),ys=outer.points.map(p=>p.y),
        x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
      const holes=level.boundaries.filter(h=>h.kind==='hole').map(h=>h.points);
      const cols=Math.max(1,Math.min(55,Math.ceil((x1-x0)/.9))),
        rows=Math.max(1,Math.min(55,Math.ceil((y1-y0)/.9)));
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const p={x:x0+(i+.5)*(x1-x0)/cols,y:y0+(j+.5)*(y1-y0)/rows};
        if(!pointInside(p,outer.points)||holes.some(h=>pointInside(p,h))||uppers.some(u=>pointInside(p,u)))continue;
        sampled++;
        if(top.heightAt(p.x,p.y,level.elevation+level.height)===null)uncovered++;
      }
    }
  }
  return{sampled,uncovered,triangles:top.triangles};
}
export function buildEnvelopeV36(plan:FloorPlan):V36Assembly{
  const issues:V36Issue[]=[],err=(code:V36Code,message:string,levelId?:string)=>
    issues.push({code,severity:'error',message,...(levelId?{levelId}:{})});
  const filtered=roofInputPlanV36(plan);
  const report:V36Report={accepted:false,candidateAccepted:false,issues,
    sourceWalls:filtered.sourceWalls,roofableWalls:filtered.roofableWalls,ignoredWallIds:filtered.ignoredWallIds,
    occupiedSampleCount:0,uncoveredSampleCount:0,fittedWallSegments:0,unsupportedWallSegments:0,roofTriangles:0};
  if(filtered.ignoredWallIds.length)issues.push({code:'UNFINISHED_WALLS_IGNORED',severity:'warning',
    message:`${filtered.ignoredWallIds.length} incomplete sketch walls excluded from roof geometry; remain editable.`});
  const topology=compileBuildingTopologyV30A(filtered.plan);
  if(!topology.levels.some(l=>l.boundaries.some(b=>b.kind==='outer'))){err('NO_ENCLOSED_MASS','Draw a closed exterior room boundary first.');return{roof:null,wallInfill:null,report};}
  if(!topology.safeToCompileRoof){err('INVALID_TOPOLOGY',topology.issues.filter(i=>i.severity==='error').map(i=>i.description).join('; '));return{roof:null,wallInfill:null,report};}
  // V31 does not interpret the old fixed wing IDs, manual outline, or target
  // ridge rise. Never imply those parameters are honored by this compiler.
  if(plan.roof?.footprint?.length||plan.roof?.targetRidgeRise!==undefined||
     Object.values(plan.roof?.sculptSections??{}).some(s=>Object.keys(s).length>0)){
    err('ROOF_CONTROL_UNSUPPORTED','Custom roof footprint, target rise, or legacy wing sculpt settings cannot yet be committed to this universal preview.');
    return{roof:null,wallInfill:null,report};
  }
  const candidate=buildRoofPreviewV31(filtered.plan);
  if(!candidate.geometry){err('ROOF_GEOMETRY_REJECTED',candidate.report.reasons.join('; ')||'Roof candidate rejected');return{roof:null,wallInfill:null,report};}
  const roof=candidate.geometry;
  const pos=roof.getAttribute('position'),nor=roof.getAttribute('normal');
  const positions:number[]=[],normals:number[]=[];
  for(let i=0;i<pos.count;i++){
    positions.push(pos.getX(i),pos.getY(i),pos.getZ(i));
    normals.push(nor.getX(i),nor.getY(i),nor.getZ(i));
  }
  const footprint=checkActualRoofEavesV36(topology,positions,normals,
    plan.roof?.overhang??.5);
  if(!footprint.ok)err('ROOF_OUTSIDE_FOOTPRINT',footprint.issues.join('; '));
  const coverage=roofCoverageV36(filtered.plan,roof);
  report.occupiedSampleCount=coverage.sampled;report.uncoveredSampleCount=coverage.uncovered;report.roofTriangles=coverage.triangles;
  if(!coverage.sampled||coverage.uncovered)err('UNCOVERED_ROOF_AREA',`${coverage.uncovered} of ${coverage.sampled} exposed building-area samples have no roof face above.`);
  let walls:THREE.BufferGeometry|null=null;
  if(plan.roof?.style==='gable'||plan.roof?.style==='shed'){
    const result=buildRoofFacadeConnectionV35(filtered.plan,{positions,normals});
    report.fittedWallSegments=result.report.fittedSegments;
    report.unsupportedWallSegments=result.report.uncoveredSegments+result.report.obstructedByUpperStory+result.report.tooTallSegments;
    if(!result.report.supported||report.unsupportedWallSegments)
      err('UNSUPPORTED_WALL_JUNCTIONS',`${report.unsupportedWallSegments} unresolved exterior wall intervals; ${result.report.issues.join('; ')}`);
    if(result.positions.length){walls=new THREE.BufferGeometry();walls.setAttribute('position',new THREE.Float32BufferAttribute(result.positions,3));walls.computeVertexNormals();}
  }
  if(issues.some(i=>i.severity==='error')){roof.dispose();walls?.dispose();return{roof:null,wallInfill:null,report};}
  report.accepted=true;report.candidateAccepted=true;
  return{roof,wallInfill:walls,report};
}
