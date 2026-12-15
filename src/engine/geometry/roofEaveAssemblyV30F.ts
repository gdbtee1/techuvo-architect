// TECHUVO_SHARED_EAVE_CANDIDATE_V30F
// Geometry-only candidate. No live renderer/ceilings/physics integration.
// Constructs ONE expanded outer contour for the whole roof mass, never one
// overhang per joined zone; validates the closed shell via V30E.
import {buildRoofEnclosureV30E, type RoofEnclosureResultV30E} from './roofEnclosureV30E';
import type {P30C, RoofZoneInputV30C} from './roofZoneGraphV30C';
import type {JoinedRoofResultV30D} from './roofJoinedAssemblyV30D';

export type EaveFailureV30F = 'INVALID_FOOTPRINT'|'INVALID_OVERHANG'|'UNSAFE_MITER'|
  'OFFSET_SELF_INTERSECTION'|'OFFSET_CROSSES_WALL'|'UPPER_STORY_PENDING'|
  'ROOF_SHELL_UNSUPPORTED'|'COURTYARD_PENDING';
export type EaveContourResultV30F = {
  ok:boolean;code?:EaveFailureV30F;reason?:string;
  wallContour:P30C[];eaveContour:P30C[];
  footprintArea:number;eaveArea:number;soffitArea:number;
  wallPerimeter:number;eavePerimeter:number;
  bridgedMicroNotches?:boolean;bridgedArea?:number;
};
export type EaveShellResultV30F = {
  ok:boolean;renderReady:false;code?:EaveFailureV30F|string;issues:string[];
  eave:EaveContourResultV30F;shell:RoofEnclosureResultV30E|null;
  upperStoryIntrusions:number;
  // Keep enclosure, rendering, ceiling and material ownership explicit.
  wallsClipped:false;ceilingsSynchronized:false;liveRoofActive:false;
};
const EPS=1e-8, TOL=1e-6;
const finite=(p:P30C)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<10000&&Math.abs(p.y)<10000;
const sub=(a:P30C,b:P30C)=>({x:a.x-b.x,y:a.y-b.y});
const cross=(a:P30C,b:P30C)=>a.x*b.y-a.y*b.x;
const dot=(a:P30C,b:P30C)=>a.x*b.x+a.y*b.y;
const len=(a:P30C,b:P30C)=>Math.hypot(a.x-b.x,a.y-b.y);
const signedArea=(poly:P30C[])=>poly.reduce((s,p,i)=>s+cross(p,poly[(i+1)%poly.length]),0)/2;
const perimeter=(poly:P30C[])=>poly.reduce((s,p,i)=>s+len(p,poly[(i+1)%poly.length]),0);
const onSegment=(p:P30C,a:P30C,b:P30C,tol=TOL)=>{
  const d=sub(b,a),L=Math.hypot(d.x,d.y);if(L<EPS)return len(p,a)<tol;
  const q=sub(p,a);return Math.abs(cross(d,q))/L<=tol&&dot(q,d)>=-tol*L&&dot(sub(p,b),d)<=tol*L;
};
function segmentsMeet(a:P30C,b:P30C,c:P30C,d:P30C,allowTouch=false):boolean{
  const r=sub(b,a),s=sub(d,c),q=sub(c,a),det=cross(r,s);
  if(Math.abs(det)<EPS){
    if(Math.abs(cross(q,r))>TOL*Math.hypot(r.x,r.y))return false;
    // Non-adjacent collinear edges sharing an interior interval are invalid.
    const rr=dot(r,r);if(rr<EPS)return true;
    const t0=dot(q,r)/rr,t1=dot(sub(d,a),r)/rr;
    const lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(1,Math.max(t0,t1));
    return allowTouch?hi>lo+TOL:hi>=lo-TOL;
  }
  const t=cross(q,s)/det,u=cross(q,r)/det;
  return allowTouch?t>TOL&&t<1-TOL&&u>TOL&&u<1-TOL:
    t>=-TOL&&t<=1+TOL&&u>=-TOL&&u<=1+TOL;
}
function crossesSelf(poly:P30C[]):boolean{
  for(let i=0;i<poly.length;i++)for(let j=i+1;j<poly.length;j++){
    if(j===i+1||(i===0&&j===poly.length-1))continue;
    if(segmentsMeet(poly[i],poly[(i+1)%poly.length],poly[j],poly[(j+1)%poly.length]))return true;
  }return false;
}
function insideOrOn(p:P30C,poly:P30C[]):boolean{
  for(let i=0;i<poly.length;i++)if(onSegment(p,poly[i],poly[(i+1)%poly.length]))return true;
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }return inside;
}
export function upperFootprintOverlapsV30F(a:P30C[],b:P30C[]):boolean{
  if(a.length<3||b.length<3||a.some(p=>!finite(p))||b.some(p=>!finite(p)))return true;
  // Touching is conservatively treated as a junction requiring upper-story QA.
  if(a.some(p=>insideOrOn(p,b))||b.some(p=>insideOrOn(p,a)))return true;
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)
    if(segmentsMeet(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))return true;
  return false;
}
function invalid(code:EaveFailureV30F,reason:string,wall:P30C[]=[]):EaveContourResultV30F{
  return {ok:false,code,reason,wallContour:wall,eaveContour:[],footprintArea:0,eaveArea:0,
    soffitArea:0,wallPerimeter:0,eavePerimeter:0};
}
/**
 * Offsets the WHOLE outer wall contour in meters. Pure, template-independent.
 * Rejects ambiguous/self-crossing offsets, sharp miter blowups, or an offset
 * that no longer contains the original walls. Does NOT resolve courtyard roofs.
 */
