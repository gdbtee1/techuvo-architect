// TECHUVO_CONNECTED_ROOF_ZONES_V30C
// Read-only candidate zone graph for arbitrary wall-derived concave footprints.
// Never generates a visible roof or silently substitutes style/changes saved plans.
// Explicit joint diagnostics must pass before integration with renderer or Explore.
import {solveRoofPlanesV30B, type RoofPointV30B, type RoofStyleV30B, type RoofFaceV30B} from './roofPlaneIntersectionsV30B';
import {gablePlanesV33,clipGableRegionV33,roofAxisV33} from './roofStyleConformerV33';

export type P30C=RoofPointV30B;
export type RoofZoneV30C={id:string;outline:P30C[];area:number;roofFaces:RoofFaceV30B[]};
export type RoofJointV30C={zoneA:string;zoneB:string;kind:'valley-candidate';start:P30C;end:P30C;levelStart:number;levelEnd:number};
export type RoofZoneResultV30C={
  ok:boolean; readiness:'intersection-ready'|'needs-junction-solver'|'unsupported';
  code?:string; issues:string[]; zones:RoofZoneV30C[]; joints:RoofJointV30C[];
  sourceArea:number; coveredArea:number; orientationDegrees:number; discontinuitySamples:number;
};
export type RoofZoneInputV30C={outer:P30C[]; holes?:P30C[][]; style:RoofStyleV30B;
  pitchDegrees:number;baseElevation:number;overhangMeters:number;ridgeDirection?:'x'|'y'|'auto'};
