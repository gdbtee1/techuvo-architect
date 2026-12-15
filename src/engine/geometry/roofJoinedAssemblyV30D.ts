// TECHUVO_JOINED_ROOF_OVERLAY_V30D
// Stage D1: produce a non-overlapping top-surface assembly from the canonical
// V30C zone graph. All coordinates are in meters. A roof candidate is NOT a
// watertight roof or a permit-ready construction model. Production renderer,
// ceilings, physics and saved plans remain unchanged until enclosure QA passes.
import {intersectConvexV30C, solveConnectedRoofZonesV30C,
  type P30C, type RoofZoneInputV30C, type RoofZoneResultV30C} from './roofZoneGraphV30C';
import {type RoofFaceV30B} from './roofPlaneIntersectionsV30B';

export type JoinedRoofFaceV30D={zoneId:string; sourceIndex:number; polygon:P30C[];
  plane:RoofFaceV30B['plane']; area:number; elevations:number[]};
export type JoinedRoofIssueCodeV30D='ZONE_UNSUPPORTED'|'TOO_COMPLEX'|'COVERAGE_MISMATCH'|
  'UNRESOLVED_SEAMS'|'EXTERIOR_EAVES_PENDING'|'UPPER_LEVEL_PENDING';
export type JoinedRoofResultV30D={
  ok:boolean; renderReady:false; code?:JoinedRoofIssueCodeV30D;
  issues:string[]; sourceArea:number; coveredArea:number;
  candidateFaces:number; joinedFaces:JoinedRoofFaceV30D[];
  seamGapSamples:number; steppedSeamSamples:number;
  overhangComplete:boolean; upperStoryClippingComplete:false;
  positions:number[]; normals:number[]; uvs:number[]; triangles:number;
  zoneReadiness:RoofZoneResultV30C['readiness'];
};
const EPS=1e-8,MIN_AREA=1e-7,MAX_FACES=250,MAX_PIECES=9000,MAX_TRIANGLES=50000;
const signedArea=(p:P30C[]):number=>p.reduce((sum,v,i)=>sum+v.x*p[(i+1)%p.length].y-v.y*p[(i+1)%p.length].x,0)/2;
const absArea=(p:P30C[])=>Math.abs(signedArea(p));
const dist=(a:P30C,b:P30C)=>Math.hypot(a.x-b.x,a.y-b.y);
function tidy(points:P30C[]):P30C[]{
  const output:P30C[]=[];
  for(const p of points)if(!output.length||dist(p,output[output.length-1])>1e-8)output.push(p);
  if(output.length>1&&dist(output[0],output[output.length-1])<1e-8)output.pop();
  if(output.length<3||absArea(output)<MIN_AREA)return [];
  return signedArea(output)<0?output.reverse():output;
}
// Split a convex polygon using signed half-plane a*x+b*y+c >= 0.
// Returned pieces are convex, and their areas should sum to the input area.
function clipSide(input:P30C[],a:number,b:number,c:number,positive:boolean):P30C[]{
  if(!input.length)return [];
  const out:P30C[]=[];
  const measure=(v:P30C)=> (positive?1:-1)*(a*v.x+b*v.y+c);
  for(let i=0;i<input.length;i++){
    const p=input[i],q=input[(i+1)%input.length],vp=measure(p),vq=measure(q);
    const ip=vp>=-EPS,iq=vq>=-EPS;
    const t=vp/(vp-vq);
    const hit=()=>({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
    if(ip&&iq)out.push(q);
    else if(ip&&!iq)out.push(hit());
    else if(!ip&&iq)out.push(hit(),q);
  }
  return tidy(out);
}
// Difference between convex polygons, emitted as disjoint convex pieces.
// Iterate the cutter's CCW edges: retain outside portion, advance the inside.
function subtractConvex(source:P30C[], cutter:P30C[]):P30C[][]{
  if(!cutter.length)return [source];
  const ccw=signedArea(cutter)<0?[...cutter].reverse():cutter;
  let active=source;
  const pieces:P30C[][]=[];
  for(let i=0;i<ccw.length;i++){
    if(!active.length)break;
    const p=ccw[i],q=ccw[(i+1)%ccw.length];
    // left-of-edge is inside: (q-p) cross (v-p) >= 0.
    const a=-(q.y-p.y),b=q.x-p.x,c=(q.y-p.y)*p.x-(q.x-p.x)*p.y;
    const outside=clipSide(active,a,b,c,false);
    if(outside.length)pieces.push(outside);
    active=clipSide(active,a,b,c,true);
  }
  return pieces;
}
const bboxes=(poly:P30C[])=>({minX:Math.min(...poly.map(p=>p.x)),maxX:Math.max(...poly.map(p=>p.x)),
 minY:Math.min(...poly.map(p=>p.y)),maxY:Math.max(...poly.map(p=>p.y))});
function bboxOverlap(a:P30C[],b:P30C[]):boolean{
  const u=bboxes(a),v=bboxes(b);
  return u.minX<v.maxX-EPS&&v.minX<u.maxX-EPS&&u.minY<v.maxY-EPS&&v.minY<u.maxY-EPS;
}
const height=(f:{plane:RoofFaceV30B['plane']},p:P30C)=>f.plane.a*p.x+f.plane.b*p.y+f.plane.c;
function dominancePolygon(subject:P30C[],f:RoofFaceV30B,g:RoofFaceV30B,tieDominates:boolean):P30C[]{
  if(!bboxOverlap(subject,g.outline))return [];
  const overlap=intersectConvexV30C(subject,g.outline);
  if(overlap.length<3)return [];
  const da=g.plane.a-f.plane.a,db=g.plane.b-f.plane.b,dc=g.plane.c-f.plane.c;
  if(Math.hypot(da,db)<1e-10){
    return dc>1e-7||(Math.abs(dc)<=1e-7&&tieDominates)?overlap:[];
  }
  return clipSide(overlap,da,db,dc-1e-7,true);
}
function inside(poly:P30C[],point:P30C):boolean{
  let found=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)found=!found;
  }return found;
}
function elevationAt(faces:JoinedRoofFaceV30D[],p:P30C):number|null{
  for(const face of faces)if(inside(face.polygon,p))return height(face,p);
  return null;
}
function base(roof:RoofZoneResultV30C):JoinedRoofResultV30D{
  return {ok:false,renderReady:false,issues:[...roof.issues],sourceArea:roof.sourceArea,
    coveredArea:0,candidateFaces:roof.zones.reduce((sum,z)=>sum+z.roofFaces.length,0),
    joinedFaces:[],seamGapSamples:0,steppedSeamSamples:0,
    overhangComplete:false,upperStoryClippingComplete:false,
    positions:[],normals:[],uvs:[],triangles:0,zoneReadiness:roof.readiness};
}
/**
 * Construct an exact planar upper envelope from overlapping convex zone facets.
 * Clipping uses explicit plane inequalities, NOT sampled/averaged heights.
 * The resulting mesh is a TOP surface only, pending a common eave/soffit/fascia
 * compiler, upper-story occlusion, wall infill, and Explore parity.
 */