export function offsetRoofContourV30F(input:P30C[],distance:number):EaveContourResultV30F{
  if(!Number.isFinite(distance)||distance<0||distance>2)
    return invalid('INVALID_OVERHANG','Overhang must be between 0 and 2 meters');
  if(!Array.isArray(input)||input.length<3||input.length>150||input.some(p=>!finite(p)))
    return invalid('INVALID_FOOTPRINT','Expected 3-150 finite wall-boundary points');
  let wall=input.map(p=>({...p}));
  if(len(wall[0],wall[wall.length-1])<=TOL)wall.pop();
  // Remove collinear points so adjacent shifted lines remain well-defined.
  let modified=true;
  while(modified&&wall.length>3){modified=false;
    for(let i=0;i<wall.length;i++){
      const prev=wall[(i+wall.length-1)%wall.length],p=wall[i],next=wall[(i+1)%wall.length];
      const a=sub(p,prev),b=sub(next,p);
      if(len(prev,p)<TOL||len(p,next)<TOL||
         (Math.abs(cross(a,b))<=1e-9*Math.max(1,Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y))&&dot(a,b)>=0)){
        wall.splice(i,1);modified=true;break;
      }
    }
  }
  if(wall.length<3||Math.abs(signedArea(wall))<0.01||crossesSelf(wall)||perimeter(wall)>1e5)
    return invalid('INVALID_FOOTPRINT','Degenerate/self-intersecting or overlarge wall contour');
  if(signedArea(wall)<0)wall=wall.reverse();
  const footprintArea=signedArea(wall),wallPerimeter=perimeter(wall);
  if(distance===0)return {ok:true,wallContour:wall,eaveContour:wall.map(p=>({...p})),
    footprintArea,eaveArea:footprintArea,soffitArea:0,wallPerimeter,eavePerimeter:wallPerimeter};
  const eave:P30C[]=[];
  for(let i=0;i<wall.length;i++){
    const prev=wall[(i+wall.length-1)%wall.length],at=wall[i],next=wall[(i+1)%wall.length];
    const ePrev=sub(at,prev),eNext=sub(next,at);
    const lp=Math.hypot(ePrev.x,ePrev.y),ln=Math.hypot(eNext.x,eNext.y);
    if(lp<EPS||ln<EPS)return invalid('INVALID_FOOTPRINT','Zero-length wall edge',wall);
    const np={x:ePrev.y/lp,y:-ePrev.x/lp},nn={x:eNext.y/ln,y:-eNext.x/ln};
    const a={x:at.x+np.x*distance,y:at.y+np.y*distance};
    const b={x:at.x+nn.x*distance,y:at.y+nn.y*distance};
    const det=cross(ePrev,eNext);
    if(Math.abs(det)<EPS*Math.max(1,lp*ln))
      return invalid('UNSAFE_MITER','Adjacent edge offset is parallel or too acute',wall);
    const shift=sub(b,a),t=cross(shift,eNext)/det;
    const q={x:a.x+t*ePrev.x,y:a.y+t*ePrev.y};
    if(!finite(q)||len(q,at)>Math.max(0.05,8*distance+0.0001))
      return invalid('UNSAFE_MITER','Offset join exceeds safe miter length',wall);
    eave.push(q);
  }
  if(crossesSelf(eave)||eave.some((p,i)=>len(p,eave[(i+1)%eave.length])<1e-4)){
    // V30G: bridge MICRO-RECESSES only when the wall-derived mass is already
    // >=99.5% convex. For a genuinely concave L/U/H building, NEVER fill the
    // courtyards or shorten its footprint. This deliberately leaves those
    // cases invalid until a proper robust polygon offset can be computed.
    // A tiny notch narrower than the eave (e.g. a 1.4 m decorative bay) can
    // self-overlap at a miter even though the building is nearly rectangular.
    const pts=[...wall].sort((a,b)=>a.x-b.x||a.y-b.y);
    const half=(items:P30C[])=>{const out:P30C[]=[];
      for(const p of items){while(out.length>=2&&cross(sub(out[out.length-1],out[out.length-2]),
        sub(p,out[out.length-1]))<=EPS)out.pop();out.push(p);}return out;
    };
    const hull=[...half(pts).slice(0,-1),...half([...pts].reverse()).slice(0,-1)];
    const hullArea=signedArea(hull),notchArea=hullArea-footprintArea;
    if(hull.length>=3&&notchArea>=-0.0001&&notchArea<=Math.max(0.005,footprintArea*0.005)){
      const safe=offsetRoofContourV30F(hull,distance);
      if(safe.ok&&wall.every(point=>insideOrOn(point,safe.eaveContour))){
        return {...safe,wallContour:wall,footprintArea,wallPerimeter,
          soffitArea:safe.eaveArea-footprintArea,
          bridgedMicroNotches:true,bridgedArea:Math.max(0,notchArea)};
      }
    }
    return invalid('OFFSET_SELF_INTERSECTION','Expanded eave contour intersects itself; substantial concavity cannot be bridged',wall);
  }
  const eaveArea=signedArea(eave);
  if(eaveArea<=footprintArea+Math.max(1e-5,distance*wallPerimeter*0.05)||
     wall.some((p,i)=>!insideOrOn(p,eave)||!insideOrOn({x:(p.x+wall[(i+1)%wall.length].x)/2,
       y:(p.y+wall[(i+1)%wall.length].y)/2},eave)))
    return invalid('OFFSET_CROSSES_WALL','Eave offset does not contain the original walls',wall);
  return {ok:true,wallContour:wall,eaveContour:eave,footprintArea,eaveArea,
    soffitArea:eaveArea-footprintArea,wallPerimeter,eavePerimeter:perimeter(eave)};
}
/**
 * Conservative roof-envelope stage. Re-solves all roof planes on the shared
 * extended outer contour and closes a V30E shell. This is not the final exact
 * eave extension of an existing ridge: ridge locations may change; the wall
 * connection, soffit material region and Explore ceilings are not finished.
 */
