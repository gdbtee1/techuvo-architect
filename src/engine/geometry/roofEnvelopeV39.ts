// TECHUVO V39 — constructed roof junction candidate, opt-in and fail closed.
// All geometry is derived from the same wall-derived topology and V30F joined
// roof faces. No template IDs, no legacy roof substitution, no store mutation.
// A V39 accepted candidate is a geometry gate, NOT construction approval.
import * as THREE from 'three';
import type {FloorPlan,Point2D,WallMaterialId} from '../../types/architecture';
import {roofInputPlanV36,roofCoverageV36,checkActualRoofEavesV36} from './roofEnvelopeV36';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {buildOverhungRoofEnclosureV30F} from './roofEaveAssemblyV30F';
import {reviewShedRiseV33} from './roofStyleConformerV33';
import {conditionRoofInputV39} from './roofCoordinateConditionerV39';
import {roofAreasFromTopologyV40} from './roofAreaIdentityV40';
import {buildInternalWingRoofV41,type WingSettingV41} from './roofInternalWingsV41';
import {matchLowerRoofSurfaceV8011} from './roofUpperSurfaceSupportV8011';

export type EnvelopeIssueV39={code:string;severity:'error'|'warning';message:string;levelId?:string};
export type RoofJunctionV39={levelId:string;kind:'ridge'|'valley'|'slope-transition'|'upper-wall'|'exterior-infill'|'stacked-floor';
  a:[number,number,number];b:[number,number,number];lengthMeters:number};
export type EnvelopeReportV39={accepted:boolean;productionApproved:false;issues:EnvelopeIssueV39[];
  sourceWalls:number;roofableWalls:number;ignoredWallIds:string[];
  masses:number;topTriangles:number;ridgeSegments:number;valleySegments:number;joinedMetalSeams:number;planeSplitPoints:number;stackedUpperIntervals:number;
  roofToUpperWallSegments:number;supportWallSegments:number;stackedSegments:number;cantileverSegments:number;maxCantileverProjection:number;
  unsupportedSupportSegments:number;unresolvedUpperWallSegments:number;
  occupiedSamples:number;uncoveredSamples:number;unclassifiedTopSeams:number;
  rejectedReasonCodes:string[];wingPitchesV41?:{id:string;levelId:string;requestedPitch:number;constructedPitch:number}[];unresolvedJunctions:{kind:string;levelId:string;x:number;z:number;reason:string}[]};
export type EnvelopeAssemblyV39={roof:THREE.BufferGeometry|null;wallInfill:THREE.BufferGeometry|null;junctionMetal:THREE.BufferGeometry|null;
  upperFlashing:THREE.BufferGeometry|null;
  materialWallInfill:{finish:WallMaterialId;geometry:THREE.BufferGeometry}[];
  junctions:RoofJunctionV39[];report:EnvelopeReportV39};

type P=Point2D;
type Tri={a:[number,number,number];b:[number,number,number];c:[number,number,number];
  minX:number;maxX:number;minZ:number;maxZ:number;nx:number;ny:number;nz:number;
  slopeX:number;slopeZ:number};
type Surface={triangles:Tri[];height:(x:number,z:number)=>number|null};
type RoofLayer={levelId:string;elevation:number;wallTop:number;outer:P[];
  positions:number[];normals:number[];uvs:number[];surface:Surface};
const key3=(x:number,y:number,z:number)=>`${Math.round(x*10000)},${Math.round(y*10000)},${Math.round(z*10000)}`;
const distance=(a:P,b:P)=>Math.hypot(a.x-b.x,a.y-b.y);
const inRing=(p:P,ring:readonly P[])=>{
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
};
const onEdge=(p:P,ring:readonly P[],tol=.035)=>ring.some((a,i)=>{
  const b=ring[(i+1)%ring.length],dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;
  if(den<1e-12)return false;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/den));
  return Math.hypot(a.x+dx*t-p.x,a.y+dy*t-p.y)<tol;
});
const inOrOn=(p:P,ring:readonly P[])=>inRing(p,ring)||onEdge(p,ring,.012);
function buffer(positions:number[],normals?:number[],uvs?:number[]):THREE.BufferGeometry|null{
  if(!positions.length)return null;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  if(normals&&normals.length===positions.length)g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  else g.computeVertexNormals();
  if(uvs&&uvs.length===positions.length/3*2)g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  else { // physical wall/soffit panels need UVs for existing scanned materials
    const v:number[]=[];
    for(let i=0;i<positions.length;i+=9){
      const x=positions[i],z=positions[i+2],xx=positions[i+3],zz=positions[i+5];
      const preferX=Math.abs(xx-x)>Math.abs(zz-z);
      for(let k=i;k<i+9;k+=3)v.push(preferX?positions[k]:positions[k+2],positions[k+1]);
    }
    g.setAttribute('uv',new THREE.Float32BufferAttribute(v,2));
  }
  return g;
}
/** A bounded face index of EXACT emitted top triangles, not an imagined plane.
 * Every support/flashing vertex is derived by barycentric interpolation. */
