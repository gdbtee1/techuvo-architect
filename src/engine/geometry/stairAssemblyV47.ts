/** TECHUVO V47 — canonical stair-path geometry.
 * One deterministic source for treads, floor openings, guard edges and editing.
 * Plan coordinates are X/Z in meters (stored as x/y); no template IDs or images.
 */
import type { ArchitecturalStaircase, Point2D } from '../../types/architecture';
export type P47=Point2D;
export type StepV47={center:P47;heading:number;width:number;depth:number;top:number;bottom:number;branch:number;index:number};
export type SideV47={a:P47;b:P47;bottom:number;topA:number;topB:number;side:'left'|'right';branch:number;zone?:'flight'|'landing'};
export type LandingV47={center:P47;heading:number;width:number;length:number;rise:number;outline:P47[]};
export type StairAssemblyV47={steps:StepV47[];sideEdges:SideV47[];floorVoids:P47[][];landings:LandingV47[];risers:number;treadDepth:number;issues:string[];sourceId:string;destinationId:string};
const EPS=1e-7;
const pi=Math.PI;
const d=(a:P47,b:P47)=>Math.hypot(b.x-a.x,b.y-a.y);
const finite=(...values:number[])=>values.every(Number.isFinite);
const lerp=(a:P47,b:P47,t:number):P47=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const rotate=(p:P47,stair:ArchitecturalStaircase):P47=>{
 const a=stair.rotation*pi/180,c=Math.cos(a),s=Math.sin(a);
 return {x:stair.position.x+p.x*c-p.y*s,y:stair.position.y+p.x*s+p.y*c};
};
const rect=(a:P47,b:P47,width:number):P47[]=>{
 const len=d(a,b);if(len<EPS)return [];
 const ux=(b.x-a.x)/len,uy=(b.y-a.y)/len;
 const nx=uy*width/2,ny=-ux*width/2;
 return [{x:a.x-nx,y:a.y-ny},{x:b.x-nx,y:b.y-ny},{x:b.x+nx,y:b.y+ny},{x:a.x+nx,y:a.y+ny}];
};
const polyArea=(points:readonly P47[])=>points.reduce((sum,p,i)=>{
 const q=points[(i+1)%points.length];return sum+p.x*q.y-q.x*p.y;
},0)/2;
const removeDuplicate=(points:P47[])=>points.filter((p,i)=>i===0||d(p,points[i-1])>EPS);
const arc=(radius:number,sweep:number,count:number,clockwise:boolean):P47[]=>{
 const sign=clockwise?-1:1;
 return Array.from({length:count+1},(_,i)=>{
  const theta=-pi/2+sign*sweep*i/count;
  return {x:radius*Math.cos(theta),y:radius*Math.sin(theta)};
 });
};
const bezier=(a:P47,c:P47,b:P47,count:number):P47[]=>Array.from({length:count+1},(_,i)=>{
 const t=i/count,u=1-t;
 return{x:u*u*a.x+2*u*t*c.x+t*t*b.x,y:u*u*a.y+2*u*t*c.y+t*t*b.y};
});
function crosses(a:P47,b:P47,c:P47,d:P47):boolean{
 const orient=(p:P47,q:P47,r:P47)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
 return orient(a,b,c)*orient(a,b,d)<-1e-8&&orient(c,d,a)*orient(c,d,b)<-1e-8;
}
function selfIntersects(points:readonly P47[]):boolean{
 for(let i=0;i+1<points.length;i++)for(let j=i+2;j+1<points.length;j++){
  if(crosses(points[i],points[i+1],points[j],points[j+1]))return true;
 }
 return false;
}
function paths(stair:ArchitecturalStaircase):P47[][]{
 const W=stair.width,L=stair.length;
 switch(stair.type){
 case 'straight':return [[{x:0,y:-L/2},{x:0,y:L/2}]];
 case 'l-shaped':return [[{x:-L/3,y:-L/2},{x:-L/3,y:L/4},{x:L/3,y:L/4}]];
 case 'u-shaped':{
  const half=(W+0.18)/2;
  return [[{x:-half,y:-L/2},{x:-half,y:L/2},{x:half,y:L/2},{x:half,y:-L/2}]];
 }
 case 'curved':return [arc(stair.shape?.curveRadius??Math.max(W+1,2.1),stair.shape?.sweepAngle??pi/2,20,stair.shape?.clockwise??false)];
 case 'spiral':return [arc(stair.shape?.curveRadius??Math.max(W/2+0.45,1.15),stair.shape?.sweepAngle??2*pi,36,stair.shape?.clockwise??false)];
 case 'bifurcated':{
  const half=Math.max((stair.shape?.branchSeparation??(W*2.7))/2,W+0.15);
  const wing=Math.max(stair.shape?.branchWidth??W,W);
  // A small separating gap prevents the two inner railings from occupying
  // the same volume where the branches meet the shared upper gallery.
  const exitHalf=wing/2+0.12;
  return [
   bezier({x:-half,y:-L/2},{x:-half*1.35,y:0},{x:-exitHalf,y:L/2},20),
   bezier({x:half,y:-L/2},{x:half*1.35,y:0},{x:exitHalf,y:L/2},20),
  ];
 }
 case 'custom':return [stair.shape?.pathPoints?.map(p=>({...p}))??[]];
 default:return [];
 }
}
function along(points:readonly P47[],distance:number):{p:P47;dir:P47}{
 let remain=distance;
 for(let i=1;i<points.length;i++){
  const len=d(points[i-1],points[i]);
  if(len<EPS)continue;
  if(remain<=len||i===points.length-1)return {p:lerp(points[i-1],points[i],Math.max(0,Math.min(1,remain/len))),dir:{x:(points[i].x-points[i-1].x)/len,y:(points[i].y-points[i-1].y)/len}};
  remain-=len;
 }
 return {p:points.at(-1)??{x:0,y:0},dir:{x:0,y:1}};
}
/** Raised stair soles, concave L/U paths, curved paths and two mirrored branches.
 * Each void is convex, and the slab engine subtracts their UNION sequentially.
 * Upper landing polygons deliberately do NOT get subtracted from the upper slab.
 */
