import {findRoofJunctions, type RoofJunction} from './roofJunctionTopology';
/** Techuvo experimental roof section solver. World units are metres.
 * Produces top-envelope triangles over connected axis-aligned rectangles.
 * No dependencies on React, Three, or Rapier.
 */
export type Pt = {x:number;y:number};
export type Vertex = {x:number;y:number;z:number};
export type RoofKind = 'gable'|'shed'|'flat'|'hip';
export type Section = {id:string; levelId:string; rect:{x:number;y:number;width:number;depth:number}; eave:number; pitchDeg:number; kind:RoofKind; ridgeAxis?:'x'|'y'; ridgeOffset?:number; materialId:string};
export type Face = {sectionId:string;materialId:string;outline:Pt[];a:number;b:number;c:number};
export type Triangle = {sectionId:string;materialId:string;vertices:[Vertex,Vertex,Vertex]};
export type Result = {triangles:Triangle[];warnings:string[];ridgeSegments:{sectionId:string;start:Vertex;end:Vertex}[]; junctionSegments?: RoofJunction[]};
const EPS=1e-7;
const area=(p:Pt[])=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y},0)/2;
const unique=(p:Pt[])=>p.filter((a,i)=>i===0||Math.hypot(a.x-p[i-1].x,a.y-p[i-1].y)>EPS);
const clean=(p:Pt[])=>{let r=unique(p);if(r.length>2&&Math.hypot(r[0].x-r[r.length-1].x,r[0].y-r[r.length-1].y)<EPS)r=r.slice(0,-1);return r.length>2&&Math.abs(area(r))>EPS?r:[]};
function split(p:Pt[],f:(v:Pt)=>number):[Pt[],Pt[]]{
 const yes:Pt[]=[],no:Pt[]=[];
 for(let i=0;i<p.length;i++){
  const v=p[i],w=p[(i+1)%p.length],dv=f(v),dw=f(w);
  if(dv>=-EPS)yes.push(v);if(dv<=EPS)no.push(v);
  if((dv>EPS&&dw< -EPS)||(dv< -EPS&&dw>EPS)){
   const t=dv/(dv-dw),q={x:v.x+(w.x-v.x)*t,y:v.y+(w.y-v.y)*t};yes.push(q);no.push(q);
  }
 }
 return [clean(yes),clean(no)];
}
const rect=(s:Section):Pt[]=>{const {x,y,width:w,depth:d}=s.rect;return [{x,y},{x:x+w,y},{x:x+w,y:y+d},{x,y:y+d}]};
export function validateSections(sections:Section[]):string[]{
 const errors:string[]=[],ids=new Set<string>();
 for(const s of sections){
  if(ids.has(s.id))errors.push(`${s.id}: duplicate ID`);ids.add(s.id);
  if(!s.id||!s.levelId||!s.materialId)errors.push(`${s.id}: missing metadata`);
  if(![s.rect.x,s.rect.y,s.rect.width,s.rect.depth,s.eave,s.pitchDeg,s.ridgeOffset??0].every(Number.isFinite))errors.push(`${s.id}: non-finite dimension`);
  if(s.rect.width<=0.05||s.rect.depth<=0.05)errors.push(`${s.id}: rectangle too small`);
  if(s.eave<0||s.pitchDeg<0||s.pitchDeg>70)errors.push(`${s.id}: invalid height or pitch`);
  if(s.kind!=='flat'&&s.pitchDeg<0.5)errors.push(`${s.id}: pitched section requires nonzero pitch`);
  if(Math.abs(s.ridgeOffset??0)>=0.45)errors.push(`${s.id}: ridge offset outside allowed -0.45 to 0.45 range`);
 }
 return errors;
}
export function sectionFaces(s:Section):Face[]{
 const p=rect(s),{x,y,width:w,depth:d}=s.rect,t=Math.tan(s.pitchDeg*Math.PI/180),axis=s.ridgeAxis??(w>=d?'x':'y'),o=s.ridgeOffset??0;
 const face=(outline:Pt[],a:number,b:number,c:number):Face=>({sectionId:s.id,materialId:s.materialId,outline,a,b,c});
 if(s.kind==='flat')return [face(p,0,0,s.eave)];
 if(s.kind==='shed'){
  return axis==='x'?[face(p,0,t,s.eave-t*y)]:[face(p,t,0,s.eave-t*x)];
 }
 if(s.kind==='gable'){
  if(axis==='x'){
   const ridge=y+d*(0.5+o),leftRun=ridge-y,rightRun=y+d-ridge,rise=t*d/2,leftT=rise/leftRun,rightT=rise/rightRun,low=[p[0],p[1],{x:x+w,y:ridge},{x,y:ridge}],up=[{x,y:ridge},{x:x+w,y:ridge},p[2],p[3]];
   return [face(low,0,leftT,s.eave-leftT*y),face(up,0,-rightT,s.eave+rightT*(y+d))];
  }
  const ridge=x+w*(0.5+o),leftRun=ridge-x,rightRun=x+w-ridge,rise=t*w/2,leftT=rise/leftRun,rightT=rise/rightRun,left=[p[0],{x:ridge,y}, {x:ridge,y:y+d},p[3]],right=[{x:ridge,y},p[1],p[2],{x:ridge,y:y+d}];
  return [face(left,leftT,0,s.eave-leftT*x),face(right,-rightT,0,s.eave+rightT*(x+w))];
 }
 // Hip: the surface is the minimum of four infinite side planes.
 const candidates=[face(p,t,0,s.eave-t*x),face(p,-t,0,s.eave+t*(x+w)),face(p,0,t,s.eave-t*y),face(p,0,-t,s.eave+t*(y+d))];
 const out:Face[]=[];
 for(const f of candidates){let poly=f.outline;for(const other of candidates)if(other!==f){poly=split(poly,v=> (other.a-f.a)*v.x+(other.b-f.b)*v.y+(other.c-f.c))[0];if(!poly.length)break;}if(poly.length)out.push({...f,outline:poly});}
 return out;
}
function subtractCompetingFace(poly:Pt[],base:Face,other:Face):Pt[][] {
 // Cut candidate into inside and outside of other convex footprint.
 const clip=other.outline;
 let inside=poly;const kept:Pt[][]=[];
 const winding=Math.sign(area(clip));
 for(let i=0;i<clip.length;i++){
  const a=clip[i],b=clip[(i+1)%clip.length];
  const orient=(v:Pt)=>winding*((b.x-a.x)*(v.y-a.y)-(b.y-a.y)*(v.x-a.x));
  const [insidePart,outsidePart]=split(inside,orient);
  if(outsidePart.length)kept.push(outsidePart);
  inside=insidePart;if(!inside.length)break;
 }
 if(inside.length){
  // Keep only base surface where its height is at least the competitor height.
  const [top]=split(inside,v=>(base.a-other.a)*v.x+(base.b-other.b)*v.y+(base.c-other.c));
  if(top.length)kept.push(top);
 }
 return kept;
}
/** A true roof crest, derived from the same plane math used for its roof faces. */
export function sectionRidge(s:Section):Result['ridgeSegments'][number]|null {
 if(s.kind!=='gable')return null;
 const {x,y,width:w,depth:d}=s.rect;
 const axis=s.ridgeAxis??(w>=d?'x':'y');
 const offset=s.ridgeOffset??0;
 const rise=Math.tan(s.pitchDeg*Math.PI/180)*(axis==='x'?d:w)/2;
 const top=s.eave+rise;
 if(axis==='x'){
  const ry=y+d*(0.5+offset);
  return {sectionId:s.id,start:{x,y:ry,z:top},end:{x:x+w,y:ry,z:top}};
 }
 const rx=x+w*(0.5+offset);
 return {sectionId:s.id,start:{x:rx,y,z:top},end:{x:rx,y:y+d,z:top}};
}
export function solveRectangularRoofSections(sections:Section[]):Result {
 const errors=validateSections(sections);if(errors.length)throw Error(errors.join('; '));
 const faces=sections.flatMap(sectionFaces),triangles:Triangle[]=[],warnings:string[]=[],ridgeSegments:Result['ridgeSegments']=sections.map(sectionRidge).filter((r):r is NonNullable<typeof r>=>r!==null);
 for(const f of faces){let fragments=[f.outline];for(const competing of faces){if(competing===f)continue;
  // Same-section planes are already disjoint except for coincident edges.
  if(competing.sectionId===f.sectionId)continue;
  fragments=fragments.flatMap(p=>subtractCompetingFace(p,f,competing));
  if(fragments.length>2000)throw Error('Roof complexity limit exceeded');
 }
 for(const poly of fragments){
  if(!poly.length)continue;
  const make=(p:Pt):Vertex=>({x:p.x,y:p.y,z:f.a*p.x+f.b*p.y+f.c});
  for(let i=1;i+1<poly.length;i++){
   const verts:[Vertex,Vertex,Vertex]=[make(poly[0]),make(poly[i]),make(poly[i+1])];
   if(Math.abs(area([poly[0],poly[i],poly[i+1]]))>EPS)triangles.push({sectionId:f.sectionId,materialId:f.materialId,vertices:verts});
  }
 }
 }
 // Detect coplanar ties: these are not enough for finished fascia/gutters.
 for(let i=0;i<sections.length;i++)for(let j=i+1;j<sections.length;j++){
  const a=sections[i],b=sections[j];if(a.levelId!==b.levelId)warnings.push(`${a.id}/${b.id}: different levels; review overlap and wall closure`);
 }
 return {triangles,warnings,ridgeSegments,junctionSegments:findRoofJunctions(faces)};
}