function createSurface(positions:readonly number[]):Surface|null{
  if(!positions.length||positions.length%9!==0||positions.length>3_000_000)return null;
  const triangles:Tri[]=[],grid=new Map<string,number[]>(),step=3;
  const cell=(v:number)=>Math.floor(v/step),gridKey=(x:number,z:number)=>`${x}:${z}`;
  let refs=0;
  for(let i=0;i<positions.length;i+=9){
    const a=positions.slice(i,i+3) as [number,number,number],
      b=positions.slice(i+3,i+6) as [number,number,number],
      c=positions.slice(i+6,i+9) as [number,number,number];
    if([...a,...b,...c].some(v=>!Number.isFinite(v)))return null;
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
    const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,L=Math.hypot(nx,ny,nz);
    if(L<1e-9||ny/L<.10)continue;
    const item:Tri={a,b,c,nx:nx/L,ny:ny/L,nz:nz/L,
      slopeX:-nx/ny,slopeZ:-nz/ny,
      minX:Math.min(a[0],b[0],c[0]),maxX:Math.max(a[0],b[0],c[0]),
      minZ:Math.min(a[2],b[2],c[2]),maxZ:Math.max(a[2],b[2],c[2])};
    const ix0=cell(item.minX),ix1=cell(item.maxX),iz0=cell(item.minZ),iz1=cell(item.maxZ);
    if((ix1-ix0+1)*(iz1-iz0+1)>2500)return null;
    const id=triangles.length;triangles.push(item);
    for(let x=ix0;x<=ix1;x++)for(let z=iz0;z<=iz1;z++){
      const k=gridKey(x,z),old=grid.get(k)??[];old.push(id);grid.set(k,old);
      if(++refs>2_000_000)return null;
    }
  }
  const height=(x:number,z:number):number|null=>{
    let best=Infinity;
    for(const id of grid.get(gridKey(cell(x),cell(z)))??[]){
      const f=triangles[id];
      if(x<f.minX-.002||x>f.maxX+.002||z<f.minZ-.002||z>f.maxZ+.002)continue;
      const den=(f.b[2]-f.c[2])*(f.a[0]-f.c[0])+(f.c[0]-f.b[0])*(f.a[2]-f.c[2]);
      if(Math.abs(den)<1e-10)continue;
      const u=((f.b[2]-f.c[2])*(x-f.c[0])+(f.c[0]-f.b[0])*(z-f.c[2]))/den;
      const v=((f.c[2]-f.a[2])*(x-f.c[0])+(f.a[0]-f.c[0])*(z-f.c[2]))/den;
      if(u<-.003||v<-.003||1-u-v<-.003)continue;
      const y=u*f.a[1]+v*f.b[1]+(1-u-v)*f.c[1];
      if(y<best)best=y;
    }
    return Number.isFinite(best)?best:null;
  };
  return{triangles,height};
}
/** Split facade/upper-wall runs at actual *roof plane* intersections, not only
 * arbitrary 35 cm sampling. A diagonal seam crossing a facade must terminate
 * one support quad and start the next at the EXACT same 3-D roof elevation.
 * This is essential for nonrectangular properties and future customer edits.
 * All parameters are dimensionless along [a,b] in the horizontal wall plane. */
function planeBreaksV39(surface:Surface,a:P,b:P):number[]{
  const run={x:b.x-a.x,y:b.y-a.y},L2=run.x*run.x+run.y*run.y;
  if(L2<1e-10)return [];
  const minX=Math.min(a.x,b.x)-.0001,maxX=Math.max(a.x,b.x)+.0001;
  const minY=Math.min(a.y,b.y)-.0001,maxY=Math.max(a.y,b.y)+.0001;
  const cross=(u:P,v:P)=>u.x*v.y-u.y*v.x;
  const out:number[]=[];
  for(const f of surface.triangles){
    if(f.maxX<minX||f.minX>maxX||f.maxZ<minY||f.minZ>maxY)continue;
    const verts=[f.a,f.b,f.c];
    for(let i=0;i<3;i++){
      const c={x:verts[i][0],y:verts[i][2]},d={x:verts[(i+1)%3][0],y:verts[(i+1)%3][2]},
        seg={x:d.x-c.x,y:d.y-c.y},delta={x:c.x-a.x,y:c.y-a.y},den=cross(run,seg);
      if(Math.abs(den)<1e-9){
        // Collinear runs can pass exactly through a roof ridge or eave.
        if(Math.abs(cross(run,delta))<1e-7*Math.sqrt(L2))for(const point of [c,d]){
          const t=((point.x-a.x)*run.x+(point.y-a.y)*run.y)/L2;
          if(t>1e-7&&t<1-1e-7)out.push(t);
        }
        continue;
      }
      const t=cross(delta,seg)/den,u=cross(delta,run)/den;
      if(t>1e-7&&t<1-1e-7&&u>=-1e-7&&u<=1+1e-7)out.push(t);
    }
  }
  out.sort((x,y)=>x-y);
  return out.filter((t,i)=>i===0||t-out[i-1]>1e-6);
}
/** A wall lying on an actual lower-floor perimeter carries the upper wall even
 * where the lower roof is correctly subtracted beneath the upper footprint.
 * A roof-to-wall flashing obligation exists only when lower roof is exposed
 * immediately OUTSIDE that perimeter. This is not a blanket "missing roof = ok". */