const EPS=1e-7, TOL=0.00015;
const dot=(p:P30C,q:P30C)=>p.x*q.x+p.y*q.y;
const sub=(p:P30C,q:P30C):P30C=>({x:p.x-q.x,y:p.y-q.y});
const cross=(p:P30C,q:P30C)=>p.x*q.y-p.y*q.x;
const polygonArea=(p:P30C[])=>p.reduce((s,v,i)=>s+cross(v,p[(i+1)%p.length]),0)/2;
const finite=(p:P30C)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const dist=(a:P30C,b:P30C)=>Math.hypot(a.x-b.x,a.y-b.y);
const rotate=(p:P30C,cos:number,sin:number):P30C=>({x:p.x*cos+p.y*sin,y:-p.x*sin+p.y*cos});
const unrotate=(p:P30C,cos:number,sin:number):P30C=>({x:p.x*cos-p.y*sin,y:p.x*sin+p.y*cos});
const same=(a:P30C,b:P30C)=>dist(a,b)<TOL;
const clean=(raw:P30C[])=>{
  const p:P30C[]=[];
  for(const x of raw)if(!p.length||!same(x,p[p.length-1]))p.push({...x});
  if(p.length>1&&same(p[0],p[p.length-1]))p.pop();
  let changed=true;while(changed&&p.length>3){changed=false;
    for(let i=0;i<p.length;i++){
      const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length];
      if(Math.abs(cross(sub(b,a),sub(c,b)))<EPS&&dot(sub(b,a),sub(c,b))>=0){p.splice(i,1);changed=true;break;}
    }
  }return p;
};
function contains(p:P30C[],x:P30C){
  let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const a=p[i],b=p[j];
    if(((a.y>x.y)!==(b.y>x.y))&&x.x<(b.x-a.x)*(x.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }return inside;
}
const key=(p:P30C)=>`${p.x.toFixed(5)},${p.y.toFixed(5)}`;
const polygonKey=(p:P30C[])=>p.map(key).sort().join(';');
// Convex clipping (both input polygons counterclockwise). This is a geometry
// diagnostic, not a slab cutter: face elevation is checked analytically.
export function intersectConvexV30C(poly:P30C[],clip:P30C[]):P30C[]{
  let out=clean(poly);
  const clipPolygon=polygonArea(clip)<0?[...clip].reverse():clip;
  for(let i=0;i<clipPolygon.length;i++){
    if(!out.length)break;
    const a=clipPolygon[i],b=clipPolygon[(i+1)%clipPolygon.length];
    const d=sub(b,a),old=out;out=[];
    for(let j=0;j<old.length;j++){
      const p=old[j],q=old[(j+1)%old.length];
      const fp=cross(d,sub(p,a)),fq=cross(d,sub(q,a));
      const ip=fp>=-EPS,iq=fq>=-EPS;
      const hit=()=>{const t=fp/(fp-fq);return{x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t};};
      if(ip&&iq)out.push(q);
      else if(ip&&!iq)out.push(hit());
      else if(!ip&&iq)out.push(hit(),q);
    }
    out=clean(out);
  }
  return out.length>=3&&Math.abs(polygonArea(out))>EPS?out:[];
}
function height(face:RoofFaceV30B,p:P30C){return face.plane.a*p.x+face.plane.b*p.y+face.plane.c;}
// Exact equality line between *planar facets*, clipped to their common convex
// domain. A roof zone may contribute several facets; multiple lines are normal.
export function intersectRoofPlanesV30C(f:RoofFaceV30B,g:RoofFaceV30B):{start:P30C;end:P30C}|null{
  const overlap=intersectConvexV30C(f.outline,g.outline);
  if(overlap.length<3)return null;
  const a=f.plane.a-g.plane.a,b=f.plane.b-g.plane.b,c=f.plane.c-g.plane.c;
  if(Math.hypot(a,b)<1e-8)return null;
  const candidates:P30C[]=[];
  for(let i=0;i<overlap.length;i++){
    const p=overlap[i],q=overlap[(i+1)%overlap.length],vp=a*p.x+b*p.y+c,vq=a*q.x+b*q.y+c;
    if(Math.abs(vp)<TOL)candidates.push(p);
    if(vp*vq<0){const t=vp/(vp-vq);candidates.push({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});}
  }
  const unique:P30C[]=[];for(const p of candidates)if(!unique.some(q=>same(p,q)))unique.push(p);
  if(unique.length<2)return null;
  let far=0,out:{start:P30C;end:P30C}|null=null;
  for(let i=0;i<unique.length;i++)for(let j=i+1;j<unique.length;j++){
    const len=dist(unique[i],unique[j]);if(len>far){far=len;out={start:unique[i],end:unique[j]};}
  }
  return far>0.0001?out:null;
}
function invalidResult(sourceArea:number,code:string,issue:string):RoofZoneResultV30C{
  return {ok:false,readiness:'unsupported',code,issues:[issue],zones:[],joints:[],sourceArea,coveredArea:0,orientationDegrees:0,discontinuitySamples:0};
}
function heightAt(z:RoofZoneV30C[],p:P30C):number|null{
  let best=-Infinity;
  for(const zone of z)for(const face of zone.roofFaces){
    const poly=face.outline;if(!contains(poly,p)&&!poly.some((a,i)=>{
      const b=poly[(i+1)%poly.length],d=sub(b,a),u=sub(p,a);
      return Math.abs(cross(d,u))<TOL*Math.hypot(d.x,d.y)&&dot(u,d)>=-TOL&&dot(sub(p,b),d)<=TOL;
    }))continue;
    best=Math.max(best,height(face,p));
  }return Number.isFinite(best)?best:null;
}
function segmentIntersect(a:P30C,b:P30C,c:P30C,d:P30C){
  const p=sub(b,a),q=sub(d,c),o=cross(p,q);if(Math.abs(o)<1e-8)return false;
  const t=cross(sub(c,a),q)/o,u=cross(sub(c,a),p)/o;
  return t>TOL&&t<1-TOL&&u>TOL&&u<1-TOL;
}

function triangleContains(a:P30C,b:P30C,c:P30C,p:P30C){
  const s1=cross(sub(b,a),sub(p,a)),s2=cross(sub(c,b),sub(p,b)),s3=cross(sub(a,c),sub(p,c));
  return s1>=-EPS&&s2>=-EPS&&s3>=-EPS;
}
// Exact polygon triangulation for arbitrary-direction walls. No triangles are
// turned into individual roof sections: they are inputs to convex region merging.
function earTriangles(input:P30C[]):P30C[][]|null{
  const p=polygonArea(input)<0?[...input].reverse():input;
  const idx=p.map((_,i)=>i),out:P30C[][]=[];
  for(let step=0;idx.length>3&&step<p.length*p.length;step++){
    let ear=-1;
    for(let j=0;j<idx.length;j++){
      const ia=idx[(j+idx.length-1)%idx.length],ib=idx[j],ic=idx[(j+1)%idx.length],
        a=p[ia],b=p[ib],c=p[ic];
      if(cross(sub(b,a),sub(c,b))<TOL*TOL)continue;
      let blocked=false;
      for(const k of idx){if(k===ia||k===ib||k===ic)continue;
        if(triangleContains(a,b,c,p[k])){blocked=true;break;}
      }
      if(!blocked){ear=j;out.push([a,b,c]);break;}
    }
    if(ear<0)return null;
    idx.splice(ear,1);
  }
  if(idx.length!==3)return null;
  out.push([p[idx[0]],p[idx[1]],p[idx[2]]]);
  const original=Math.abs(polygonArea(p)),sum=out.reduce((a,t)=>a+Math.abs(polygonArea(t)),0);
  return Math.abs(original-sum)<Math.max(0.01,original*1e-4)?out:null;
}
function convexHull(points:P30C[]):P30C[]{
  const sorted=[...points].sort((a,b)=>a.x-b.x||a.y-b.y),unique:P30C[]=[];
  for(const p of sorted)if(!unique.length||!same(p,unique[unique.length-1]))unique.push(p);
  if(unique.length<3)return unique;
  const half=(items:P30C[])=>{const h:P30C[]=[];
    for(const p of items){while(h.length>=2&&cross(sub(h[h.length-1],h[h.length-2]),sub(p,h[h.length-1]))<=EPS)h.pop();h.push(p);}return h;
  };
  const lo=half(unique),hi=half([...unique].reverse());
  return [...lo.slice(0,-1),...hi.slice(0,-1)];
}
function shareEdge(a:P30C[],b:P30C[]){
  return a.some((p,i)=>b.some((q,j)=>same(p,b[(j+1)%b.length])&&same(a[(i+1)%a.length],q)));
}
function maximalConvexRegions(p:P30C[]):{polys:P30C[][];triangles:P30C[][]}|null{
  const triangles=earTriangles(p);if(!triangles)return null;
  if(triangles.length>120)return null;
  const candidates:P30C[][]=[];
  for(let seed=0;seed<triangles.length;seed++){
    let region=triangles[seed],regionArea=Math.abs(polygonArea(region));
    const included=new Set([seed]);
    for(let phase=0;phase<triangles.length;phase++){
      let winner=-1,next:P30C[]|null=null,best=0;
      for(let j=0;j<triangles.length;j++){
        if(included.has(j)||!shareEdge(region,triangles[j]))continue;
        const hull=convexHull([...region,...triangles[j]]);
        const expected=regionArea+Math.abs(polygonArea(triangles[j]));
        if(Math.abs(Math.abs(polygonArea(hull))-expected)>Math.max(0.003,expected*1e-5))continue;
        // A convex hull of touching triangles has exactly the union area: no
        // outward leakage, and no invalid diagonal cutting across the building.
        const gain=Math.abs(polygonArea(triangles[j]));
        if(gain>best){best=gain;winner=j;next=hull;}
      }
      if(winner<0||!next)break;
      region=next;regionArea=Math.abs(polygonArea(region));included.add(winner);
    }
    if(!candidates.some(c=>polygonKey(c)===polygonKey(region)))candidates.push(region);
  }
  // Keep every maximal convex zone if not contained in a strictly larger one.
  const polys=candidates.filter(c=>!candidates.some(d=>d!==c&&Math.abs(polygonArea(d))>Math.abs(polygonArea(c))+0.001 &&
    c.every(v=>contains(d,v)||d.some((a,i)=>{
      const b=d[(i+1)%d.length],dir=sub(b,a),u=sub(v,a);
      return Math.abs(cross(dir,u))<TOL*Math.hypot(dir.x,dir.y)&&dot(u,dir)>=-TOL&&dot(sub(v,b),dir)<=TOL;
    }))));
  return {polys,triangles};
}
// A single-ridge gable requires two nonadjacent, opposing eave runs. An
// arbitrary triangular/wedge boundary cannot be called a constructed gable.
function hasOpposedGableEavesV71(p:P30C[]):boolean {
  if(p.length<4)return false;
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],u=sub(b,a),lu=Math.hypot(u.x,u.y);
    if(lu<1e-5)continue;
    for(let j=i+2;j<p.length;j++){
      if(i===0&&j===p.length-1)continue;
      const c=p[j],d=p[(j+1)%p.length],v=sub(d,c),lv=Math.hypot(v.x,v.y);
      if(lv<1e-5)continue;
      if(dot(u,v)/(lu*lv)<-0.999 && Math.abs(cross(u,sub(c,a)))/lu>0.05)return true;
    }
  }
  return false;
}

