/** V80.13 — tightly bounded sampling at an ACTUALLY emitted roof facet edge.
 * A sampled 2D wall point can miss the edge of a triangle by a few millimeters
 * due to float32 vertex precision or an inward-probe offset. This routine
 * projects ONLY to a real triangle edge, inside a small physically explicit
 * tolerance. It does not infer absent roof surfaces, extrapolate entire planes,
 * or replace whole-building envelope acceptance.
 */
export type RoofFacetV8013={ax:number;az:number;ay:number;bx:number;bz:number;by:number;cx:number;cz:number;cy:number};
export type RoofEdgeSampleV8013={height:number;distanceMeters:number};
const sq=(x:number)=>x*x;
export function measuredRoofFacetEdgeV8013(
  facet:RoofFacetV8013,x:number,z:number,toleranceMeters=.012,
):RoofEdgeSampleV8013|null{
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(toleranceMeters)||
    toleranceMeters<0||toleranceMeters>.025||
    Object.values(facet).some(v=>!Number.isFinite(v)))return null;
  const a={x:facet.ax,z:facet.az,y:facet.ay},b={x:facet.bx,z:facet.bz,y:facet.by},c={x:facet.cx,z:facet.cz,y:facet.cy};
  const area=Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x));
  if(area<1e-10)return null;
  // Strict interior points must be handled by the original barycentric roof
  // sampler. An interior height that failed its Y bounds cannot be replaced
  // by a nearby edge height from a DIFFERENT portion of the same facet.
  const oriented=(p:{x:number;z:number},q:{x:number;z:number})=>
    (q.x-p.x)*(z-p.z)-(q.z-p.z)*(x-p.x);
  const s1=oriented(a,b),s2=oriented(b,c),s3=oriented(c,a);
  if((s1>=-1e-9&&s2>=-1e-9&&s3>=-1e-9)||
     (s1<=1e-9&&s2<=1e-9&&s3<=1e-9))return null;
  let best:{d2:number;y:number}|null=null;
  for(const [p,q] of [[a,b],[b,c],[c,a]]){
    const dx=q.x-p.x,dz=q.z-p.z,den=dx*dx+dz*dz;
    if(den<1e-12)continue;
    const t=Math.max(0,Math.min(1,((x-p.x)*dx+(z-p.z)*dz)/den));
    const xx=p.x+dx*t,zz=p.z+dz*t;
    const d2=sq(x-xx)+sq(z-zz);
    if(best===null||d2<best.d2)best={d2,y:p.y+(q.y-p.y)*t};
  }
  if(!best||best.d2>sq(toleranceMeters)+1e-12)return null;
  return{height:best.y,distanceMeters:Math.sqrt(best.d2)};
}