function hasDirectStackedWallV39(low:RoofLayer,a:P,b:P,tolerance=.035):boolean{
  // A supporting wall can be split into several collinear segments by door/window
  // topology or an edited plan. Do not require a single coincident lower segment.
  for(const t of [0,.125,.25,.5,.75,.875,1]){
    const p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
    if(!onEdge(p,low.outer,tolerance))return false;
  }
  return true;
}
function emitQuad(out:number[],a:[number,number,number],b:[number,number,number],
  topA:[number,number,number],topB:[number,number,number]){
  // Winding intentionally two-sided when displayed; all coordinates deterministic.
  out.push(...a,...b,...topA,...topA,...b,...topB);
}
function measureTopJunctions(layer:RoofLayer,report:EnvelopeReportV39,joints:RoofJunctionV39[],metal:number[]){
  type Side={tri:Tri;other:[number,number,number]};
  const edges=new Map<string,{a:[number,number,number];b:[number,number,number];sides:Side[]}>();
  const points=(f:Tri)=>[f.a,f.b,f.c];
  for(const f of layer.surface.triangles){
    const verts=points(f);
    for(let i=0;i<3;i++){
      const a=verts[i],b=verts[(i+1)%3],ka=key3(...a),kb=key3(...b),k=[ka,kb].sort().join('|');
      const e=edges.get(k)??{a,b,sides:[]};e.sides.push({tri:f,other:verts[(i+2)%3]});edges.set(k,e);
    }
  }
  for(const e of edges.values()){
    if(e.sides.length>2){report.unclassifiedTopSeams++;continue;}
    if(e.sides.length!==2)continue; // roof top meets an exterior/shell cut edge
    const [left,right]=e.sides;
    const d=Math.hypot(e.b[0]-e.a[0],e.b[2]-e.a[2]);
    if(d<.03)continue;
    const dot=left.tri.nx*right.tri.nx+left.tri.ny*right.tri.ny+left.tri.nz*right.tri.nz;
    if(dot>.9999)continue; // same physical plane; triangulation edge, not a ridge
    // Compare each roof plane just INSIDE its own adjacent triangle.
    const m={x:(e.a[0]+e.b[0])/2,y:(e.a[2]+e.b[2])/2};
    const rise=(s:Side)=>{
      const a={x:e.a[0],y:e.a[2]},b={x:e.b[0],y:e.b[2]},
        ox=s.other[0]-m.x,oz=s.other[2]-m.y,L=distance(a,b),
        side=((b.x-a.x)*oz-(b.y-a.y)*ox)/Math.max(L,1e-6);
      const sign=Math.sign(side)||1,nx=-(b.y-a.y)/Math.max(L,1e-6)*sign,
        nz=(b.x-a.x)/Math.max(L,1e-6)*sign;
      return s.tri.slopeX*nx+s.tri.slopeZ*nz;
    };
    const l=rise(left),r=rise(right);
    const kind:RoofJunctionV39['kind']=l>.002&&r>.002?'valley':l<-.002&&r<-.002?'ridge':'slope-transition';
    if(kind==='valley')report.valleySegments++;if(kind==='ridge')report.ridgeSegments++;
    joints.push({levelId:layer.levelId,kind,a:e.a,b:e.b,lengthMeters:d});
    // Roof-to-roof ridge caps and V-shaped valley flashing are placed ON the
    // exact meeting facets. Avoid two independently fitted material surfaces,
    // which otherwise create floating strips and daylight between pitches.
    if(kind==='valley'||kind==='ridge'){
      const width=kind==='valley'?.075:.095,raise=.015;
      const dx=(e.b[0]-e.a[0])/d,dz=(e.b[2]-e.a[2])/d;
      for(const side of [left,right]){
        const mX=(e.a[0]+e.b[0])/2,mZ=(e.a[2]+e.b[2])/2;
        const toward=(side.other[0]-mX)*(-dz)+(side.other[2]-mZ)*dx>=0?1:-1;
        const offset=[-dz*toward*width,dx*toward*width];
        const from=(v:[number,number,number]):[number,number,number]=>{
          const x=v[0]+offset[0],z=v[2]+offset[1];
          return [x,v[1]+side.tri.slopeX*offset[0]+side.tri.slopeZ*offset[1]+raise,z];
        };
        const a:[number,number,number]=[e.a[0],e.a[1]+raise,e.a[2]],
          b:[number,number,number]=[e.b[0],e.b[1]+raise,e.b[2]],
          c=from(e.a),f=from(e.b);
        metal.push(...a,...b,...c,...b,...f,...c);
      }
      report.joinedMetalSeams++;
    }
  }
}

/** Construct every *required* supported junction for a roof layer.
 * Other-level roof faces never satisfy its facade/upper-story obligations. */