/**
 * Recognize a rotated rectilinear polygon from actual geometry, then compute
 * maximal occupied rectangles with a prefix-summed spatial grid. These are
 * *overlapping roofable zones*, not a collection of triangle-sized roofs.
 * All other concave geometry is flagged as requiring the general zone solver.
 */
export function solveConnectedRoofZonesV30C(input:RoofZoneInputV30C):RoofZoneResultV30C {
  const raw=input?.outer;
  if(!Array.isArray(raw)||raw.length<3||raw.length>150||raw.some(p=>!finite(p))||
     !Number.isFinite(input.baseElevation)||!Number.isFinite(input.pitchDegrees)||
     !Number.isFinite(input.overhangMeters))return invalidResult(0,'INVALID_INPUT','Missing or non-finite geometry/parameters');
  const P=clean(raw),sourceArea=Math.abs(polygonArea(P));
  if(sourceArea<0.01||P.length<3)return invalidResult(sourceArea,'INVALID_FOOTPRINT','Degenerate footprint');
  if(input.holes?.length)return invalidResult(sourceArea,'COURTYARD_REQUIRES_OPEN_ZONE','Courtyard roof zones require explicit drainage and void constraints');
  if(input.style==='gable'&&!hasOpposedGableEavesV71(P))
    return invalidResult(sourceArea,'UNSUPPORTED_ZONE_STYLE','Gable needs opposing eaves; provide explicit roof zones for this outline');
  for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){
    if(Math.abs(i-j)<=1||(i===0&&j===P.length-1))continue;
    if(segmentIntersect(P[i],P[(i+1)%P.length],P[j],P[(j+1)%P.length]))return invalidResult(sourceArea,'INVALID_FOOTPRINT','Self-crossing wall boundary');
  }
  if(!(['hip','gable','shed','flat'] as string[]).includes(input.style)||input.pitchDegrees<0||input.pitchDegrees>60||input.overhangMeters<0||input.overhangMeters>2)
    return invalidResult(sourceArea,'INVALID_SETTINGS','Unsupported roof style or pitch/overhang');
  // The longest edge defines a candidate orthogonal basis. It is not tied to
  // any template name and handles buildings arbitrarily rotated in the editor.
  let major=0;for(let i=1;i<P.length;i++)if(dist(P[i],P[(i+1)%P.length])>dist(P[major],P[(major+1)%P.length]))major=i;
  const dir=sub(P[(major+1)%P.length],P[major]),length=Math.hypot(dir.x,dir.y);
  const cos=dir.x/length,sin=dir.y/length;
  const Q=P.map(p=>rotate(p,cos,sin));
  const orthogonal=Q.every((p,i)=>{
    const q=Q[(i+1)%Q.length];return Math.abs(p.x-q.x)<TOL||Math.abs(p.y-q.y)<TOL;
  });
  let generalPolys:P30C[][]|null=null,generalTriangles:P30C[][]|null=null;
  if(!orthogonal){
    const direct=solveRoofPlanesV30B({outer:P,style:input.style,baseElevation:input.baseElevation,
      overhangMeters:0,pitchDegrees:input.pitchDegrees,ridgeDirection:input.ridgeDirection});
    if(direct.ok)return {ok:true,readiness:input.overhangMeters>0?'needs-junction-solver':'intersection-ready',
      issues:input.overhangMeters>0?['Shared overhang needs final exterior contour generation']:[],
      zones:[{id:'convex',outline:P,area:sourceArea,roofFaces:direct.faces}],joints:[],
      sourceArea,coveredArea:sourceArea,orientationDegrees:0,discontinuitySamples:0};
    const general=maximalConvexRegions(P);
    if(!general)return invalidResult(sourceArea,'GENERAL_TRIANGULATION_FAILED',
      'Cannot safely decompose angled concave walls into convex roof regions');
    generalPolys=general.polys;generalTriangles=general.triangles;
  }
  const xs=[...new Set(Q.map(p=>Number(p.x.toFixed(5))))].sort((a,b)=>a-b);
  const ys=[...new Set(Q.map(p=>Number(p.y.toFixed(5))))].sort((a,b)=>a-b);
  const nx=xs.length-1,ny=ys.length-1;
  if(orthogonal&&(nx*ny>600||xs.length>30||ys.length>30))return invalidResult(sourceArea,'ZONE_COMPLEXITY_LIMIT','Building subdivision exceeds V30C safety limits');
  const cells:boolean[][]=[];const prefix:number[][]=Array.from({length:nx+1},()=>Array<number>(ny+1).fill(0));
  for(let i=0;i<nx;i++){
    cells[i]=[];
    for(let j=0;j<ny;j++){
      cells[i][j]=contains(Q,{x:(xs[i]+xs[i+1])/2,y:(ys[j]+ys[j+1])/2});
      prefix[i+1][j+1]=prefix[i][j+1]+prefix[i+1][j]-prefix[i][j]+(cells[i][j]?1:0);
    }
  }
  type R={a:number;b:number;c:number;d:number;area:number};
  let maximal:R[]=[];
  if(orthogonal){
    const rects:R[]=[];
  for(let a=0;a<nx;a++)for(let b=a+1;b<=nx;b++)for(let c=0;c<ny;c++)for(let d=c+1;d<=ny;d++){
    const occupied=prefix[b][d]-prefix[a][d]-prefix[b][c]+prefix[a][c];
    if(occupied===(b-a)*(d-c))rects.push({a,b,c,d,area:(xs[b]-xs[a])*(ys[d]-ys[c])});
  }
  if(!rects.length)return invalidResult(sourceArea,'NO_ZONES','No occupied roof zones found');
  // Keep only maximal rectangles. This yields shared overlap regions for L/T/U
  // plans rather than many narrow, independent triangle roofs.
    maximal=rects.filter(r=>!rects.some(s=>s!==r&&s.a<=r.a&&s.b>=r.b&&s.c<=r.c&&s.d>=r.d&&
      (s.a<r.a||s.b>r.b||s.c<r.c||s.d>r.d)))
    .sort((a,b)=>b.area-a.area||a.a-b.a||a.c-b.c);
  if(maximal.length>40)return invalidResult(sourceArea,'TOO_MANY_ZONES','More than 40 roof regions; needs manual zone grouping');
  }
  const zones:RoofZoneV30C[]=[];const issues:string[]=[];
  const regions=orthogonal?maximal.map(r=>({area:r.area,outline:[
    {x:xs[r.a],y:ys[r.c]},{x:xs[r.b],y:ys[r.c]},
    {x:xs[r.b],y:ys[r.d]},{x:xs[r.a],y:ys[r.d]}].map(p=>unrotate(p,cos,sin))})):
    (generalPolys??[]).map(outline=>({area:Math.abs(polygonArea(outline)),outline}));
  if(regions.length>48)return invalidResult(sourceArea,'TOO_MANY_ZONES',
    'More than 48 convex zones; roof design requires grouping or simplification');
  // V30G: a single, globally determined plane for a flat or shed roof.
  // The plane is shared by EVERY convex zone of a concave building. This
  // eliminates fake valleys and changes in pitch caused by per-wing fitting.
  // Hip/gable roofs retain their explicit multi-plane V30B solver.
  const isSharedPlanar=input.style==='flat'||input.style==='shed';
  // TECHUVO_V33_SHARED_GABLE_AXIS: each wing uses the same building-wide
  // pair of gable planes. Overlapping regions share exactly one ridge height.
  // This is a continuous single-ridge solution; cross-gables and decorative
  // stepped wings still require explicitly modeled roof-zone constraints.
  const commonGable=input.style==='gable'?gablePlanesV33(P,input.pitchDegrees,input.baseElevation,input.ridgeDirection??'auto'):null;
  if(input.style==='gable'&&!commonGable)return invalidResult(sourceArea,'UNSUPPORTED_GABLE_AXIS','Unable to establish a stable gable ridge on this footprint');
  const slope=input.style==='flat'?0:Math.tan(input.pitchDegrees*Math.PI/180);
  // Shed slope follows the actual dominant wall orientation, not world X/Y.
  // All concave zones share this physical plane; the V33 preview checks high-wall rise.
  const sharedAxis=roofAxisV33(P,input.ridgeDirection??'auto');
  if(!sharedAxis)return invalidResult(sourceArea,'INVALID_ROOF_AXIS','No usable roof direction from building boundary');
  const commonPlane=input.style==='flat'?{a:0,b:0,c:input.baseElevation}:{
    a:sharedAxis.n.x*slope,b:sharedAxis.n.y*slope,
    c:input.baseElevation-slope*sharedAxis.min,
  };
  for(let k=0;k<regions.length;k++){
    const {outline,area:regionArea}=regions[k];
    // V30B currently handles hip/flat on arbitrarily rotated rectangles. Gable
    // and shed require orientation-matched selected eaves and cannot be guessed.
    if(commonGable){
      const [low,high]=commonGable.planes;
      const faces:RoofFaceV30B[]=[];
      for(const [own,other] of [[low,high],[high,low]]){
        const clipped=clipGableRegionV33(outline,own,other);
        if(clipped.length<3)continue;
        const a=Math.abs(polygonArea(clipped));
        if(a<=1e-6)continue;
        faces.push({sourceEdge:own.edge,outline:clipped,
          elevations:clipped.map(p=>own.a*p.x+own.b*p.y+own.c),
          plane:own,area:a});
      }
      const total=faces.reduce((v,f)=>v+f.area,0);
      if(Math.abs(total-regionArea)>Math.max(0.005,regionArea*1e-4)){
        issues.push(`Zone ${k+1}: GABLE_FACE_AREA_MISMATCH ${total.toFixed(4)} vs ${regionArea.toFixed(4)}`);
        continue;
      }
      zones.push({id:`zone-${k+1}-${polygonKey(outline).slice(0,24)}`,outline,area:regionArea,roofFaces:faces});
      continue;
    }
    if(isSharedPlanar){
      const plane=commonPlane;
      const face:RoofFaceV30B={sourceEdge:0,outline,elevations:outline.map(p=>plane.a*p.x+plane.b*p.y+plane.c),plane,area:regionArea};
      zones.push({id:`zone-${k+1}-${polygonKey(outline).slice(0,24)}`,outline,area:regionArea,roofFaces:[face]});
      continue;
    }
    const result=solveRoofPlanesV30B({outer:outline,style:input.style,pitchDegrees:input.pitchDegrees,
      baseElevation:input.baseElevation,overhangMeters:0,ridgeDirection:input.ridgeDirection});
    if(!result.ok){issues.push(`Zone ${k+1}: ${result.code}: ${result.message}`);continue;}
    zones.push({id:`zone-${k+1}-${polygonKey(outline).slice(0,24)}`,outline,area:regionArea,roofFaces:result.faces});
  }
  if(issues.length)return {ok:false,readiness:'unsupported',code:'UNSUPPORTED_ZONE_STYLE',issues,zones:[],joints:[],sourceArea,coveredArea:0,
    orientationDegrees:Math.atan2(sin,cos)*180/Math.PI,discontinuitySamples:0};
  const coveredArea=orthogonal?[...cells.entries()].reduce((sum,[i,row])=>sum+row.reduce((s,on,j)=>{
    if(!on)return s;
    const mid={x:(xs[i]+xs[i+1])/2,y:(ys[j]+ys[j+1])/2};
    return s+(zones.some(z=>contains(z.outline,unrotate(mid,cos,sin)))?(xs[i+1]-xs[i])*(ys[j+1]-ys[j]):0);
  },0),0): (generalTriangles??[]).reduce((sum,t)=>{
    const mid={x:(t[0].x+t[1].x+t[2].x)/3,y:(t[0].y+t[1].y+t[2].y)/3};
    return sum+(zones.some(z=>contains(z.outline,mid))?Math.abs(polygonArea(t)):0);
  },0);
  if(Math.abs(coveredArea-sourceArea)>Math.max(0.02,sourceArea*0.001))
    return {ok:false,readiness:'unsupported',code:'ZONE_COVERAGE_GAP',issues:[`Zone coverage ${coveredArea.toFixed(3)} differs from footprint ${sourceArea.toFixed(3)} m²`],
      zones:[],joints:[],sourceArea,coveredArea,orientationDegrees:0,discontinuitySamples:0};
  const joints:RoofJointV30C[]=[];
  for(let i=0;i<zones.length;i++)for(let j=i+1;j<zones.length;j++){
    if(!intersectConvexV30C(zones[i].outline,zones[j].outline).length)continue;
    for(const f of zones[i].roofFaces)for(const g of zones[j].roofFaces){
      const intersection=intersectRoofPlanesV30C(f,g);if(!intersection)continue;
      const {start,end}=intersection,center={x:(start.x+end.x)/2,y:(start.y+end.y)/2};
      // Exclude coincident faces and zero-length or duplicate edges.
      if(Math.abs(height(f,center)-height(g,center))>0.001)continue;
      const id=[key(start),key(end)].sort().join('~');
      if(joints.some(e=>e.zoneA===zones[i].id&&e.zoneB===zones[j].id&&[key(e.start),key(e.end)].sort().join('~')===id))continue;
      joints.push({zoneA:zones[i].id,zoneB:zones[j].id,kind:'valley-candidate',start,end,
        levelStart:height(f,start),levelEnd:height(f,end)});
    }
  }
  // Test one-sided zone boundaries: a roof which disappears at a zone edge
  // while standing higher than the next zone is an unclosed, stepped roof.
  // This must be explicitly modeled with wall closure before activation.
  let discontinuitySamples=0;
  for(const zone of zones)for(let i=0;i<zone.outline.length;i++){
    const a=zone.outline[i],b=zone.outline[(i+1)%zone.outline.length],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);
    if(L<EPS)continue;
    const nx=-dy/L,ny=dx/L;
    for(const t of [0.25,0.5,0.75]){
      const p={x:a.x+dx*t,y:a.y+dy*t};
      // ignore original building boundary (no roof on its exterior)
      const inA={x:p.x+nx*0.005,y:p.y+ny*0.005},inB={x:p.x-nx*0.005,y:p.y-ny*0.005};
      if(!contains(P,inA)||!contains(P,inB))continue;
      const za=heightAt(zones,inA),zb=heightAt(zones,inB);
      if(za===null||zb===null||Math.abs(za-zb)>0.025)discontinuitySamples++;
    }
  }
  if(discontinuitySamples)issues.push(`${discontinuitySamples} sample(s) have a stepped/unresolved roof-zone boundary; wall closure needed`);
  // Roof eaves are deliberately set to zero overhang in V30C; overhangs MUST
  // be applied to a joined assembly rather than each interior zone separately.
  if(input.overhangMeters>0)issues.push('Shared roof overhang not yet reconstructed around the exterior union boundary');
  const readiness=issues.length?'needs-junction-solver':'intersection-ready';
  return {ok:true,readiness,issues,zones,joints,sourceArea,coveredArea,
    orientationDegrees:Math.atan2(sin,cos)*180/Math.PI,discontinuitySamples};
}
