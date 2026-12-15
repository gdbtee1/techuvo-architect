// TECHUVO_V35_ROOF_FACADE_CONNECTION
// Roof-end infill is fitted to the ACTUALLY RENDERED upward roof faces.
// Gable/mono-pitch support geometry is not estimated from a separate idealized plane.
// This is a non-destructive preview; unsupported spans are reported, never fabricated.
import type { FloorPlan, Point2D, Wall } from '../../types/architecture';
import { compileBuildingTopologyV30A } from './buildingTopologyV30A';

export type RoofFacadeReportV35 = {
  supported: boolean;
  wallEdges: number;
  examinedSegments: number;
  fittedSegments: number;
  uncoveredSegments: number;
  obstructedByUpperStory: number;
  tooTallSegments: number;
  invalidTriangles: number;
  issues: string[];
};
export type RoofFacadeResultV35 = { positions: number[]; report: RoofFacadeReportV35 };
export type RoofSurfaceDataV35 = { positions: ArrayLike<number>; normals?: ArrayLike<number> };
type P = Point2D;
type Face = {a:[number,number,number];b:[number,number,number];c:[number,number,number];minX:number;maxX:number;minZ:number;maxZ:number};
const CELL = 2.5;
const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.y-b.y);
const pointIn=(p:P,poly:readonly P[])=>{
  let hit=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
  }return hit;
};
const onSegment=(p:P,a:P,b:P)=>{
  const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
  if(d2<1e-10)return false;
  const t=((p.x-a.x)*dx+(p.y-a.y)*dy)/d2;
  return t>=-0.001&&t<=1.001&&Math.hypot(a.x+dx*t-p.x,a.y+dy*t-p.y)<.04;
};
function perWallTop(plan:FloorPlan,levelId:string,levelHeight:number,baseElevation:number,p:P):number{
  const level=plan.levels?.find(l=>l.id===levelId);
  const walls:Wall[]=levelId===(plan.activeLevelId??plan.levels?.[0]?.id)?plan.walls:(level?.walls??plan.walls);
  const heights=walls.filter(w=>onSegment(p,w.start,w.end)&&Number.isFinite(w.height)&&w.height>0)
    .map(w=>w.height);
  return baseElevation+(heights.length?Math.max(...heights):levelHeight);
}
function roofFaces(source:RoofSurfaceDataV35,report:RoofFacadeReportV35){
  const {positions,normals}=source;
  if(!positions||positions.length%9!==0||positions.length>3_000_000 ||
    (normals&&normals.length!==positions.length))return null;
  const faces:Face[]=[];const buckets=new Map<string,number[]>();let refs=0;
  const cell=(x:number)=>Math.floor(x/CELL),key=(a:number,b:number)=>`${a}:${b}`;
  for(let i=0;i<positions.length;i+=9){
    const a:[number,number,number]=[Number(positions[i]),Number(positions[i+1]),Number(positions[i+2])];
    const b:[number,number,number]=[Number(positions[i+3]),Number(positions[i+4]),Number(positions[i+5])];
    const c:[number,number,number]=[Number(positions[i+6]),Number(positions[i+7]),Number(positions[i+8])];
    if([...a,...b,...c].some(x=>!Number.isFinite(x))){report.invalidTriangles++;continue;}
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
    const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const mag=Math.hypot(nx,ny,nz);
    if(mag<1e-9){report.invalidTriangles++;continue;}
    // Never use the flat underside or vertical fascia as a gable/shed top edge.
    if(ny/mag<.10)continue;
    const f:Face={a,b,c,minX:Math.min(a[0],b[0],c[0]),maxX:Math.max(a[0],b[0],c[0]),
      minZ:Math.min(a[2],b[2],c[2]),maxZ:Math.max(a[2],b[2],c[2])};
    const ix0=cell(f.minX),ix1=cell(f.maxX),iz0=cell(f.minZ),iz1=cell(f.maxZ);
    if((ix1-ix0+1)*(iz1-iz0+1)>360){report.issues.push('Roof top face spans excessive buckets; no facade infill generated');return null;}
    const id=faces.length;faces.push(f);
    for(let ix=ix0;ix<=ix1;ix++)for(let iz=iz0;iz<=iz1;iz++){
      const k=key(ix,iz),bucket=buckets.get(k)??[];bucket.push(id);buckets.set(k,bucket);
      if(++refs>1_500_000){report.issues.push('Roof spatial index exceeds safe complexity budget');return null;}
    }
  }
  if(!faces.length){report.issues.push('No upward roof faces found');return null;}
  function height(x:number,z:number,yBase:number,maxRise:number){
    const ids=buckets.get(key(cell(x),cell(z)))??[],upper=yBase+maxRise;
    let best=Infinity;
    for(const idx of ids){
      const f=faces[idx];
      if(x<f.minX-.025||x>f.maxX+.025||z<f.minZ-.025||z>f.maxZ+.025)continue;
      const den=(f.b[2]-f.c[2])*(f.a[0]-f.c[0])+(f.c[0]-f.b[0])*(f.a[2]-f.c[2]);
      if(Math.abs(den)<1e-9)continue;
      const u=((f.b[2]-f.c[2])*(x-f.c[0])+(f.c[0]-f.b[0])*(z-f.c[2]))/den;
      const v=((f.c[2]-f.a[2])*(x-f.c[0])+(f.a[0]-f.c[0])*(z-f.c[2]))/den;
      if(u<-.002||v<-.002||1-u-v<-.002)continue;
      const y=u*f.a[1]+v*f.b[1]+(1-u-v)*f.c[1];
      if(y>=yBase-.025&&y<=upper&&y<best)best=y;
    }
    return Number.isFinite(best)?best:null;
  }
  return height;
}
export function buildRoofFacadeConnectionV35(plan:FloorPlan,roof:RoofSurfaceDataV35,
  options:{segmentMeters?:number;maxRiseMeters?:number}={}):RoofFacadeResultV35{
  const report:RoofFacadeReportV35={supported:false,wallEdges:0,examinedSegments:0,fittedSegments:0,
    uncoveredSegments:0,obstructedByUpperStory:0,tooTallSegments:0,invalidTriangles:0,issues:[]};
  const positions:number[]=[];
  if(plan.roof?.style!=='gable'&&plan.roof?.style!=='shed'){
    report.issues.push('Gable/Shed facade only; other styles retain the existing enclosure system');
    return {positions,report};
  }
  const topo=compileBuildingTopologyV30A(plan);
  if(!topo.safeToCompileRoof){report.issues.push('Invalid live building topology; facade connection blocked');return{positions,report};}
  const probe=roofFaces(roof,report);
  if(!probe)return{positions,report};
  const stepLength=Math.max(.12,Math.min(.6,options.segmentMeters??.3));
  const maxRise=Math.max(.1,Math.min(8,options.maxRiseMeters??(plan.roof.style==='shed'?4:6)));
  const emit=(a:[number,number,number],b:[number,number,number],c:[number,number,number])=>{
    positions.push(...a,...b,...c);
  };
  for(const level of topo.levels){
    const uppers=topo.levels.filter(l=>l.elevation>level.elevation+.01)
      .flatMap(l=>l.boundaries.filter(b=>b.kind==='outer').map(b=>b.points));
    for(const ring of level.boundaries.filter(b=>b.kind==='outer')){
      const poly=ring.points;
      for(let j=0;j<poly.length;j++){
        const a=poly[j],b=poly[(j+1)%poly.length],length=dist(a,b);
        if(length<.03)continue;
        report.wallEdges++;
        const n=Math.ceil(length/stepLength);
        if(n>1200){report.issues.push('Facade edge too long for safe sampling');continue;}
        const samples:{p:P;top:number|null;wall:number;blocked:boolean}[]=[];
        // The interior side of each boundary is determined geometrically, not by roof style.
        const dx=(b.x-a.x)/length,dy=(b.y-a.y)/length;
        const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
        const left={x:mid.x-dy*.08,y:mid.y+dx*.08};
        const inward=pointIn(left,poly)?1:-1;
        for(let i=0;i<=n;i++){
          const t=i/n,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
          const wall=perWallTop(plan,level.id,level.height,level.elevation,p);
          const offset={x:p.x-inward*dy*.025,y:p.y+inward*dx*.025};
          const blocked=uppers.some(u=>pointIn(offset,u));
          const top=blocked?null:(probe(p.x,p.y,wall,maxRise)??probe(offset.x,offset.y,wall,maxRise));
          samples.push({p,wall,top,blocked});
        }
        for(let i=0;i<n;i++){
          report.examinedSegments++;
          const p=samples[i],q=samples[i+1];
          if(p.blocked||q.blocked){report.obstructedByUpperStory++;continue;}
          if(p.top===null||q.top===null){report.uncoveredSegments++;continue;}
          const hp=p.top-p.wall,hq=q.top-q.wall;
          if(hp>maxRise||hq>maxRise){report.tooTallSegments++;continue;}
          if(Math.max(hp,hq)<.015)continue;
          const A:[number,number,number]=[p.p.x,p.wall-.015,p.p.y],B:[number,number,number]=[q.p.x,q.wall-.015,q.p.y];
          const C:[number,number,number]=[p.p.x,Math.max(p.wall,p.top)+.006,p.p.y];
          const D:[number,number,number]=[q.p.x,Math.max(q.wall,q.top)+.006,q.p.y];
          emit(A,B,C);emit(C,B,D);report.fittedSegments++;
        }
      }
    }
  }
  if(report.uncoveredSegments)report.issues.push(`${report.uncoveredSegments} exterior-wall intervals lack an actual roof face overhead. Fix roof zones; do not invent infill.`);
  if(report.tooTallSegments)report.issues.push(`${report.tooTallSegments} intervals exceed supported roof-to-wall rise.`);
  if(report.obstructedByUpperStory)report.issues.push(`${report.obstructedByUpperStory} intervals deferred to upper-story flashing/junction system.`);
  // 'supported' means this infill was generated without fabrication; it never certifies the roof itself.
  report.supported=report.fittedSegments>0&&report.uncoveredSegments===0&&report.tooTallSegments===0&&report.invalidTriangles===0;
  return {positions,report};
}
