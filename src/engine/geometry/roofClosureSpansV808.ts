/** V80.8: deterministic boundary clipping for V20 roof-wall infill.
 * Splits a physical facade at EXACT upper-story footprint intersections,
 * instead of dropping entire sampled panels if one point is upstairs.
 * This helper does not create any speculative roof geometry.
 */
export type RoofClosurePointV808={x:number;y:number};
export type RoofClosureSpanV808={a:RoofClosurePointV808;b:RoofClosurePointV808;coveredByUpperStory:boolean};
const EPS=1e-8;
const lerp=(a:RoofClosurePointV808,b:RoofClosurePointV808,t:number):RoofClosurePointV808=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const cross=(x:number,y:number,u:number,v:number)=>x*v-y*u;
const dot=(x:number,y:number,u:number,v:number)=>x*u+y*v;
const inside=(p:RoofClosurePointV808,poly:readonly RoofClosurePointV808[])=>{
  let on=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j],dx=b.x-a.x,dy=b.y-a.y,L2=dx*dx+dy*dy;
    if(L2>EPS){const t=Math.max(0,Math.min(1,dot(p.x-a.x,p.y-a.y,dx,dy)/L2));
      if(Math.hypot(a.x+t*dx-p.x,a.y+t*dy-p.y)<1e-7)on=true;}
  }
  if(on)return true;
  let result=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)result=!result;
  }
  return result;
};
/** `inwardUnit` is determined from the current level's enclosed rooms.
 * A co-linear upper wall should suppress the lower roof immediately INSIDE
 * the wall, but an adjacent upper volume OUTSIDE the wall should not.
 * Returns null instead of approximating when a safety limit is exceeded.
 */
export function splitFacadeAtUpperFootprintsV808(
  a:RoofClosurePointV808,b:RoofClosurePointV808,
  upper:readonly (readonly RoofClosurePointV808[])[],
  inwardUnit:RoofClosurePointV808,
):RoofClosureSpanV808[]|null{
  const dx=b.x-a.x,dy=b.y-a.y,L2=dx*dx+dy*dy;
  if(!Number.isFinite(L2)||L2<1e-8||!Number.isFinite(inwardUnit.x)||!Number.isFinite(inwardUnit.y))return null;
  if(upper.length>400||upper.some(p=>p.length>600||p.some(q=>!Number.isFinite(q.x)||!Number.isFinite(q.y))))return null;
  const cuts=[0,1];let count=0;
  for(const poly of upper){
    for(let i=0;i<poly.length;i++){
      if(++count>4000)return null;
      const c=poly[i],d=poly[(i+1)%poly.length],ex=d.x-c.x,ey=d.y-c.y;
      const cx=c.x-a.x,cy=c.y-a.y,den=cross(dx,dy,ex,ey);
      if(Math.abs(den)>EPS){
        const t=cross(cx,cy,ex,ey)/den,u=cross(cx,cy,dx,dy)/den;
        if(t>EPS&&t<1-EPS&&u>=-EPS&&u<=1+EPS)cuts.push(t);
      }else if(Math.abs(cross(cx,cy,dx,dy))<=1e-7*Math.sqrt(L2)){
        // Shared collinear wall: a partial overlap still needs exact cut points.
        for(const p of [c,d]){
          const t=dot(p.x-a.x,p.y-a.y,dx,dy)/L2;
          if(t>EPS&&t<1-EPS)cuts.push(t);
        }
      }
      if(cuts.length>500)return null;
    }
  }
  cuts.sort((x,y)=>x-y);
  const ts=cuts.filter((t,i)=>i===0||t-cuts[i-1]>1e-7);
  const spans:RoofClosureSpanV808[]=[];
  for(let i=0;i<ts.length-1;i++){
    const start=ts[i],end=ts[i+1];
    if((end-start)*Math.sqrt(L2)<1e-4)continue;
    const midpoint=lerp(a,b,(start+end)/2);
    const probe={x:midpoint.x+.025*inwardUnit.x,y:midpoint.y+.025*inwardUnit.y};
    spans.push({a:lerp(a,b,start),b:lerp(a,b,end),coveredByUpperStory:upper.some(poly=>inside(probe,poly))});
  }
  return spans;
}
