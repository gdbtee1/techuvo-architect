// TECHUVO_SAFE_ANGLED_EAVES_V22
// Geometric eave band helper. Preserves existing roof footprints and materials;
// overhangs follow exterior edges, including angled walls and courtyard edges.
// THIS IS NOT a multi-plane ridge/valley straight-skeleton solver.
export type EavePointV22 = {x:number; z:number};
export type EaveEdgeV22 = readonly [EavePointV22,EavePointV22];
export type EaveBandV22 = {a:EavePointV22;b:EavePointV22;outA:EavePointV22;outB:EavePointV22;extended:boolean};
const EPS=1e-6;
const ptKey=(p:EavePointV22)=>`${Math.round(p.x*10000)},${Math.round(p.z*10000)}`;
const length=(a:EavePointV22,b:EavePointV22)=>Math.hypot(a.x-b.x,a.z-b.z);
const pointInPolygon=(p:EavePointV22,poly:readonly {x:number;y:number}[])=>{
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.z)!==(b.y>p.z)&&p.x<(b.x-a.x)*(p.z-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
};
const inAny=(p:EavePointV22,polys:readonly (readonly {x:number;y:number}[])[])=>
  polys.some(poly=>pointInPolygon(p,poly));
function outward(a:EavePointV22,b:EavePointV22):EavePointV22{
  const l=length(a,b);return l<EPS?{x:0,z:0}:{x:-(b.z-a.z)/l,z:(b.x-a.x)/l};
}
/**
 * The exterior edges from V18 are clockwise in XZ (interior to their right).
 * Edges bounding an upper-storey cutout are not extended under upstairs walls.
 * At the junction between extended eave and upstairs wall, the offset tapers to
 * zero instead of letting an eave cut through the upper wall.
 */
export function roofEaveBandsV22(
  boundary:readonly EaveEdgeV22[],
  upstairs:readonly (readonly {x:number;y:number}[])[],
  overhang:number
):EaveBandV22[]{
  // Invalid imported/AI values must not crash the 3D scene. Zero eave is
  // a fail-closed rendering fallback; the editor should flag the bad input.
  const safe=Number.isFinite(overhang)?Math.max(0,Math.min(2,overhang)):0;
  const edges=boundary.filter(([a,b])=>length(a,b)>EPS).map(([a,b])=>{
    const n=outward(a,b),mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
    // The adjacent upstairs footprint is NOT an exterior eave. Roofs should
    // abut upper walls there, not project through them.
    const blocked=inAny({x:mid.x+n.x*.025,z:mid.z+n.z*.025},upstairs);
    return {a,b,n,eligible:!blocked&&safe>EPS};
  });
  const incoming=new Map<string,typeof edges>();
  const outgoing=new Map<string,typeof edges>();
  for(const e of edges){
    const ik=ptKey(e.b),ok=ptKey(e.a);
    const i=incoming.get(ik)||[];i.push(e);incoming.set(ik,i);
    const o=outgoing.get(ok)||[];o.push(e);outgoing.set(ok,o);
  }
  const moved=new Map<string,EavePointV22>();
  const vertices=new Map<string,EavePointV22>();
  for(const e of edges){vertices.set(ptKey(e.a),e.a);vertices.set(ptKey(e.b),e.b);}
  for(const [id,p] of vertices){
    const ins=incoming.get(id)||[],outs=outgoing.get(id)||[];
    // Ambiguous point/upper-storey transition: fail closed at this vertex.
    if(ins.length!==1||outs.length!==1||!ins[0].eligible||!outs[0].eligible){moved.set(id,p);continue;}
    const n1=ins[0].n,n2=outs[0].n;
    const denominator=1+n1.x*n2.x+n1.z*n2.z;
    // Acute / nearly reversing edges would create a huge spike: do not extend.
    if(denominator<.15){moved.set(id,p);continue;}
    const scale=safe/denominator;
    const x=p.x+(n1.x+n2.x)*scale,z=p.z+(n1.z+n2.z)*scale;
    const dx=x-p.x,dz=z-p.z;
    if(!Number.isFinite(x)||!Number.isFinite(z)||Math.hypot(dx,dz)>safe*4){moved.set(id,p);continue;}
    moved.set(id,{x,z});
  }
  return edges.map(e=>{
    const outA=moved.get(ptKey(e.a))||e.a,outB=moved.get(ptKey(e.b))||e.b;
    return {a:e.a,b:e.b,outA,outB,
      extended:e.eligible&&(length(e.a,outA)>.0001||length(e.b,outB)>.0001)};
  });
}
