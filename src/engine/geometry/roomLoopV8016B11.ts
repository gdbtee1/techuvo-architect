import type {Point2D} from '../../types/architecture';
/** Only cancel exact retraced edges and duplicate vertices. Never snap or repair crossing loops. */
export function sanitizeRoomLoopV8016B11(input:readonly Point2D[]):Point2D[]|null {
 if(input.length<3||!input.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
 const eq=(a:Point2D,b:Point2D)=>a.x===b.x&&a.y===b.y;
 const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 const signed=(p:readonly Point2D[])=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y;},0)/2;
 const original=signed(input); const p=[...input];
 let changed=true;
 while(changed&&p.length>=3){changed=false;
  for(let i=0;i<p.length;i++){
   const n=p.length,a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n];
   if(eq(a,b)){p.splice(i,1);changed=true;break;}
   if(eq(a,c)){p.splice(i,1);changed=true;break;}
  }
 }
 if(p.length<3||Math.abs(original)<=.02||Math.abs(signed(p)-original)>1e-9*Math.max(1,Math.abs(original)))return null;
 const on=(a:Point2D,b:Point2D,c:Point2D)=>cross(a,b,c)===0&&c.x>=Math.min(a.x,b.x)&&c.x<=Math.max(a.x,b.x)&&c.y>=Math.min(a.y,b.y)&&c.y<=Math.max(a.y,b.y);
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length];
  if(eq(a,b)|| (cross(a,b,c)===0&&((b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y))<0))return null;
  for(let j=i+2;j<p.length;j++){
   if(i===0&&j===p.length-1)continue;
   const c=p[j],d=p[(j+1)%p.length];
   if(on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)|| (Math.sign(cross(a,b,c))*Math.sign(cross(a,b,d))<0&&Math.sign(cross(c,d,a))*Math.sign(cross(c,d,b))<0))return null;
  }
 }
 return p;
}
