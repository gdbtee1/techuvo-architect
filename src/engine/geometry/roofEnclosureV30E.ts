// TECHUVO_ROOF_ENCLOSURE_CANDIDATE_V30E
// Candidate closed attic shell for valid V30D zero-overhang, single-exposure
// roof masses. Not connected to the production renderer or interior ceilings.
// No eave offsets, attic penetration, dormer, upper-story clipping, or wall
// closure are inferred. Those are explicit blockers, not silent fallbacks.
import { buildJoinedRoofAssemblyV30D, type JoinedRoofResultV30D, type JoinedRoofFaceV30D } from './roofJoinedAssemblyV30D';
import type { P30C, RoofZoneInputV30C } from './roofZoneGraphV30C';
import {subtractUpperStoriesV30G} from './roofUpperSubtractV30G';

export type RoofEnclosureCodeV30E =
  | 'JOINED_SURFACE_UNSUPPORTED' | 'EXTERIOR_EAVES_PENDING'
  | 'UPPER_STORY_PENDING' | 'TOO_COMPLEX' | 'TOPOLOGY_OPEN'
  | 'NON_MANIFOLD' | 'HEIGHT_DISCONTINUITY' | 'AREA_MISMATCH'
  | 'INVALID_THICKNESS';
export type RoofEnclosureResultV30E = {
  ok: boolean;
  renderReady: false;
  // Closed mesh for a limited single-level zero-overhang roof envelope does
  // not mean exterior/Explore parity or certified architectural completeness.
  code?: RoofEnclosureCodeV30E;
  issues: string[];
  topArea: number;
  undersideArea: number;
  shellTriangles: number;
  boundarySegments: number;
  sharedSegments: number;
  verticalStepSegments: number;
  unmatchedEdges: number;
  thickness: number;
  undersideElevation: number;
  positions: number[];
  normals: number[];
  uvs: number[];
};
export type RoofEnclosureOptionsV30E = {
  thicknessMeters?: number;
  joinedRoofV41?:JoinedRoofResultV30D;
  // Future building compiler supplies these explicitly; absence is NOT proof
  // of an unobstructed attic. This stage is explicitly single-story only.
  upperStoryFootprints?: P30C[][];
  // Explicit opt-in: clips upper footprints; does NOT certify wall flashing.
  clipUpperStoriesV30G?:boolean;
  courtyardHolesV31?:P30C[][];
  clipCourtyardVoidsV31?:boolean;
};
type V2 = {x:number;y:number};
type V3 = {x:number;y:number;z:number};
type Segment = {a:V2;b:V2;count:number;heights:[number,number][]};
const E=1e-6, HEIGHT_TOL=0.0005, AREA_TOL=1e-4;
const xyKey=(p:V2)=>`${Math.round(p.x*1e6)},${Math.round(p.y*1e6)}`;
const pointKey3=(p:V3)=>`${Math.round(p.x*1e6)},${Math.round(p.y*1e6)},${Math.round(p.z*1e6)}`;
const k2=(a:V2,b:V2)=>[xyKey(a),xyKey(b)].sort().join('|');
const k3=(a:V3,b:V3)=>[pointKey3(a),pointKey3(b)].sort().join('|');
const area2=(a:V2,b:V2,c:V2)=>((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/2;
const dist=(a:V2,b:V2)=>Math.hypot(a.x-b.x,a.y-b.y);
const h=(f:JoinedRoofFaceV30D,p:V2)=>f.plane.a*p.x+f.plane.b*p.y+f.plane.c;
function onSegment(p:V2,a:V2,b:V2){
  const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);
  if(L<E)return false;
  const cross=dx*(p.y-a.y)-dy*(p.x-a.x);
  // Input outlines may contain unrounded coordinates. This tolerance is
  // limited to 20 micrometers of perpendicular snap error in meter units.
  if(Math.abs(cross)/L>2e-5)return false;
  const along=((p.x-a.x)*dx+(p.y-a.y)*dy)/L;
  return along>=-2e-5&&along<=L+2e-5;
}
function isExterior(a:V2,b:V2,outer:V2[]){
  return outer.some((p,i)=>{const q=outer[(i+1)%outer.length];return onSegment(a,p,q)&&onSegment(b,p,q);});
}
function splitPolygonEdges(poly:V2[], allVertices:V2[]):V2[]{
  const out:V2[]=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const dx=b.x-a.x,dy=b.y-a.y,sq=dx*dx+dy*dy;
    if(sq<E*E)continue;
    const along=[a,b,...allVertices.filter(p=>onSegment(p,a,b))]
      .map(p=>({p,t:((p.x-a.x)*dx+(p.y-a.y)*dy)/sq}))
      .sort((p,q)=>p.t-q.t);
    for(const {p} of along.slice(0,-1))if(!out.length||dist(out[out.length-1],p)>E)out.push(p);
  }
  if(out.length>1&&dist(out[0],out[out.length-1])<=E)out.pop();
  return out;
}
function empty(thickness:number):RoofEnclosureResultV30E{
  return {ok:false,renderReady:false,issues:[],topArea:0,undersideArea:0,
    shellTriangles:0,boundarySegments:0,sharedSegments:0,verticalStepSegments:0,
    unmatchedEdges:0,thickness,undersideElevation:0,positions:[],normals:[],uvs:[]};
}
const reject=(result:RoofEnclosureResultV30E,code:RoofEnclosureCodeV30E,message:string)=>{
  result.code=code;result.issues.push(message);result.ok=false;return result;
};
// Underneath is intentionally flat in this *shell candidate*. It is NOT a
// replacement for the user's independently adjustable finished ceiling.
export function buildRoofEnclosureV30E(input:RoofZoneInputV30C, options:RoofEnclosureOptionsV30E={}):RoofEnclosureResultV30E{
  const thickness=options.thicknessMeters??0.22,out=empty(thickness);
  if(!Number.isFinite(thickness)||thickness<0.06||thickness>0.8)
    return reject(out,'INVALID_THICKNESS','Roof enclosure depth must be 0.06–0.80m');
  if(input?.overhangMeters>0)
    return reject(out,'EXTERIOR_EAVES_PENDING','Shared overhang + soffit contour not yet solved; do not substitute a clipped zero-overhang shell');
  if(options.upperStoryFootprints?.length&&!options.clipUpperStoriesV30G)
    return reject(out,'UPPER_STORY_PENDING','Upper level intersects the roof zone; requires exposed-roof subtraction and step flashing');
  const joined=options.joinedRoofV41??buildJoinedRoofAssemblyV30D(options.clipCourtyardVoidsV31?{...input,holes:[]}:input);
  if(!joined.ok||joined.steppedSeamSamples||joined.seamGapSamples)
    return reject(out,'JOINED_SURFACE_UNSUPPORTED',`Joined roof not valid: ${joined.code??joined.issues.join('; ')}`);
  // V30D may emit numerical sliver faces at exactly coincident valleys.
  // Remove only sub-0.00001m² faces and snap sub-0.01mm position noise;
  // area and manifold checks below still fail if this leaves any real hole.
  const upperCutters=options.clipUpperStoriesV30G?(options.upperStoryFootprints??[]):[];
  const courtyardCutters=options.clipCourtyardVoidsV31?(options.courtyardHolesV31??[]):[];
  const allCutters=[...upperCutters,...courtyardCutters];
  const cut=allCutters.length?subtractUpperStoriesV30G(joined.joinedFaces,allCutters):null;
  if(cut&&!cut.ok)return reject(out,'JOINED_SURFACE_UNSUPPORTED',cut.reason??'Upper-story polygon cut failed');
  const faces=(cut?.faces??joined.joinedFaces).filter(f=>f.area>1e-5);
  const expectedArea=cut?.exposedArea??joined.sourceArea;
  if(!faces.length||faces.length>500||faces.reduce((s,f)=>s+f.polygon.length,0)>12000)
    return reject(out,'TOO_COMPLEX','Too many roof facets or vertices');
  const snap=(p:V2):V2=>({x:Math.round(p.x*1e5)/1e5,y:Math.round(p.y*1e5)/1e5});
  const globalPoints=[...faces.flatMap(f=>f.polygon.map(snap)),...input.outer.map(snap),
    ...allCutters.flatMap(poly=>poly.map(snap))];
  const prepared=faces.map(face=>({face,poly:splitPolygonEdges(face.polygon.map(snap),globalPoints)}));
  if(prepared.some(f=>f.poly.length<3))return reject(out,'TOPOLOGY_OPEN','Degenerate roof face after global edge splitting');
  const heights=new Map<string,{sum:number;count:number;min:number;max:number}>();
  for(const {face,poly} of prepared)for(const p of poly){
    const key=xyKey(p),value=h(face,p),old=heights.get(key);
    if(old){old.sum+=value;old.count++;old.min=Math.min(old.min,value);old.max=Math.max(old.max,value);}
    else heights.set(key,{sum:value,count:1,min:value,max:value});
  }
  for(const value of heights.values())if(value.max-value.min>HEIGHT_TOL)
    return reject(out,'HEIGHT_DISCONTINUITY','Roof planes disagree at a shared roof corner');
  // All adjacent facets now share the exact same top Y at a matched XY point.
  // Values differ only by floating-point clipping noise (<0.5mm).
  const canonicalHeight=(p:V2)=>{const x=heights.get(xyKey(p));return x?x.sum/x.count:NaN;};
  const segments=new Map<string,Segment>();
  const upperTriangles:V3[][]=[];
  for(const {face,poly} of prepared){
    // Each V30D face is convex. Interior fan-center preserves all globally
    // split perimeter edges, including collinear T-junction subdivisions.
    const origin={x:poly.reduce((sum,p)=>sum+p.x,0)/poly.length,
      y:poly.reduce((sum,p)=>sum+p.y,0)/poly.length};
    for(let j=0;j<poly.length;j++){
      const p=origin,q=poly[j],r=poly[(j+1)%poly.length];
      if(area2(p,q,r)<E*E)continue;
      const tri=[{x:p.x,y:h(face,p),z:p.y},{x:r.x,y:canonicalHeight(r),z:r.y},
        {x:q.x,y:canonicalHeight(q),z:q.y}];
      upperTriangles.push(tri);
      out.topArea+=area2(p,q,r);
      if(upperTriangles.length>60000)return reject(out,'TOO_COMPLEX','Roof top exceeds triangle budget');
    }
    // Polygons may have collinear points. Edge splitting makes T-junctions
    // conforming before any sidewall is constructed.
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      if(dist(a,b)<E)continue;
      const key=k2(a,b),old=segments.get(key),ha=canonicalHeight(a),hb=canonicalHeight(b);
      if(!old)segments.set(key,{a,b,count:1,heights:[[ha,hb]]});
      else {
        old.count++;
        const direct=dist(old.a,a)<E;
        old.heights.push(direct?[ha,hb]:[hb,ha]);
      }
    }
  }
  if(Math.abs(out.topArea-expectedArea)>Math.max(0.004,expectedArea*AREA_TOL))
    return reject(out,'AREA_MISMATCH',`Triangulated area ${out.topArea} != exposed footprint ${expectedArea}`);
  for(const seg of segments.values()){
    if(seg.count>2)return reject(out,'NON_MANIFOLD','More than two roof faces touch one segment');
    if(seg.count===1){
      const onCutBoundary=allCutters.some(poly=>isExterior(seg.a,seg.b,poly));
      if(!isExterior(seg.a,seg.b,input.outer)&&!onCutBoundary)
        return reject(out,'TOPOLOGY_OPEN',`Unclassified roof edge ${seg.a.x},${seg.a.y} -> ${seg.b.x},${seg.b.y} (count ${seg.count})`);
      out.boundarySegments++;
    }else{
      out.sharedSegments++;
      const [p,q]=seg.heights;
      if(Math.abs(p[0]-q[0])>HEIGHT_TOL||Math.abs(p[1]-q[1])>HEIGHT_TOL){
        out.verticalStepSegments++;
        return reject(out,'HEIGHT_DISCONTINUITY','Adjacent roof planes do not meet at the same height');
      }
    }
  }
  if(!out.boundarySegments)return reject(out,'TOPOLOGY_OPEN','No exterior boundary segments identified');
  const minY=Math.min(...upperTriangles.flatMap(tri=>tri.map(p=>p.y)));
  out.undersideElevation=minY-thickness;
  const allTriangles:V3[][]=[...upperTriangles];
  for(const tri of upperTriangles){
    allTriangles.push([...tri].reverse().map(v=>({...v,y:out.undersideElevation})));
    out.undersideArea+=Math.abs(area2({x:tri[0].x,y:tri[0].z},{x:tri[1].x,y:tri[1].z},{x:tri[2].x,y:tri[2].z}));
  }
  for(const seg of segments.values()){
    if(seg.count!==1)continue;
    // Exterior in CCW floor-plan direction: A -> B. Its right side is outside.
    // Shared zone edges are NOT enclosed with extra vertical walls.
    const a=seg.a,b=seg.b,[ha,hb]=seg.heights[0];
    const at={x:a.x,y:ha,z:a.y},bt={x:b.x,y:hb,z:b.y},
      ab={x:a.x,y:out.undersideElevation,z:a.y},bb={x:b.x,y:out.undersideElevation,z:b.y};
    allTriangles.push([at,bt,bb],[at,bb,ab]);
  }
  if(Math.abs(out.undersideArea-expectedArea)>Math.max(0.004,expectedArea*AREA_TOL))
    return reject(out,'AREA_MISMATCH','Roof underside area differs from top area');
  // A geometric shell is considered closed only when every EXACT 3D mesh
  // segment belongs to two triangles. No gap is ignored to satisfy a count.
  const edges=new Map<string,{count:number;winding:number}>();
  for(const tri of allTriangles){
    for(let i=0;i<3;i++){
      const a=tri[i],b=tri[(i+1)%3],key=k3(a,b),old=edges.get(key)??{count:0,winding:0};
      old.count++;old.winding+=pointKey3(a)<pointKey3(b)?1:-1;edges.set(key,old);
    }
  }
  out.unmatchedEdges=[...edges.values()].filter(e=>e.count!==2||e.winding!==0).length;
  if(out.unmatchedEdges)return reject(out,'NON_MANIFOLD',`${out.unmatchedEdges} unmatched or over-subscribed 3D triangle edges`);
  for(const tri of allTriangles){
    const [a,b,c]=tri,
      u={x:b.x-a.x,y:b.y-a.y,z:b.z-a.z},v={x:c.x-a.x,y:c.y-a.y,z:c.z-a.z};
    const n={x:u.y*v.z-u.z*v.y,y:u.z*v.x-u.x*v.z,z:u.x*v.y-u.y*v.x},l=Math.hypot(n.x,n.y,n.z)||1;
    for(const p of tri){
      out.positions.push(p.x,p.y,p.z);
      out.normals.push(n.x/l,n.y/l,n.z/l);
      out.uvs.push(p.x,p.z);
    }
  }
  out.shellTriangles=allTriangles.length;
  out.ok=true;
  return out;
}