export function compileStairAssemblyV47(stair:ArchitecturalStaircase,rise=stair.totalRise,clearance=0.11):StairAssemblyV47{
 const issues:string[]=[],steps:StepV47[]=[],sideEdges:SideV47[]=[],floorVoids:P47[][]=[],landings:LandingV47[]=[];
 const empty=():StairAssemblyV47=>({steps,sideEdges,floorVoids,landings,risers:0,treadDepth:0,issues,sourceId:stair.sourceLevelId,destinationId:stair.destinationLevelId});
 if(!finite(stair.position.x,stair.position.y,stair.rotation,stair.width,stair.length,rise,clearance)||stair.width<0.85||stair.width>5.5||stair.length<1.8||stair.length>55||rise<=0||rise>8||clearance<0||clearance>0.3){issues.push('INVALID_STAIR_DIMENSIONS');return empty();}
 const branches=paths(stair);
 if(!branches.length){issues.push('NO_STAIR_PATH');return empty();}
 const risers=Math.max(2,Math.ceil(rise/0.18));
 if(rise/risers>0.195){issues.push('RISER_HEIGHT_EXCEEDS_LIMIT');return empty();}
 let minimumTread=Infinity;
 for(let branch=0;branch<branches.length;branch++){
  const pts=removeDuplicate(branches[branch]);
  if(pts.length<2||pts.length>80||pts.some(p=>!finite(p.x,p.y))){issues.push('INVALID_STAIR_PATH');continue;}
  if(selfIntersects(pts)){issues.push('STAIR_PATH_SELF_INTERSECTION');continue;}
  if((stair.type==='curved'||stair.type==='spiral')&&(stair.shape?.sweepAngle??pi/2)>pi*2+EPS){issues.push('STAIR_CURVE_EXCEEDS_ONE_REVOLUTION');continue;}
  const total=pts.slice(1).reduce((sum,p,i)=>sum+d(p,pts[i]),0);
  if(!Number.isFinite(total)||total<EPS){issues.push('COLLAPSED_STAIR_PATH');continue;}
  const treadDepth=total/risers; minimumTread=Math.min(minimumTread,treadDepth);
  if(treadDepth<0.255)issues.push('STAIR_RUN_TOO_SHORT_FOR_RISE');
  if(treadDepth>0.8)issues.push('STAIR_TREAD_TOO_DEEP');
  const width=stair.type==='bifurcated'?(stair.shape?.branchWidth??stair.width):stair.width;
  if(width<0.85||width>5.5){issues.push('INVALID_BRANCH_WIDTH');continue;}
  // For spiral stairs validate clear usable inner-walkline depth, not outer-edge depth.
  if(stair.type==='spiral'){
   const radius=stair.shape?.curveRadius??Math.max(stair.width/2+0.45,1.15);
   if(radius-width/2<0.25||((radius-width/2)*((stair.shape?.sweepAngle??2*pi)/risers))<0.18)
    issues.push('SPIRAL_INNER_TREAD_UNSAFE');
  }
  for(let i=0;i<risers;i++){
   const p0=along(pts,total*i/risers),p1=along(pts,total*(i+1)/risers);
   const center=lerp(p0.p,p1.p,0.5);
   const tangent={x:p1.p.x-p0.p.x,y:p1.p.y-p0.p.y};
   const heading=Math.atan2(tangent.x,tangent.y)+stair.rotation*pi/180;
   steps.push({center:rotate(center,stair),heading,width,depth:Math.max(0.06,d(p0.p,p1.p)-0.006),bottom:0,top:rise*(i+1)/risers,branch,index:i});
  }
  // The opening is a swept, convex decomposition of the entire flight.
  // Curved segments have more samples than straight segments for edge fidelity.
  for(let i=1;i<pts.length;i++){
   if(d(pts[i-1],pts[i])<0.01)continue;
   const poly=rect(pts[i-1],pts[i],width+2*clearance).map(p=>rotate(p,stair));
   if(Math.abs(polyArea(poly))>1e-7)floorVoids.push(poly);
   for(const [side,sgn] of [['left',-1],['right',1]] as const){
    const dx=pts[i].x-pts[i-1].x,dy=pts[i].y-pts[i-1].y,den=Math.hypot(dx,dy);
    const shift={x:dy/den*sgn*(width/2+0.06),y:-dx/den*sgn*(width/2+0.06)};
    const progressBefore=pts.slice(1,i).reduce((sum,p,j)=>sum+d(p,pts[j]),0);
    sideEdges.push({a:rotate({x:pts[i-1].x+shift.x,y:pts[i-1].y+shift.y},stair),b:rotate({x:pts[i].x+shift.x,y:pts[i].y+shift.y},stair),bottom:0,topA:rise*progressBefore/total,topB:rise*(progressBefore+den)/total,side,branch,zone:'flight'});
   }
  }
  // Top landing must be supported by an existing upper-floor slab, never
  // punched out as if it were part of the stair opening.
  const end=along(pts,total),out=stair.landingDepth;
  const landingCenter=rotate({x:end.p.x+end.dir.x*out/2,y:end.p.y+end.dir.y*out/2},stair);
  const a=rotate(end.p,stair),b=rotate({x:end.p.x+end.dir.x*out,y:end.p.y+end.dir.y*out},stair);
  const outline=rect(a,b,width);
  landings.push({center:landingCenter,heading:Math.atan2(b.x-a.x,b.y-a.y),width,length:out,rise,outline});
  // A stairwell does not end at the last tread. Both landing edges continue
  // to the usable second-floor exit. The upper slab remains intact beneath
  // these edge treatments; only the flight owns the floor cut.
  const len=d(a,b);
  if(len>EPS)for(const [side,sgn] of [['left',-1],['right',1]] as const){
   const normal={x:(b.y-a.y)/len*sgn*(width/2+0.06),y:-(b.x-a.x)/len*sgn*(width/2+0.06)};
   sideEdges.push({a:{x:a.x+normal.x,y:a.y+normal.y},
    b:{x:b.x+normal.x,y:b.y+normal.y},bottom:rise,
    topA:rise,topB:rise,side,branch,zone:'landing'});
  }
 }
 if(stair.type==='bifurcated'){
  const a=branches[0].at(-1),b=branches[1].at(-1);
  if(!a||!b||d(a,b)>Math.max(stair.width*1.6,2.8))issues.push('TWIN_STAIR_EXITS_NOT_LINKED');
 }
 if(!floorVoids.length)issues.push('NO_FLOOR_OPENING');
 return {steps,sideEdges,floorVoids,landings,risers,treadDepth:Number.isFinite(minimumTread)?minimumTread:0,issues:[...new Set(issues)],sourceId:stair.sourceLevelId,destinationId:stair.destinationLevelId};
}
