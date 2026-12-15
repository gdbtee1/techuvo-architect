/** Roof junction topology from piecewise planar top-envelope faces.
 * The output describes actual visible cross-section creases, not decorative strokes.
 * Coordinates: plan (x,y), elevation z, metres. No React/Three dependencies.
 */
import type { Face, Pt, Vertex } from './roofSectionSolver';

export type RoofJunction = {
  id: string;
  sectionIds: [string, string];
  start: Vertex;
  end: Vertex;
  kind: 'valley' | 'transition';
};
const EPS = 1e-7;
const dot = (a: Pt, b: Pt) => a.x*b.x+a.y*b.y;
const cross = (a: Pt, b: Pt) => a.x*b.y-a.y*b.x;
const sub = (a: Pt, b: Pt): Pt => ({x:a.x-b.x,y:a.y-b.y});
const at = (f:Face,p:Pt) => f.a*p.x+f.b*p.y+f.c;
const area = (poly:Pt[]) => poly.reduce((sum,p,i)=>sum+cross(p,poly[(i+1)%poly.length]),0)/2;
function clipLine(poly:Pt[],origin:Pt,direction:Pt): [number,number]|null {
  if(poly.length<3)return null;
  const orientation=Math.sign(area(poly));
  if(!orientation)return null;
  let lo=-Infinity,hi=Infinity;
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length],e=sub(q,p);
    const n=orientation*cross(e,direction);
    const b=orientation*cross(e,sub(origin,p));
    // orientation * cross(edge, origin + t*direction - p) >= 0.
    if(Math.abs(n)<EPS){if(b< -EPS)return null;continue;}
    const t=-b/n;
    if(n>0)lo=Math.max(lo,t);else hi=Math.min(hi,t);
    if(hi-lo<EPS)return null;
  }
  return Number.isFinite(lo)&&Number.isFinite(hi)&&hi-lo>EPS?[lo,hi]:null;
}
const point=(o:Pt,d:Pt,t:number):Pt=>({x:o.x+d.x*t,y:o.y+d.y*t});
function inside(poly:Pt[],p:Pt):boolean {
  const sign=Math.sign(area(poly));
  return poly.every((v,i)=>sign*cross(sub(poly[(i+1)%poly.length],v),sub(p,v)) >= -1e-6);
}
/** Finds exposed intersection creases between different roof sections.
 * Each candidate is clipped to both participating plane patches and partitioned
 * wherever another plane could occlude the junction.
 */
export function findRoofJunctions(faces:Face[]):RoofJunction[] {
 const output:RoofJunction[]=[];
 for(let i=0;i<faces.length;i++)for(let j=i+1;j<faces.length;j++){
  const a=faces[i],b=faces[j];
  if(a.sectionId===b.sectionId)continue;
  const normal:Pt={x:a.a-b.a,y:a.b-b.b};
  const norm2=dot(normal,normal);
  if(norm2<1e-12)continue; // coplanar or parallel planes do not form a crease.
  const delta=b.c-a.c;
  const origin:Pt={x:normal.x*delta/norm2,y:normal.y*delta/norm2};
  const length=Math.sqrt(norm2);
  const d:Pt={x:-normal.y/length,y:normal.x/length};
  const clipA=clipLine(a.outline,origin,d),clipB=clipLine(b.outline,origin,d);
  if(!clipA||!clipB)continue;
  const low=Math.max(clipA[0],clipB[0]),high=Math.min(clipA[1],clipB[1]);
  if(high-low<1e-5)continue;
  const bounds=[low,high];
  // Partition where an additional face becomes higher, or changes footprint.
  for(let k=0;k<faces.length;k++){
   if(k===i||k===j)continue;
   const f=faces[k];
   const range=clipLine(f.outline,origin,d);
   if(range){for(const t of range)if(t>low+EPS&&t<high-EPS)bounds.push(t);}
   const slope=(f.a-a.a)*d.x+(f.b-a.b)*d.y;
   if(Math.abs(slope)>EPS){
    const t=(a.c-f.c-(f.a-a.a)*origin.x-(f.b-a.b)*origin.y)/slope;
    if(t>low+EPS&&t<high-EPS)bounds.push(t);
   }
  }
  bounds.sort((x,y)=>x-y);
  const unique=bounds.filter((v,k)=>k===0||v-bounds[k-1]>1e-6);
  for(let k=0;k+1<unique.length;k++){
   const l=unique[k],r=unique[k+1];if(r-l<1e-4)continue;
   const mid=point(origin,d,(l+r)/2),height=at(a,mid);
   if(faces.some((f,idx)=>idx!==i&&idx!==j&&inside(f.outline,mid)&&at(f,mid)>height+1e-5))continue;
   const deltaSlope=Math.sqrt(norm2);
   // To either side, the max-envelope chooses a different plane, giving a valley crease.
   const testDistance=Math.min(0.0001,(r-l)*0.001);
   const side:Pt={x:normal.x/length*testDistance,y:normal.y/length*testDistance};
   const left={x:mid.x+side.x,y:mid.y+side.y};
   const right={x:mid.x-side.x,y:mid.y-side.y};
   if(!inside(a.outline,left)||!inside(b.outline,left)||!inside(a.outline,right)||!inside(b.outline,right))continue;
   if(Math.abs(at(a,left)-at(b,left))<deltaSlope*testDistance*0.5)continue;
   const first=point(origin,d,l),last=point(origin,d,r);
   output.push({id:`${a.sectionId}:${b.sectionId}:${i}:${j}:${k}`,
    sectionIds:[a.sectionId,b.sectionId],kind:'valley',
    start:{...first,z:at(a,first)},end:{...last,z:at(a,last)}});
  }
 }
 return output;
}
