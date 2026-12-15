// TECHUVO_CONSTRUCTION_FIRST_ROOF_V34
// Architectural roof SUPPORT intent derived from wall topology, not template names.
// NOTE: these are geometric support candidates, not load-bearing construction specifications.
// Do not mutate original plans. No lower-roof/upper-story flashing is claimed.
import type { FloorPlan, Point2D } from '../../types/architecture';
import { compileBuildingTopologyV30A } from './buildingTopologyV30A';
import { roofAxisV33, gablePlanesV33 } from './roofStyleConformerV33';
import { offsetRoofContourV30F, upperFootprintOverlapsV30F } from './roofEaveAssemblyV30F';

export type ConstructionStyleV34 = 'gable'|'shed'|'hip'|'flat';
export type RoofSupportIssueV34 = 'INVALID_TOPOLOGY'|'INVALID_ROOF'|'UPPER_STORY_JUNCTION'|
  'CONCAVE_SUPPORT_REQUIRES_ZONING'|'HIGH_WALL_REQUIRED'|'DEGENERATE_AXIS'|'OVERHANG_INVALID';
export type RoofSupportMassV34 = {
  id:string; levelId:string; style:ConstructionStyleV34; eaveHeight:number;
  supportSpan:number; requiredRise:number; ridgeAzimuthDegrees:number;
  suggestedPitchDegrees:number; highWallElevation:number; supportPanels:number;
  supportTriangles:number; status:'proposal'|'needs-review'|'blocked';
  reason?:RoofSupportIssueV34; description:string;
  // Each consecutive 9 values describe one triangle, in Three.js x/y/z metres.
  positions:number[];
};
export type RoofConstructionReportV34 = {safe:boolean;masses:RoofSupportMassV34[];issues:string[];version:'V34'};
const EPS=1e-6;
const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
const dot=(a:Point2D,b:Point2D)=>a.x*b.x+a.y*b.y;
const area=(p:readonly Point2D[])=>p.reduce((v,a,i)=>v+a.x*p[(i+1)%p.length].y-a.y*p[(i+1)%p.length].x,0)/2;
const convex=(p:readonly Point2D[])=>{
 if(p.length<3)return false;
 let sign=0;
 for(let i=0;i<p.length;i++){
   const t=cross(p[i],p[(i+1)%p.length],p[(i+2)%p.length]);
   if(Math.abs(t)<EPS)continue;
   if(sign&&sign*t<-EPS)return false;
   sign=Math.sign(t);
 }
 return sign!==0;
};
function triangle(out:number[],a:readonly number[],b:readonly number[],c:readonly number[]){
  for(const p of [a,b,c])out.push(p[0],p[1],p[2]);
}
function wallPanel(out:number[],a:Point2D,b:Point2D,base:number,ha:number,hb:number):boolean{
  const ya=Math.max(base,ha),yb=Math.max(base,hb);
  if(Math.max(ya,yb)-base<EPS)return false;
  const va=[a.x,base,a.y],vb=[b.x,base,b.y],ta=[a.x,ya,a.y],tb=[b.x,yb,b.y];
  triangle(out,va,vb,tb);
  triangle(out,va,tb,ta);
  return true;
}
export function analyzeRoofConstructionV34(plan:FloorPlan, opts:{maxAutomaticShedRise?:number}={}):RoofConstructionReportV34{
 const result:RoofConstructionReportV34={safe:false,masses:[],issues:[],version:'V34'};
 const topo=compileBuildingTopologyV30A(plan);
 if(!topo.safeToCompileRoof){result.issues.push(...topo.issues.filter(i=>i.severity==='error').map(i=>i.description));
   if(!result.issues.length)result.issues.push('No enclosed roofable masses found; draw and close the exterior walls.');
   return result;}
 const style=plan.roof?.style??'gable',pitch=plan.roof?.pitch??25,overhang=plan.roof?.overhang??0.5;
 const maxRise=opts.maxAutomaticShedRise??4;
 if(!Number.isFinite(pitch)||pitch<0||pitch>60||!Number.isFinite(overhang)||overhang<0||overhang>2||!Number.isFinite(maxRise)||maxRise<=0){
   result.issues.push('Roof pitch, overhang or automatic wall-rise limit is invalid');return result;
 }
 const direction=plan.roof?.ridgeDirection==='x'?'x':plan.roof?.ridgeDirection==='z'?'y':'auto';
 for(const level of topo.levels){
   for(const ring of level.boundaries.filter(b=>b.kind==='outer')){
     const id=`${level.id}:${ring.id}`;
     const blocked=(reason:RoofSupportIssueV34,description:string):RoofSupportMassV34=>({id,levelId:level.id,style,
       eaveHeight:level.elevation+level.height,supportSpan:0,requiredRise:0,ridgeAzimuthDegrees:0,
       suggestedPitchDegrees:0,highWallElevation:level.elevation+level.height,
       supportPanels:0,supportTriangles:0,positions:[],status:'blocked',reason,description});
     const upper=topo.levels.filter(l=>l.elevation>level.elevation+0.01)
       .flatMap(l=>l.boundaries.filter(b=>b.kind==='outer').map(b=>b.points));
     if(!level.readyForRoof){result.masses.push(blocked('INVALID_TOPOLOGY','This level has invalid wall topology'));continue;}
     if(upper.some(p=>upperFootprintOverlapsV30F(ring.points,p))){
       result.masses.push(blocked('UPPER_STORY_JUNCTION','An upper-story wall intersects this roof mass: roof-to-wall flashing and exposed lower-roof segments require a joined-volume solver'));
       continue;
     }
     if(!convex(ring.points)){
       result.masses.push(blocked('CONCAVE_SUPPORT_REQUIRES_ZONING','Concave building masses require joined roof sections and valleys; do not stretch one gable/shed over the entire outline'));
       continue;
     }
     const eaves=offsetRoofContourV30F(ring.points,overhang);
     if(!eaves.ok){result.masses.push(blocked('OVERHANG_INVALID',eaves.reason??'Overhang contour cannot be constructed safely'));continue;}
     const eaveHeight=level.elevation+level.height;
     const ax=roofAxisV33(eaves.eaveContour,direction);
     if(!ax){result.masses.push(blocked('DEGENERATE_AXIS','Could not find a stable direction from roof-supporting exterior walls'));continue;}
     const slope=Math.tan(pitch*Math.PI/180);
     const rise=style==='flat'?0:style==='gable'?ax.span*slope/2:ax.span*slope;
     const pitchLimit=Math.atan2(maxRise,ax.span)*180/Math.PI;
     if(style==='shed'&&rise>maxRise+EPS){
       const x=blocked('HIGH_WALL_REQUIRED',`A ${pitch.toFixed(1)}° Shed across ${ax.span.toFixed(2)} m requires ${rise.toFixed(2)} m extra high-wall rise. Reduce pitch, split the roof into independently supported sections, or explicitly design the high wall.`);
       x.supportSpan=ax.span;x.requiredRise=rise;x.highWallElevation=eaveHeight+rise;
       x.suggestedPitchDegrees=pitchLimit;x.ridgeAzimuthDegrees=Math.atan2(ax.u.y,ax.u.x)*180/Math.PI;
       result.masses.push(x);continue;
     }
     const g=style==='gable'?gablePlanesV33(eaves.eaveContour,pitch,eaveHeight,direction):null;
     if(style==='gable'&&!g){result.masses.push(blocked('DEGENERATE_AXIS','Could not form a paired ridge and two Gable roof planes'));continue;}
     const heightAt=(p:Point2D)=>{
       if(style==='flat'||style==='hip')return eaveHeight;
       if(style==='gable')return Math.min(...g!.planes.map(t=>t.a*p.x+t.b*p.y+t.c));
       return eaveHeight+slope*(dot(ax.n,p)-ax.min);
     };
     const pts=area(ring.points)>0?ring.points:[...ring.points].reverse();
     const positions:number[]=[];let panels=0;
     for(let i=0;i<pts.length;i++){
       const a=pts[i],b=pts[(i+1)%pts.length];
       if(style==='gable'){
         // Split a gable-end edge at the ridge where the height function changes slope.
         const d0=dot(ax.n,a)-(ax.min+ax.max)/2;
         const d1=dot(ax.n,b)-(ax.min+ax.max)/2;
         if(d0*d1<-EPS){
           const t=d0/(d0-d1),mid={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
           if(wallPanel(positions,a,mid,eaveHeight,heightAt(a),heightAt(mid)))panels++;
           if(wallPanel(positions,mid,b,eaveHeight,heightAt(mid),heightAt(b)))panels++;
           continue;
         }
       }
       if(wallPanel(positions,a,b,eaveHeight,heightAt(a),heightAt(b)))panels++;
     }
     if(!positions.every(Number.isFinite)){result.masses.push(blocked('INVALID_ROOF','Support geometry has non-finite coordinates'));continue;}
     result.masses.push({id,levelId:level.id,style,eaveHeight,supportSpan:ax.span,requiredRise:rise,
       ridgeAzimuthDegrees:Math.atan2(ax.u.y,ax.u.x)*180/Math.PI,suggestedPitchDegrees:pitchLimit,
       highWallElevation:eaveHeight+rise,positions,supportPanels:panels,supportTriangles:positions.length/9,
       status:style==='gable'||style==='shed'?'needs-review':'proposal',
       description:style==='gable'?'Gable end-wall infill candidate calculated from paired roof planes. Ridge and valley flashing still require 3D inspection.':
         style==='shed'?'Shed high-wall infill candidate. Wall supports are visual proposals, not saved wall/framing members.':
         'Roof style requires no Gable/Shed infill in this stage.'});
   }
 }
 if(!result.masses.length)result.issues.push('No enclosed roofable masses found; draw and close the exterior walls before assigning a roof.');
 if(result.masses.some(m=>m.status==='blocked'))result.issues.push(...result.masses.filter(m=>m.status==='blocked').map(m=>`${m.id}: ${m.description}`));
 result.safe=result.masses.length>0&&!result.masses.some(m=>m.status==='blocked');
 return result;
}
