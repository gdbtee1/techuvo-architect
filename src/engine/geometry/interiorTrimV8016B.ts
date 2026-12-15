import type {Wall,Point2D} from '../../types/architecture';
import type {PlanarRoom} from './planarRooms';
const cross=(a:Point2D,b:Point2D)=>a.x*b.y-a.y*b.x;
function inside(p:Point2D,poly:Point2D[]){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;}return hit;}
/** Clip a straight wall's trim probe to enclosed room intervals. No exterior fallback. */
export function interiorTrimRunsV8016B(w:Wall,side:number,rooms:readonly PlanarRoom[],runs:readonly [number,number][]):[number,number][]{
 const dx=w.end.x-w.start.x,dy=w.end.y-w.start.y,len=Math.hypot(dx,dy);
 if(w.curveControl||!Number.isFinite(len)||len<.2)return [];
 const d={x:dx/len,y:dy/len},offset=side*(w.thickness/2+.025),p={x:w.start.x-d.y*offset,y:w.start.y+d.x*offset};
 const cuts=[0,len];
 for(const r of rooms)for(let i=0;i<r.points.length;i++){const a=r.points[i],b=r.points[(i+1)%r.points.length],e={x:b.x-a.x,y:b.y-a.y},q={x:a.x-p.x,y:a.y-p.y},den=cross(d,e);if(Math.abs(den)<1e-9)continue;const t=cross(q,e)/den,u=cross(q,d)/den;if(t>0&&t<len&&u>=-1e-9&&u<=1+1e-9)cuts.push(t);}
 cuts.sort((a,b)=>a-b);const out:[number,number][]=[];
 for(let i=1;i<cuts.length;i++){const a=cuts[i-1],b=cuts[i],m=(a+b)/2;if(b-a<1e-7||rooms.filter(r=>inside({x:p.x+d.x*m,y:p.y+d.y*m},r.points)).length!==1)continue;for(const [s,e] of runs){const lo=Math.max(a,s),hi=Math.min(b,e);if(hi-lo<.001)continue;const prev=out[out.length-1];if(prev&&Math.abs(prev[1]-lo)<1e-7)prev[1]=hi;else out.push([lo,hi]);}}
 return out;
}