function constructWalls(layers:RoofLayer[],topology:ReturnType<typeof compileBuildingTopologyV30A>,
  report:EnvelopeReportV39,joints:RoofJunctionV39[],plan:FloorPlan){
  const walls:number[]=[],flash:number[]=[],STEP=.35;
  const finishes=new Map<WallMaterialId,number[]>();
  const materialPositions=(finish:WallMaterialId)=>{
    let out=finishes.get(finish);if(!out){out=[];finishes.set(finish,out);}return out;
  };
  const segmentFinish=(levelId:string,a:P,b:P):WallMaterialId=>{
    const active=plan.activeLevelId??plan.levels?.[0]?.id;
    const source=levelId===active?plan.walls:(plan.levels?.find(l=>l.id===levelId)?.walls??plan.walls);
    const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2},ex=b.x-a.x,ey=b.y-a.y,L=Math.hypot(ex,ey);
    let best=Infinity,finish:WallMaterialId='plaster-white';
    for(const w of source){
      const sx=w.end.x-w.start.x,sy=w.end.y-w.start.y,len=Math.hypot(sx,sy);
      if(len<1e-6||L<1e-6||Math.abs((ex*sx+ey*sy)/(L*len))<.96)continue;
      const t=Math.max(0,Math.min(1,((mid.x-w.start.x)*sx+(mid.y-w.start.y)*sy)/(len*len)));
      const d=Math.hypot(w.start.x+sx*t-mid.x,w.start.y+sy*t-mid.y);
      if(d<best){best=d;finish=w.materialId??'plaster-white';}
    }
    return best<.15?finish:'plaster-white';
  };
  const diagnostic=(kind:string,levelId:string,p:P,reason:string)=>{
    if(report.unresolvedJunctions.length<80)report.unresolvedJunctions.push({kind,levelId,x:+p.x.toFixed(3),z:+p.y.toFixed(3),reason});
  };
  for(const layer of layers){
    const parent=topology.levels.find(l=>l.id===layer.levelId);
    if(!parent)continue;
    const upper=topology.levels.filter(l=>l.elevation>parent.elevation+.01);
    for(let edge=0;edge<layer.outer.length;edge++){
      const a=layer.outer[edge],b=layer.outer[(edge+1)%layer.outer.length],length=distance(a,b);
      if(length<.025)continue;
      const material=materialPositions(segmentFinish(layer.levelId,a,b));
      // Split at TRUE upper-wall crossings before sampling. A fixed 35cm
      // tessellation can otherwise mix stacked-floor and roof-supported spans
      // in the same interval and fabricate a missing-support error.
      const breaks:number[]=[0,1];
      const addBreak=(t:number)=>{if(Number.isFinite(t)&&t>1e-6&&t<1-1e-6)breaks.push(t);};
      const cross=(u:P,v:P)=>u.x*v.y-u.y*v.x;
      const along={x:b.x-a.x,y:b.y-a.y};
      for(const high of upper)for(const poly of high.boundaries.filter(r=>r.kind==='outer')){
        for(let k=0;k<poly.points.length;k++){
          const c=poly.points[k],d=poly.points[(k+1)%poly.points.length],
            other={x:d.x-c.x,y:d.y-c.y},delta={x:c.x-a.x,y:c.y-a.y},den=cross(along,other);
          if(Math.abs(den)>1e-9){
            const t=cross(delta,other)/den,u=cross(delta,along)/den;
            if(t>=-1e-7&&t<=1+1e-7&&u>=-1e-7&&u<=1+1e-7)addBreak(t);
          }else if(Math.abs(cross(delta,along))<1e-6*length){
            const q=along.x*along.x+along.y*along.y;
            addBreak((delta.x*along.x+delta.y*along.y)/q);
            addBreak(((d.x-a.x)*along.x+(d.y-a.y)*along.y)/q);
          }
        }
      }
      const roofJoints=planeBreaksV39(layer.surface,a,b);
      report.planeSplitPoints+=roofJoints.length;
      breaks.push(...roofJoints);
      breaks.sort((x,y)=>x-y);
      const unique=breaks.filter((t,i)=>i===0||t-breaks[i-1]>1e-7);
      const count=unique.reduce((v,x,i)=>v+(i===0?0:Math.ceil(length*(x-unique[i-1])/STEP)),0);
      if(count>2500){report.unsupportedSupportSegments+=count;continue;}
      const dx=along.x/length,dy=along.y/length,m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      const left={x:m.x-dy*.07,y:m.y+dx*.07};
      const inward=inRing(left,layer.outer)?1:-1;
      const sample=(t:number)=>{
        const p={x:a.x+along.x*t,y:a.y+along.y*t};
        const inside={x:p.x-inward*dy*.025,y:p.y+inward*dx*.025};
        const stacked=upper.some(l=>l.boundaries.some(r=>r.kind==='outer'&&inOrOn(inside,r.points)));
        const h=layer.surface.height(p.x,p.y)??layer.surface.height(inside.x,inside.y);
        return{p,h,stacked};
      };
      for(let j=0;j<unique.length-1;j++){
        const lo=unique[j],hi=unique[j+1],n=Math.ceil(length*(hi-lo)/STEP);
        for(let i=0;i<n;i++){
        const start=lo+(hi-lo)*i/n,stop=lo+(hi-lo)*(i+1)/n,
          c=sample((start+stop)/2),u=sample(start),v=sample(stop);
        if(c.stacked){
          report.stackedSegments++;
          joints.push({levelId:layer.levelId,kind:'stacked-floor',
            a:[u.p.x,layer.wallTop,u.p.y],b:[v.p.x,layer.wallTop,v.p.y],lengthMeters:distance(u.p,v.p)});
          continue;
        }
        // At a physical footprint crossing, probe just inside the supported
        // interval, but retain exact boundary vertices for the emitted wall.
        const nearest=(t:number,fallback:number|null)=>fallback??sample(t).h;
        const hStart=nearest(start+(stop-start)*1e-4,u.h);
        const hStop=nearest(stop-(stop-start)*1e-4,v.h);
        if(hStart===null||hStop===null||c.h===null){
          report.unsupportedSupportSegments++;
          diagnostic('support',layer.levelId,c.p,'no-same-level-roof');continue;
        }
        u.h=hStart;v.h=hStop;
        const h0=u.h,h1=v.h;
        if(h0<layer.wallTop-.035||h1<layer.wallTop-.035||
          h0-layer.wallTop>6.0||h1-layer.wallTop>6.0){
          report.unsupportedSupportSegments++;diagnostic('support',layer.levelId,c.p,`invalid-roof-height ${h0.toFixed(3)}-${h1.toFixed(3)} vs wall ${layer.wallTop.toFixed(3)}`);continue;}
        if(Math.max(h0,h1)-layer.wallTop<.012)continue;
        const A:[number,number,number]=[u.p.x,layer.wallTop-.012,u.p.y],
          B:[number,number,number]=[v.p.x,layer.wallTop-.012,v.p.y],
          C:[number,number,number]=[u.p.x,h0+.008,u.p.y],
          D:[number,number,number]=[v.p.x,h1+.008,v.p.y];
        emitQuad(walls,A,B,C,D);
        emitQuad(material,A,B,C,D);
        report.supportWallSegments++;
        joints.push({levelId:layer.levelId,kind:'exterior-infill',a:C,b:D,lengthMeters:distance(u.p,v.p)});
        }
      }
    }
  }
  // Construct exact roof-to-upper-story vertical connections along the upper
  // level's boundary where exposed lower roof lands at the upper wall. Query
  // ONLY the lower roof layer just outside the higher footprint; a high-level
  // roof cannot accidentally fill a missing low-level seam.
  for(const high of topology.levels){
    const below=layers.filter(l=>l.elevation<high.elevation-.01);
    if(!below.length)continue;
    for(const ring of high.boundaries.filter(b=>b.kind==='outer')){
      for(let k=0;k<ring.points.length;k++){
        const a=ring.points[k],b=ring.points[(k+1)%ring.points.length],len=distance(a,b);
        if(len<.025)continue;
        const n=Math.ceil(len/STEP),dx=(b.x-a.x)/len,dy=(b.y-a.y)/len,
          m={x:(a.x+b.x)/2,y:(a.y+b.y)/2},left={x:m.x-dy*.05,y:m.y+dx*.05},
          insideSign=inRing(left,ring.points)?1:-1;
        const sample=(t:number)=>{
          const p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
          const exterior={x:p.x+insideSign*dy*.025,y:p.y-insideSign*dx*.025};
          // The lower roof can extend past its supporting WALL footprint.
          // Match only physically emitted lower-roof triangles at the exposed
          // upper-wall side. A missing roof where walls imply support still
          // requires rejection; no roof heights or infill are synthesized.
          const match=matchLowerRoofSurfaceV8011(below,exterior,
            (q,outer)=>inRing(q,outer)||onEdge(q,outer,.035));
          return{p,needed:match.needed,height:match.height};
        };
        const cuts=[0,1,...below.flatMap(layer=>planeBreaksV39(layer.surface,a,b))];
        // Split at LOWER exterior-wall endpoints and intersections as well.
        // This distinguishes a true stacked interval from a short cantilever
        // at the edge of a bay instead of blending both into one sample.
        const run={x:b.x-a.x,y:b.y-a.y},L2=run.x*run.x+run.y*run.y;
        const cross=(u:P,v:P)=>u.x*v.y-u.y*v.x;
        for(const low of below)for(let j=0;j<low.outer.length;j++){
          const c=low.outer[j],d=low.outer[(j+1)%low.outer.length],seg={x:d.x-c.x,y:d.y-c.y},
            delta={x:c.x-a.x,y:c.y-a.y},den=cross(run,seg);
          if(Math.abs(den)>1e-9){const t=cross(delta,seg)/den,u=cross(delta,run)/den;
            if(t>1e-7&&t<1-1e-7&&u>=-1e-7&&u<=1+1e-7)cuts.push(t);
          }else if(Math.abs(cross(delta,run))<1e-6*len){
            for(const p of [c,d]){const t=((p.x-a.x)*run.x+(p.y-a.y)*run.y)/L2;
              if(t>1e-7&&t<1-1e-7)cuts.push(t);}
          }
        }
        report.planeSplitPoints+=cuts.length-2;
        cuts.sort((x,y)=>x-y);
        const unique=cuts.filter((t,i)=>i===0||t-cuts[i-1]>1e-6);
        if(unique.length+n>3500){report.unresolvedUpperWallSegments++;diagnostic('upper-wall',high.id,a,'intersection-budget');continue;}
        for(let chunk=0;chunk<unique.length-1;chunk++){
          const lo=unique[chunk],hi=unique[chunk+1],steps=Math.max(1,Math.ceil(n*(hi-lo)));
          for(let i=0;i<steps;i++){
          const start=lo+(hi-lo)*i/steps,stop=lo+(hi-lo)*(i+1)/steps;
          const u=sample(start),v=sample(stop),mid=sample((start+stop)/2);
          if(!mid.needed&&!u.needed&&!v.needed)continue;
          // Directly stacked perimeter segments have a supporting wall below.
          // The lower roof is intentionally clipped under their shared wall;
          // demanding flashing where no exposed lower roof exists is incorrect.
          const subA={x:a.x+(b.x-a.x)*start,y:a.y+(b.y-a.y)*start};
          const subB={x:a.x+(b.x-a.x)*stop,y:a.y+(b.y-a.y)*stop};
          if(below.some(l=>hasDirectStackedWallV39(l,subA,subB)) && mid.height===null){
            report.stackedUpperIntervals++;continue;
          }
          if(u.height===null||v.height===null||mid.height===null){
            // A short upper-floor overhang at an edited lower facade is not a
            // roof valley. Create the actual cantilever slab soffit and fascia
            // rather than inventing a lower roof face over the open exterior.
            // Cap the projection: a large unsupported upper floor still fails.
            const project=(p:P)=>{
              let best:{p:P;gap:number;top:number}|null=null;
              for(const low of below)for(let k=0;k<low.outer.length;k++){
                const c=low.outer[k],d=low.outer[(k+1)%low.outer.length],
                  q={x:d.x-c.x,y:d.y-c.y},sq=q.x*q.x+q.y*q.y;
                if(sq<1e-9)continue;
                const t=Math.max(0,Math.min(1,((p.x-c.x)*q.x+(p.y-c.y)*q.y)/sq));
                const foot={x:c.x+q.x*t,y:c.y+q.y*t};
                const gap=distance(p,foot);
                if(!best||gap<best.gap)best={p:foot,gap,top:low.wallTop};
              }return best;
            };
            const pu=project(u.p),pv=project(v.p),pm=project(mid.p);
            const safe=pu&&pv&&pm&&pu.gap<=.65&&pv.gap<=.65&&pm.gap<=.65&&
              pm.gap>.025&&Math.max(pu.gap,pv.gap)<=.65&&
              Math.abs(high.elevation-pm.top)<=.55;
            if(safe&&pu&&pv&&pm){
              const y=high.elevation-.22;
              // Horizontal under-slab and vertical rim share the exact upper
              // footprint segment. Plan/level ownership is never changed.
              for(const out of [walls,materialPositions('plaster-white')]){
                emitQuad(out,[pu.p.x,y,pu.p.y],[pv.p.x,y,pv.p.y],
                  [u.p.x,y,u.p.y],[v.p.x,y,v.p.y]);
                emitQuad(out,[u.p.x,y,u.p.y],[v.p.x,y,v.p.y],
                  [u.p.x,high.elevation+.008,u.p.y],[v.p.x,high.elevation+.008,v.p.y]);
              }
              report.cantileverSegments++;
              report.maxCantileverProjection=Math.max(report.maxCantileverProjection,pu.gap,pv.gap,pm.gap);
              joints.push({levelId:high.id,kind:'stacked-floor',
                a:[u.p.x,y,u.p.y],b:[v.p.x,y,v.p.y],lengthMeters:distance(u.p,v.p)});
              continue;
            }
            report.unresolvedUpperWallSegments++;diagnostic('upper-wall',high.id,mid.p,
              'missing lower roof/support: requires wall alignment, an explicitly designed cantilever or a different roof zone');continue;
          }
          const values=[u.height,v.height,mid.height],lowest=Math.min(...values),highest=Math.max(...values);
          // If the lower roof ends just below the upper floor elevation, a
          // short slab-rim/curb closes the measured gap instead of a floating
          // flashing strip. Larger gaps need an expressly designed supporting
          // wall and remain rejected. E.g. 3.60m roof and 3.90m upper slab.
          const belowSlab=highest<=high.elevation+.015&&high.elevation-lowest<=.55;
          if((lowest<high.elevation-.035&&!belowSlab)||
            highest>high.elevation+high.height-.055){
            report.unresolvedUpperWallSegments++;
            diagnostic('upper-wall',high.id,mid.p,`physical collision: lower roof at ${mid.height.toFixed(2)}m vs upper story ${high.elevation.toFixed(2)}–${(high.elevation+high.height).toFixed(2)}m; requires cutback or zoned roof, not cosmetic flashing`);
            continue;
          }
          const strip=.16;
          const A:[number,number,number]=[u.p.x,u.height-.012,u.p.y],
            B:[number,number,number]=[v.p.x,v.height-.012,v.p.y],
            C:[number,number,number]=[u.p.x,belowSlab?high.elevation+.012:Math.min(u.height+strip,high.elevation+high.height),u.p.y],
            D:[number,number,number]=[v.p.x,belowSlab?high.elevation+.012:Math.min(v.height+strip,high.elevation+high.height),v.p.y];
          emitQuad(flash,A,B,C,D);
          report.roofToUpperWallSegments++;
          joints.push({levelId:high.id,kind:'upper-wall',a:A,b:B,lengthMeters:distance(u.p,v.p)});
          }
        }
      }
    }
  }
  return{walls,flash,finishes};
}

