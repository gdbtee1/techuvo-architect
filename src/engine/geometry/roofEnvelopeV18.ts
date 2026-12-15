// TECHUVO_CLOSED_ROOF_ENVELOPE_V18
// Concept-stage closed roof shell: top, underside, exposed edge fascia.
// Not an engineering-grade straight-skeleton / cross-gable valley solver.
import * as THREE from "three";
import type { FloorPlan } from "../../types/architecture";
import { createArchitecturalCeilingSurface } from "./architecturalCeilingGeometry";
import { roofEaveBandsV22 } from "./roofEaveGeometryV22";

type Point = { x: number; z: number };
type Triangle = [Point, Point, Point];
const EPS = 1e-5;
const quant = (n: number) => Math.round(n * 10000) / 10000;
const key = (p: Point) => `${quant(p.x)},${quant(p.z)}`;
const edgeKey = (a: Point, b: Point) => key(a) < key(b) ? `${key(a)}|${key(b)}` : `${key(b)}|${key(a)}`;
const cross = (a: Point, b: Point, c: Point) => (b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const dist = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.z-b.z);
const middle = (a: Point, b: Point): Point => ({x:(a.x+b.x)/2,z:(a.z+b.z)/2});
const isEnvelope = (s: {kind:string;visible:boolean;name:string;boundary:readonly unknown[]}) =>
  s.boundary.length >= 3 && (
    (s.visible && (s.kind === "interior" || s.kind === "garage")) ||
    (s.kind === "void" && /stairwell/i.test(s.name))
  );
const planeValid = (poly: readonly {x:number;y:number}[]) => poly.length >= 3 &&
  poly.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));

function emit(out: number[], uv: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  for (const p of [a,b,c]) {out.push(p.x,p.y,p.z);uv.push(p.x,p.z);}
}
function split(t: Triangle, output:Triangle[], depth=0) {
  const [a,b,c]=t;
  if (depth < 7 && Math.max(dist(a,b),dist(b,c),dist(c,a)) > 2.25) {
    const ab=middle(a,b),bc=middle(b,c),ca=middle(c,a);
    split([a,ab,ca],output,depth+1);
    split([ab,b,bc],output,depth+1);
    split([ca,bc,c],output,depth+1);
    split([ab,bc,ca],output,depth+1);
  } else output.push(t);
}
function edgesOfSurface(triangles: Triangle[]) {
  // Split T-junctions at intermediate triangulation vertices before counting
  // edges, so a subdivided seam doesn't get treated as an exterior fascia.
  const vertices = [...new Map(triangles.flatMap(t=>t.map(p=>[key(p),p] as const))).values()];
  // Keep candidate search local: large commercial floor plans may have thousands
  // of roof vertices; scanning every vertex for every edge is too expensive.
  const cellSize=2.5;
  const cell=(v:number)=>Math.floor(v/cellSize);
  const buckets=new Map<string,Point[]>();
  for(const p of vertices){
    const k=`${cell(p.x)},${cell(p.z)}`;
    const arr=buckets.get(k)??[];arr.push(p);buckets.set(k,arr);
  }
  const occurrences = new Map<string,{a:Point;b:Point;count:number}>();
  for (const [a,b,c] of triangles) for (const [u,v] of [[a,b],[b,c],[c,a]] as const) {
    const dx=v.x-u.x,dz=v.z-u.z,length2=dx*dx+dz*dz;
    if (length2 < EPS*EPS) continue;
    const pts:[number,Point][]=[[0,u],[1,v]];
    const minX=cell(Math.min(u.x,v.x)-EPS),maxX=cell(Math.max(u.x,v.x)+EPS);
    const minZ=cell(Math.min(u.z,v.z)-EPS),maxZ=cell(Math.max(u.z,v.z)+EPS);
    for(let ix=minX;ix<=maxX;ix++)for(let iz=minZ;iz<=maxZ;iz++){
      for(const p of buckets.get(`${ix},${iz}`)??[]){
        const along=((p.x-u.x)*dx+(p.z-u.z)*dz)/length2;
        if (along < EPS || along > 1-EPS) continue;
        if (Math.abs(cross(u,v,p)) / Math.sqrt(length2) < EPS) pts.push([along,p]);
      }
    }
    pts.sort((p,q)=>p[0]-q[0]);
    for(let j=0;j<pts.length-1;j++) {
      const pa=pts[j][1],pb=pts[j+1][1];
      if(dist(pa,pb)<EPS)continue;
      const id=edgeKey(pa,pb),existing=occurrences.get(id);
      if(existing)existing.count++;else occurrences.set(id,{a:pa,b:pb,count:1});
    }
  }
  return [...occurrences.values()].filter(v=>v.count===1).map(v=>[v.a,v.b] as const);
}