export function buildJoinedRoofAssemblyFromZonesV41(input:RoofZoneInputV30C,roof:RoofZoneResultV30C):JoinedRoofResultV30D{
  const output=base(roof);
  if(!roof.ok){output.code='ZONE_UNSUPPORTED';return output;}
  const candidates=roof.zones.flatMap(z=>z.roofFaces.map(f=>({zoneId:z.id,face:f})));
  if(!candidates.length||candidates.length>MAX_FACES){output.code='TOO_COMPLEX';output.issues.push('Roof facet count exceeds safety limit');return output;}
  const finished:JoinedRoofFaceV30D[]=[];
  for(let i=0;i<candidates.length;i++){
    const {zoneId,face}=candidates[i];
    let fragments=[tidy(face.outline)].filter(p=>p.length>0);
    for(let j=0;j<candidates.length&&fragments.length;j++){
      if(i===j)continue;
      const competitor=candidates[j].face;
      const next:P30C[][]=[];
      for(const part of fragments){
        const dominates=dominancePolygon(part,face,competitor,j<i);
        if(!dominates.length)next.push(part);
        else next.push(...subtractConvex(part,dominates));
      }
      fragments=next.filter(p=>absArea(p)>=MIN_AREA);
      if(fragments.length+finished.length>MAX_PIECES){output.code='TOO_COMPLEX';output.issues.push('Roof overlay exploded past safe fragment limit');return output;}
    }
    for(const polygon of fragments){
      finished.push({zoneId,sourceIndex:i,polygon,plane:face.plane,
        elevations:polygon.map(p=>height(face,p)),area:absArea(polygon)});
    }
  }
  const area=finished.reduce((sum,f)=>sum+f.area,0);
  output.coveredArea=area;
  const error=Math.abs(area-roof.sourceArea);
  if(error>Math.max(0.005,roof.sourceArea*0.0001)){
    output.code='COVERAGE_MISMATCH';output.issues.push(`Roof top coverage ${area.toFixed(4)} vs footprint ${roof.sourceArea.toFixed(4)} m²`);
    return output;
  }
  for(const face of finished){
    const origin=face.polygon[0];
    for(let i=1;i<face.polygon.length-1;i++){
      const p=origin,q=face.polygon[i],r=face.polygon[i+1];
      if(Math.abs((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x))<1e-10)continue;
      // Reverse the X/Z winding to make normal point +Y in Three.js.
      for(const v of [p,r,q]){
        output.positions.push(v.x,height(face,v),v.y);
        output.uvs.push(v.x,v.y);
      }
      output.triangles++;
      if(output.triangles>MAX_TRIANGLES){output.code='TOO_COMPLEX';output.issues.push('Roof mesh exceeds triangle budget');return output;}
    }
  }
  // Roof step/leak checks at every clipped seam, including zone boundaries.
  // A height jump requires an explicit vertical roof-wall closure, not an
  // invisible extra roof face. A missing sample fails this stage closed.
  for(const face of finished)for(let i=0;i<face.polygon.length;i++){
    const a=face.polygon[i],b=face.polygon[(i+1)%face.polygon.length];
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
    if(length<0.02)continue;
    const nx=-dy/length,ny=dx/length;
    for(const t of [0.25,0.5,0.75]){
      const mid={x:a.x+dx*t,y:a.y+dy*t};
      const insidePoint={x:mid.x+nx*0.002,y:mid.y+ny*0.002};
      const outsidePoint={x:mid.x-nx*0.002,y:mid.y-ny*0.002};
      if(!inside(input.outer,insidePoint)||!inside(input.outer,outsidePoint))continue;
      const hi=elevationAt(finished,insidePoint),ho=elevationAt(finished,outsidePoint);
      if(hi===null||ho===null)output.seamGapSamples++;
      else if(Math.abs(hi-ho)>0.02)output.steppedSeamSamples++;
    }
  }
  if(output.seamGapSamples||output.steppedSeamSamples){
    output.code='UNRESOLVED_SEAMS';
    output.issues.push(`${output.seamGapSamples} missing roof-adjacency samples, ${output.steppedSeamSamples} height-step samples`);
  }
  if(input.overhangMeters>0&&roof.zones.length>1){
    output.code??='EXTERIOR_EAVES_PENDING';
    output.issues.push('Concave exterior requires a shared overhang/soffit offset; do not extend internal zone eaves independently');
  }
  if(input.overhangMeters>0&&roof.zones.length===1){
    output.code??='EXTERIOR_EAVES_PENDING';
    output.issues.push('Top-surface overlay currently excludes physical overhang; convex eaves remain in V30B until common enclosure is integrated');
  }
  // All stages are intentionally limited to candidate roof topology. No code
  // in this package marks a surface construction-ready or swaps production roof.
  output.ok=output.code===undefined;
  output.joinedFaces=finished;
  for(let i=0;i<output.positions.length;i+=9){
    const ax=output.positions[i],ay=output.positions[i+1],az=output.positions[i+2];
    const bx=output.positions[i+3],by=output.positions[i+4],bz=output.positions[i+5];
    const cx=output.positions[i+6],cy=output.positions[i+7],cz=output.positions[i+8];
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const len=Math.hypot(nx,ny,nz)||1;
    for(let j=0;j<3;j++)output.normals.push(nx/len,ny/len,nz/len);
  }
  return output;
}

// Preserve the original V30D global roof entrypoint exactly. V41 may supply a
// precomputed wall-derived zone graph with distinct analytical planes per wing.
export function buildJoinedRoofAssemblyV30D(input:RoofZoneInputV30C):JoinedRoofResultV30D{
  return buildJoinedRoofAssemblyFromZonesV41(input,solveConnectedRoofZonesV30C(input));
}