/** Optional per-roof-area constraint inputs are used by the V40 planner.
 * Every geometry candidate still passes the original V39 whole-envelope gate. */
export type EnvelopeAreaInputsV40={pitches?:Record<string,number>;directions?:Record<string,'auto'|'x'|'y'>;wingModeV41?:boolean;autoFitWingsV41?:boolean;wingOverridesV41?:Record<string,WingSettingV41>};
export function buildEnvelopeExactV39(plan:FloorPlan,areaInputs:EnvelopeAreaInputsV40={}):EnvelopeAssemblyV39{
  const issues:EnvelopeIssueV39[]=[],report:EnvelopeReportV39={accepted:false,productionApproved:false,
    issues,sourceWalls:0,roofableWalls:0,ignoredWallIds:[],masses:0,topTriangles:0,ridgeSegments:0,
    valleySegments:0,joinedMetalSeams:0,roofToUpperWallSegments:0,supportWallSegments:0,stackedSegments:0,cantileverSegments:0,maxCantileverProjection:0,
    unsupportedSupportSegments:0,unresolvedUpperWallSegments:0,planeSplitPoints:0,stackedUpperIntervals:0,occupiedSamples:0,
    uncoveredSamples:0,unclassifiedTopSeams:0,rejectedReasonCodes:[],unresolvedJunctions:[]};
  const err=(code:string,message:string,levelId?:string)=>{
    issues.push({code,severity:'error',message,...(levelId?{levelId}:{})});
  };
  const empty=():EnvelopeAssemblyV39=>{
    report.rejectedReasonCodes=issues.filter(i=>i.severity==='error').map(i=>i.code);
    // Diagnostic pins show original customer/world coordinates, never solver-local.
    const transformPoint=(p:P):P=>({x:p.x*conditioned.cos-p.y*conditioned.sin,
      y:p.x*conditioned.sin+p.y*conditioned.cos});
    for(const j of report.unresolvedJunctions){const p=transformPoint({x:j.x,y:j.z});j.x=+p.x.toFixed(3);j.z=+p.y.toFixed(3);}
    return{roof:null,wallInfill:null,upperFlashing:null,junctionMetal:null,materialWallInfill:[],junctions:[],report};};
  const conditioned=conditionRoofInputV39(plan);
  const filtered=roofInputPlanV36(conditioned.plan);
  report.sourceWalls=filtered.sourceWalls;report.roofableWalls=filtered.roofableWalls;
  if(conditioned.conditionedPoints)issues.push({code:'ROOF_COORDINATES_CONDITIONED',severity:'warning',message:`${conditioned.conditionedPoints} roof-input vertices were snapped by at most ${(conditioned.maxMovementMeters*1000).toFixed(4)}mm without changing saved walls.`});
  report.ignoredWallIds=filtered.ignoredWallIds;
  if(filtered.ignoredWallIds.length)issues.push({code:'SKETCH_WALLS_IGNORED',severity:'warning',
    message:`${filtered.ignoredWallIds.length} open/unfinished sketch walls kept editable but not used as roof supports.`});
  const topo=compileBuildingTopologyV30A(filtered.plan);
  if(!topo.safeToCompileRoof){err('INVALID_TOPOLOGY',topo.issues.filter(i=>i.severity==='error').map(i=>i.description).join('; ')||'No enclosed roofable mass');return empty();}
  if(plan.roof?.footprint?.length||plan.roof?.targetRidgeRise!==undefined||
    Object.values(plan.roof?.sculptSections??{}).some(s=>Object.keys(s).length)){
    err('UNMAPPED_ROOF_CONTROLS','Legacy manual footprint / target rise / wing sculpt settings have no stable live zone binding yet.');
    return empty();
  }
  const style=plan.roof?.style??'hip',pitch=plan.roof?.pitch??25,overhang=plan.roof?.overhang??.5;
  if(!['gable','shed','hip','flat'].includes(style)||!Number.isFinite(pitch)||pitch<0||pitch>60){
    err('INVALID_ROOF_CONFIGURATION','Roof style or pitch unsupported');return empty();
  }
  const direction=plan.roof?.ridgeDirection==='x'?'x':plan.roof?.ridgeDirection==='z'?'y':'auto';
  const roofAreaByRing=new Map(roofAreasFromTopologyV40(filtered.plan,topo).map(a=>[`${a.levelId}:${a.ringId}`,a.id]));
  const layers:RoofLayer[]=[],allPos:number[]=[],allNormals:number[]=[],allUV:number[]=[],joints:RoofJunctionV39[]=[];
  for(const level of topo.levels){
    const above=topo.levels.filter(l=>l.elevation>level.elevation+.01)
      .flatMap(l=>l.boundaries.filter(b=>b.kind==='outer').map(b=>b.points));
    const holes=level.boundaries.filter(b=>b.kind==='hole').map(b=>b.points);
    for(const ring of level.boundaries.filter(b=>b.kind==='outer')){
      const areaId=roofAreaByRing.get(`${level.id}:${ring.id}`);
      const localPitch=areaId?areaInputs.pitches?.[areaId]??pitch:pitch;
      const localDirection=areaId?areaInputs.directions?.[areaId]??direction:direction;
      report.masses++;
      if(!level.readyForRoof){err('LEVEL_NOT_READY','Level wall boundary is not roofable',level.id);continue;}
      if(style==='shed'&&!areaInputs.wingModeV41){
        const check=reviewShedRiseV33(ring.points,localPitch,{direction:localDirection,maxAutomaticRise:4});
        if(!check.ok){err('SHED_HIGH_WALL_REQUIRED',`Roof would rise ${check.rise.toFixed(2)}m over ${check.span.toFixed(2)}m. Reduce pitch to ${check.suggestedMaxPitch.toFixed(1)}° or define structurally supported roof zones.`,level.id);continue;}
      }
      const shellInput={outer:ring.points,holes,style,pitchDegrees:localPitch,overhangMeters:overhang,
        baseElevation:level.elevation+level.height,ridgeDirection:localDirection};
      const wingScope=areaId??level.id;
      const wingSettings=Object.fromEntries(Object.entries(areaInputs.wingOverridesV41??{})
        .filter(([k])=>k.startsWith(`${wingScope}:`)));
      const wing=areaInputs.wingModeV41?buildInternalWingRoofV41(shellInput,{
        upperStoryFootprints:above,scope:wingScope,wingSettings,
        autoFitWings:areaInputs.autoFitWingsV41}):null;
      if(wing){
        report.wingPitchesV41??=[];
        wing.diagnostics.wingIds.forEach((id,i)=>report.wingPitchesV41!.push({id,levelId:level.id,
          requestedPitch:wing.diagnostics.requestedPitches[i],constructedPitch:wing.diagnostics.constructedPitches[i]}));
      }
      const shell=wing?.shell??buildOverhungRoofEnclosureV30F(shellInput,
        {upperStoryFootprints:above,clipUpperStoriesV30G:true,clipCourtyardVoidsV31:true});
      if(!shell.ok||!shell.shell?.ok){err('ROOF_PLANES_REJECTED',`${shell.code??shell.shell?.code??'INVALID_ROOF'} — ${shell.issues.join('; ')}`,level.id);continue;}
      const surface=createSurface(shell.shell.positions);
      if(!surface){err('INVALID_ROOF_SURFACES','Roof top surfaces invalid or too complex to query',level.id);continue;}
      layers.push({levelId:level.id,elevation:level.elevation,wallTop:level.elevation+level.height,
        outer:ring.points,positions:shell.shell.positions,normals:shell.shell.normals,uvs:shell.shell.uvs,surface});
      report.topTriangles+=surface.triangles.length;
      allPos.push(...shell.shell.positions);allNormals.push(...shell.shell.normals);allUV.push(...shell.shell.uvs);
    }
  }
  if(issues.some(i=>i.severity==='error')||!allPos.length)return empty();
  const roof=buffer(allPos,allNormals,allUV)!;
  const positions=allPos,normals=allNormals;
  const eaves=checkActualRoofEavesV36(topo,positions,normals,overhang);
  if(!eaves.ok)err('INVALID_ACTUAL_EAVES',eaves.issues.join('; '));
  const coverage=roofCoverageV36(filtered.plan,roof);
  report.occupiedSamples=coverage.sampled;report.uncoveredSamples=coverage.uncovered;
  if(!coverage.sampled||coverage.uncovered)err('UNCOVERED_ENCLOSURE',`${coverage.uncovered} of ${coverage.sampled} sampled occupied areas have no roof overhead.`);
  const trimPositions:number[]=[];
  for(const layer of layers)measureTopJunctions(layer,report,joints,trimPositions);
  const construction=constructWalls(layers,topo,report,joints,filtered.plan);
  if(report.cantileverSegments)issues.push({code:'CANTILEVER_SLAB_STRUCTURAL_REVIEW',severity:'warning',
    message:`Created ${report.cantileverSegments} conceptual short upper-floor cantilever soffits (maximum ${report.maxCantileverProjection.toFixed(2)}m projection). Structural load design must be approved separately.`});
  if(report.unclassifiedTopSeams)err('NON_MANIFOLD_TOP_JOINTS',`${report.unclassifiedTopSeams} top-face edge(s) have more than two adjacent roof planes.`);
  if(report.unsupportedSupportSegments)err('UNBUILT_SUPPORT_WALLS',`${report.unsupportedSupportSegments} exterior support intervals have no valid fitted roof/stacked-floor connection.`);
  if(report.unresolvedUpperWallSegments)err('UNBUILT_UPPER_STORY_CONNECTIONS',`${report.unresolvedUpperWallSegments} roof-to-upper-wall intervals have no actual lower-roof intersection.`);
  if(issues.some(i=>i.severity==='error')){roof.dispose();return empty();}
  report.accepted=true;
  // Transform validated building-local geometry back to world in a single
  // transaction, including both surface positions and normals. This prevents
  // IEEE roundoff at rotated plan edges from multiplying manifold seams.
  const back=(geometry:THREE.BufferGeometry|null):THREE.BufferGeometry|null=>{
    if(!geometry)return geometry;
    const pos=geometry.getAttribute('position');
    if(!pos)return geometry;
    const norm=geometry.getAttribute('normal');
    const {cos:c,sin:si}=conditioned;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      pos.setXYZ(i,x*c-z*si,pos.getY(i),x*si+z*c);
      if(norm){const nx=norm.getX(i),nz=norm.getZ(i);
        norm.setXYZ(i,nx*c-nz*si,norm.getY(i),nx*si+nz*c);}
    }
    pos.needsUpdate=true;if(norm)norm.needsUpdate=true;
    return geometry;
  };
  const worldPoint=(v:[number,number,number]):[number,number,number]=>[
    v[0]*conditioned.cos-v[2]*conditioned.sin,v[1],
    v[0]*conditioned.sin+v[2]*conditioned.cos];
  for(const j of joints){j.a=worldPoint(j.a);j.b=worldPoint(j.b);}
  const materialWallInfill=[...construction.finishes.entries()]
    .map(([finish,positions])=>({finish,geometry:back(buffer(positions))}))
    .filter((item):item is {finish:WallMaterialId;geometry:THREE.BufferGeometry}=>item.geometry!==null);
  return{roof:back(roof),wallInfill:back(buffer(construction.walls)),upperFlashing:back(buffer(construction.flash)),
    junctionMetal:back(buffer(trimPositions)),materialWallInfill,junctions:joints,report};
}

