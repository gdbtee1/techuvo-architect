import type {Wall,Opening,Point2D,ArchitecturalSpace} from '../../types/architecture';
import {wallArcSegments} from './curvedWall';
import {subtractConvexFloorVoidsV24,type TriangleV24} from './convexFloorVoidV24';
export function finishUsesWallFacesV8016B5(space:ArchitecturalSpace):boolean {
 return (space.kind==='interior'||space.kind==='garage')&&!space.id.startsWith('manual-slab-');
}
/** Wall solids at floor height. Door threshold intervals remain finished. */
export function floorWallMasksV8016B5(walls:readonly Wall[],openings:readonly Opening[]):Point2D[][] {
 const result:Point2D[][]=[];
 for(const w of walls){
  if(!Number.isFinite(w.thickness)||w.thickness<=0)continue;
  const doors=openings.filter(o=>o.wallId===w.id&&o.type==='door'&&o.sillHeight<=0.035&&Number.isFinite(o.offset)&&Number.isFinite(o.width)&&o.width>0);
  for(const seg of wallArcSegments(w)){
   const {start,end,from,to,length}=seg;
   const dx=(end.x-start.x)/length,dy=(end.y-start.y)/length,h=w.thickness/2;
   if(![dx,dy,from,to].every(Number.isFinite))continue;
   let intervals=[[from,to]];
   for(const door of doors){const a=door.offset-door.width/2,b=door.offset+door.width/2;intervals=intervals.flatMap(([l,r])=>b<=l||a>=r?[[l,r]]:[[l,Math.max(l,a)],[Math.min(r,b),r]].filter(([u,v])=>v-u>1e-7));}
   for(const [l,r] of intervals){if(r-l<1e-7)continue;const p=(t:number,s:number)=>({x:start.x+dx*(t-from)-dy*h*s,y:start.y+dy*(t-from)+dx*h*s});result.push([p(l,-1),p(r,-1),p(r,1),p(l,1)]);}
  }
 }
 return result;
}
const bounds=(p:readonly Point2D[])=>[Math.min(...p.map(v=>v.x)),Math.min(...p.map(v=>v.y)),Math.max(...p.map(v=>v.x)),Math.max(...p.map(v=>v.y))];
/** Subtract only from already cut structural top triangles. Never adds floor. */
export function clipFloorFinishV8016B5(tris:readonly TriangleV24[],masks:readonly Point2D[][]):TriangleV24[]{
 let current=[...tris];
 for(const mask of masks){const [a,b,c,d]=bounds(mask);current=current.flatMap(t=>{const [x,y,z,w]=bounds(t);return z<=a||x>=c||w<=b||y>=d?[t]:subtractConvexFloorVoidsV24([t],[mask]);});}
 return current;
}
