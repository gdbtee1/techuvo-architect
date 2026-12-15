// TECHUVO_V30G_UPPER_EXPOSURE
// Pure 2D subtraction for upper-level projections. Shapes are in meters.
// Do not confuse the clipped shell with certified roof-to-wall flashing.
import type {P30C} from './roofZoneGraphV30C';
import type {JoinedRoofFaceV30D} from './roofJoinedAssemblyV30D';
const EPS=1e-8,MIN=1e-7;
const cross=(a:P30C,b:P30C,c:P30C)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const area=(p:P30C[])=>p.reduce((s,v,i)=>s+v.x*p[(i+1)%p.length].y-v.y*p[(i+1)%p.length].x,0)/2;
const dist=(a:P30C,b:P30C)=>Math.hypot(a.x-b.x,a.y-b.y);
const tidy=(p:P30C[]):P30C[]=>{const out:P30C[]=[];
  for(const v of p)if(!out.length||dist(out[out.length-1],v)>1e-7)out.push(v);
  if(out.length>1&&dist(out[0],out[out.length-1])<1e-7)out.pop();
  let changed=true;while(changed&&out.length>3){changed=false;
    for(let i=0;i<out.length;i++){
      const a=out[(i+out.length-1)%out.length],b=out[i],c=out[(i+1)%out.length];
      if(Math.abs(cross(a,b,c))<1e-8&&
        (b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y)>0){out.splice(i,1);changed=true;break;}
    }
  }
  if(out.length<3||Math.abs(area(out))<MIN)return [];
  return area(out)<0?out.reverse():out;
};
function pointInTri(a:P30C,b:P30C,c:P30C,p:P30C):boolean{
  return cross(a,b,p)>=-EPS&&cross(b,c,p)>=-EPS&&cross(c,a,p)>=-EPS;
}
export function triangulateUpperOutlineV30G(input:P30C[]):P30C[][]|null{
  if(!Array.isArray(input)||input.length<3||input.length>150||input.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
  const p=tidy(input),ix=p.map((_,i)=>i),out:P30C[][]=[];
  if(!p.length)return null;
  for(let step=0;ix.length>3&&step<p.length*p.length;step++){
    let ear=-1;
    for(let i=0;i<ix.length;i++){
      const x=ix[(i+ix.length-1)%ix.length],y=ix[i],z=ix[(i+1)%ix.length],a=p[x],b=p[y],c=p[z];
      if(cross(a,b,c)<=EPS)continue;
      if(ix.some(j=>j!==x&&j!==y&&j!==z&&pointInTri(a,b,c,p[j])))continue;
      ear=i;out.push([a,b,c]);break;
    }
    if(ear<0)return null;
    ix.splice(ear,1);
  }
  if(ix.length!==3)return null;
  out.push([p[ix[0]],p[ix[1]],p[ix[2]]]);
  const sum=out.reduce((s,t)=>s+Math.abs(area(t)),0);
  if(Math.abs(sum-Math.abs(area(p)))>Math.max(1e-5,Math.abs(area(p))*1e-5))return null;
  return out;
}
// Clip convex polygon to left/right half-plane of oriented edge.
function clip(src:P30C[],a:P30C,b:P30C,inside:boolean):P30C[]{
  if(!src.length)return [];
  const out:P30C[]=[],v=(p:P30C)=> (inside?1:-1)*cross(a,b,p);
  for(let i=0;i<src.length;i++){
    const p=src[i],q=src[(i+1)%src.length],vp=v(p),vq=v(q),ip=vp>=-EPS,iq=vq>=-EPS;
    const hit=()=>{const den=vp-vq,t=Math.abs(den)<1e-15?0:Math.max(0,Math.min(1,vp/den));return{x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t};};
    if(ip&&iq)out.push(q);
    else if(ip&&!iq)out.push(hit());
    else if(!ip&&iq)out.push(hit(),q);
  }
  return tidy(out);
}
export function subtractUpperTriangleV30G(source:P30C[],triangle:P30C[]):P30C[][]{
  let inside=tidy(source);const pieces:P30C[][]=[];
  for(let i=0;i<triangle.length&&inside.length;i++){
    const a=triangle[i],b=triangle[(i+1)%triangle.length];
    const outside=clip(inside,a,b,false);
    if(outside.length)pieces.push(outside);
    inside=clip(inside,a,b,true);
  }
  return pieces;
}
export type RoofExposureResultV30G={ok:boolean;code?:string;reason?:string;
  faces:JoinedRoofFaceV30D[];sourceArea:number;exposedArea:number;cutArea:number;
  upperFootprints:number;fragments:number};
export function subtractUpperStoriesV30G(faces:JoinedRoofFaceV30D[], upper:P30C[][]):RoofExposureResultV30G{
  const sourceArea=faces.reduce((s,f)=>s+f.area,0);
  const fail=(code:string,reason:string):RoofExposureResultV30G=>({ok:false,code,reason,faces:[],sourceArea,exposedArea:0,cutArea:0,upperFootprints:upper.length,fragments:0});
  if(upper.length>12||faces.length>900)return fail('TOO_COMPLEX','Upper story geometry exceeds safety budget');
  const cutters:P30C[][]=[];
  for(const outline of upper){const tris=triangulateUpperOutlineV30G(outline);
    if(!tris)return fail('INVALID_UPPER_FOOTPRINT','Upper floor has an invalid projected polygon');
    cutters.push(...tris);
  }
  if(cutters.length>300)return fail('TOO_COMPLEX','Too many upper-story triangles');
  const out:JoinedRoofFaceV30D[]=[];
  for(const face of faces){
    let fragments=[tidy(face.polygon)];
    for(const tri of cutters){
      fragments=fragments.flatMap(f=>subtractUpperTriangleV30G(f,tri));
      if(fragments.length>1000||out.length+fragments.length>2500)return fail('TOO_COMPLEX','Upper-floor subtraction generated too many fragments');
      if(!fragments.length)break;
    }
    for(const polygon of fragments){const a=Math.abs(area(polygon));if(a<MIN)continue;
      out.push({...face,polygon,area:a,elevations:polygon.map(p=>face.plane.a*p.x+face.plane.b*p.y+face.plane.c)});
    }
  }
  const exposedArea=out.reduce((s,f)=>s+f.area,0);
  if(exposedArea>sourceArea+Math.max(0.01,sourceArea*1e-4))return fail('AREA_MISMATCH','Cutout grew roof coverage');
  return {ok:true,faces:out,sourceArea,exposedArea,cutArea:sourceArea-exposedArea,
    upperFootprints:upper.length,fragments:out.length};
}