/** V39 automatic geometric conformer. Requested slope is a PREFERENCE in auto mode;
 * we maintain that preference when it forms a valid envelope and otherwise
 * search for the steepest lower pitch that fits BOTH supporting walls and the
 * actual upper-story junctions. Source plan is NEVER mutated. The effective
 * pitch and all overridden controls are visible to customers. */
export type V39Resolution={requestedPitch:number;constructedPitch:number;modified:boolean;
  mode:'auto'|'exact';attempts:number;decision:string;originalIssues:string[]};
export type EnvelopeAssemblyFittedV39=EnvelopeAssemblyV39 & {resolution:V39Resolution};
export function buildEnvelopeV39(plan:FloorPlan):EnvelopeAssemblyFittedV39{
  const wanted=plan.roof?.pitch??25;
  const mode=plan.roof?.fitMode??'auto';
  const style=plan.roof?.style??'hip';
  const candidate=(pitch:number)=>buildEnvelopeExactV39({
    ...plan,roof:{...plan.roof!,pitch},
  });
  const exact=candidate(wanted);
  const originalIssues=[...exact.report.rejectedReasonCodes];
  const attach=(assembly:EnvelopeAssemblyV39,pitch:number,attempts:number,decision:string):EnvelopeAssemblyFittedV39=>({
    ...assembly,resolution:{requestedPitch:wanted,constructedPitch:pitch,
      modified:Math.abs(pitch-wanted)>1e-4,mode,attempts,decision,originalIssues},
  });
  if(exact.report.accepted||mode==='exact'||style==='flat'||!Number.isFinite(wanted)||wanted<0)
    return attach(exact,wanted,1,exact.report.accepted?'Original pitch fits':'Exact design constraints were preserved');
  const tunable=new Set(['UNBUILT_SUPPORT_WALLS','UNBUILT_UPPER_STORY_CONNECTIONS','SHED_HIGH_WALL_REQUIRED']);
  if(originalIssues.some(code=>!tunable.has(code)))
    return attach(exact,wanted,1,'Unrelated geometry issue cannot be resolved by pitch selection');
  // Retain the original source and do not hide any blocker. Find a CONFORMING
  // geometry first, then refine the highest feasible slope at 0.25-degree steps.
  // Bounds and fixed budgets stop malformed customer walls exhausting rendering.
  let attempts=1;
  const dispose=(a:EnvelopeAssemblyV39)=>{
    a.roof?.dispose();a.wallInfill?.dispose();a.junctionMetal?.dispose();a.upperFlashing?.dispose();
    for(const m of a.materialWallInfill)m.geometry.dispose();
  };
  let best:{pitch:number;assembly:EnvelopeAssemblyV39}|null=null;
  let firstRejectedAbove=wanted;
  const STEP=3.5;
  // Solve high angles first, then descend in broad deterministic steps. The
  // original one-quarter-degree sweep launched up to 64 complete geometry
  // compilers per user edit (820ms on the 50-wall project), stalling 3D tools.
  // This bracketed geometric search typically needs 9-12 compilations.
  for(let p=wanted-STEP;p>=.5&&attempts<30;p-=STEP){
    const angle=+p.toFixed(4),a=candidate(angle);attempts++;
    if(a.report.accepted){best={pitch:angle,assembly:a};break;}
    firstRejectedAbove=angle;
  }
  if(!best){
    const minimum=candidate(.5);attempts++;
    if(minimum.report.accepted)best={pitch:.5,assembly:minimum};
  }
  if(!best)
    return attach(exact,wanted,attempts,'No geometrically conforming automatic pitch found');
  // Bisection within the last proven valid/invalid bracket achieves a precise
  // fit without attempting dozens of nearly identical roof reconstructions.
  // Every midpoint is independently validated; no rejected mesh survives.
  let lo=best.pitch,hi=firstRejectedAbove;
  while(hi-lo>.25&&attempts<42){
    const mid=Math.round((hi+lo)/2*1000)/1000;
    if(mid<=lo+1e-5||mid>=hi-1e-5)break;
    const a=candidate(mid);attempts++;
    if(a.report.accepted){dispose(best.assembly);best={pitch:mid,assembly:a};lo=mid;}
    else hi=mid;
  }
  return attach(best.assembly,best.pitch,attempts,
    `Automatic roof fit adjusted pitch from ${wanted.toFixed(1)}° to ${best.pitch.toFixed(2)}° to close actual exterior and upper-story junctions. You can switch to Exact pitch in the Roof Designer.`);
}