export function buildRoofEnvelopeV18(plan: FloorPlan): THREE.BufferGeometry | null {
  const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation);
  if(!levels.length)return null;
  const positions:number[]=[],uvs:number[]=[];
  const style=plan.roof?.style??"gable";
  const pitch=Math.max(2,Math.min(50,plan.roof?.pitch??28));
  const slope=Math.tan(THREE.MathUtils.degToRad(pitch));
  const thickness=0.18;

  for(let idx=0;idx<levels.length;idx++) {
    const level=levels[idx];
    const spaces=(level.spaces??[]).filter(isEnvelope).filter(s=>planeValid(s.boundary));
    if(!spaces.length)continue;
    // A roof at a lower elevation must never cover an upstairs volume,
    // including the non-walkable void of a staircase.
    const upper=levels.slice(idx+1).flatMap(l=>(l.spaces??[])
      .filter(isEnvelope).filter(s=>planeValid(s.boundary)).map(s=>s.boundary));
    const xx=spaces.flatMap(s=>s.boundary.map(p=>p.x));
    const zz=spaces.flatMap(s=>s.boundary.map(p=>p.y));
    const x0=Math.min(...xx),x1=Math.max(...xx),z0=Math.min(...zz),z1=Math.max(...zz);
    if(![x0,x1,z0,z1].every(Number.isFinite)||x1-x0<0.05||z1-z0<0.05)continue;
    const highestWall=Math.max(level.height,...(level.walls??[]).map(w=>w.height).filter(Number.isFinite));
    const eave=level.elevation+highestWall+0.10;
    const next=levels[idx+1];
    // A stepped low wing's roof must remain below the next-level wall base.
    // The final compliant valley/abutment solver will replace this limit.
    // TECHUVO_V22_JUNCTION_DATUM: previous cap forced roofs below wall tops.
    // Keep roof below the upper floor datum while preserving lower-wall headroom.
    const upperLimit=next?next.elevation-0.02:Number.POSITIVE_INFINITY;
    const alongZ=plan.roof?.ridgeDirection==="z" ||
      (plan.roof?.ridgeDirection!=="x"&&z1-z0>=x1-x0);
    const heightAt=(x:number,z:number)=>{
      let rise=0;
      if(style==="shed")rise=(alongZ?x-x0:z-z0)*slope;
      else if(style==="gable")rise=(alongZ?Math.min(x-x0,x1-x):Math.min(z-z0,z1-z))*slope;
      else if(style==="hip")rise=Math.min(x-x0,x1-x,z-z0,z1-z)*slope;
      return Math.min(eave+Math.max(0,rise),upperLimit);
    };
    const fine: Triangle[]=[];
    for(const space of spaces){
      const g=createArchitecturalCeilingSurface(space.boundary,upper,[]);
      const arr=g.getAttribute("position");
      for(let i=0;i+2<arr.count;i+=3){
        const t:Triangle=[{x:arr.getX(i),z:arr.getZ(i)},
          {x:arr.getX(i+1),z:arr.getZ(i+1)},
          {x:arr.getX(i+2),z:arr.getZ(i+2)}];
        if(t.flat().some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))continue;
        if(Math.abs(cross(...t))<1e-7)continue;
        if(cross(...t)>0)[t[1],t[2]]=[t[2],t[1]];
        split(t,fine);
      }
      g.dispose();
    }
    if(!fine.length)continue;
    const top=(p:Point)=>new THREE.Vector3(p.x,heightAt(p.x,p.z),p.z);
    const bottom=(p:Point)=>new THREE.Vector3(p.x,heightAt(p.x,p.z)-thickness,p.z);
    for(const [a,b,c] of fine){
      emit(positions,uvs,top(a),top(b),top(c));
      emit(positions,uvs,bottom(c),bottom(b),bottom(a));
    }
    // TECHUVO_SAFE_ANGLED_EAVES_V22
    // Only exterior boundaries get eave bands; upper-floor cutout walls never do.
    // The band has its own fascia; the old at-wall fascia is omitted so the
    // outer face remains joined instead of adding an overlapping wall panel.
    const eaveSpan=plan.roof?.overhang??0.6;
    for(const band of roofEaveBandsV22(edgesOfSurface(fine),upper,eaveSpan)) {
      const {a,b,outA,outB,extended}=band;
      const ta=top(a),tb=top(b),ba=bottom(a),bb=bottom(b);
      if(!extended){
        emit(positions,uvs,ta,ba,bb);
        emit(positions,uvs,ta,bb,tb);
        continue;
      }
      // Extend the local surface slope along the offset vector. This keeps
      // pitched eaves sloped rather than creating a horizontal rim.
      const outside=(p:Point,q:Point)=>{
        const run=dist(p,q);
        if(run<EPS)return top(p);
        const ix=(p.x-q.x)/run,iz=(p.z-q.z)/run;
        const inward=heightAt(p.x+ix*.12,p.z+iz*.12);
        const original=heightAt(p.x,p.z);
        const h=original+(original-inward)/.12*run;
        return new THREE.Vector3(q.x,h,q.z);
      };
      const oa=outside(a,outA),ob=outside(b,outB);
      const da=new THREE.Vector3(oa.x,oa.y-thickness,oa.z);
      const db=new THREE.Vector3(ob.x,ob.y-thickness,ob.z);
      // Clockwise boundary (interior to the right): these faces face upward.
      if(dist(a,outA)>EPS||dist(b,outB)>EPS){
        emit(positions,uvs,ta,oa,tb);
        emit(positions,uvs,tb,oa,ob);
        emit(positions,uvs,bb,da,ba);
        emit(positions,uvs,bb,db,da);
      }
      // The only exposed fascia moves to the outside edge of the new eave.
      emit(positions,uvs,oa,da,db);
      emit(positions,uvs,oa,db,ob);
    }
  }
  if(!positions.length)return null;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  geometry.computeVertexNormals();
  return geometry;
}