export function buildOverhungRoofEnclosureV30F(
  input:RoofZoneInputV30C,options:{thicknessMeters?:number;upperStoryFootprints?:P30C[][];
    clipUpperStoriesV30G?:boolean;clipCourtyardVoidsV31?:boolean;joinedRoofV41?:JoinedRoofResultV30D}={}
):EaveShellResultV30F{
  const eave=offsetRoofContourV30F(input?.outer,input?.overhangMeters);
  const failure=(code:EaveFailureV30F|string,message:string,intrusions=0):EaveShellResultV30F=>({
    ok:false,renderReady:false,code,issues:[message],eave,shell:null,upperStoryIntrusions:intrusions,
    wallsClipped:false,ceilingsSynchronized:false,liveRoofActive:false,
  });
  if(!eave.ok)return failure(eave.code??'INVALID_FOOTPRINT',eave.reason??'Invalid eave offset');
  if(input.holes?.length&&!options.clipCourtyardVoidsV31)
    return failure('COURTYARD_PENDING','Courtyard roof and parapet flashing are not yet supported');
  const upper=options.upperStoryFootprints??[];
  const overlaps=upper.filter(p=>upperFootprintOverlapsV30F(eave.eaveContour,p)).length;
  if(overlaps&&!options.clipUpperStoriesV30G)
    return failure('UPPER_STORY_PENDING',`${overlaps} upper-story footprint(s) intersect the roof eave envelope; require step flashing and exposed-zone clipping`,overlaps);
  const shell=buildRoofEnclosureV30E({...input,outer:eave.eaveContour,overhangMeters:0},
    {thicknessMeters:options.thicknessMeters,joinedRoofV41:options.joinedRoofV41,
      upperStoryFootprints:overlaps?upper:[],clipUpperStoriesV30G:options.clipUpperStoriesV30G,
      courtyardHolesV31:input.holes??[],clipCourtyardVoidsV31:options.clipCourtyardVoidsV31});
  if(!shell.ok)return {...failure('ROOF_SHELL_UNSUPPORTED',shell.code??'V30E could not form a closed roof shell'),shell};
  // With upper exposure, cutouts deliberately reduce the roof's projected area.
  const cuts=overlaps>0||(options.clipCourtyardVoidsV31&&!!input.holes?.length);
  if(shell.topArea>eave.eaveArea+Math.max(0.005,eave.eaveArea*0.0001)||
      (!cuts&&Math.abs(shell.topArea-eave.eaveArea)>Math.max(0.005,eave.eaveArea*0.0001)))
    return {...failure('ROOF_SHELL_UNSUPPORTED','Roof shell coverage does not match exposed eave contour'),shell};
  return {ok:true,renderReady:false,
    issues:[...(overlaps?['Upper-story opening is topologically closed but roof-to-wall flashing and ceiling parity remain unverified']:[]),
      ...(input.holes?.length?['Courtyard void is topologically cut but drainage, parapet flashing and interior ceiling parity remain unverified']:[])],
    eave,shell,upperStoryIntrusions:overlaps,
    wallsClipped:false,ceilingsSynchronized:false,liveRoofActive:false};
}
