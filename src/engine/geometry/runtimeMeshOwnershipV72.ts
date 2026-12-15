/** V72: read-only runtime coplanar-face diagnostic. Never mutates meshes or plans.
 * Screens exact/quasi-coplanar overlapping quads/triangles, not arbitrary interpenetrations.
 */
export type V72Point = {x:number;y:number;z:number};
export type V72Face = {
  meshId:string; owner:string; category:string; source:string;
  corners:V72Point[]; surfaceRole?:string; materialSide?:'front'|'back'|'double';
  depthWrite?:boolean; depthTest?:boolean;
};
export type V72Conflict = {
  meshA:string;meshB:string;ownerA:string;ownerB:string;
  categoryA:string;categoryB:string;
  overlapSqMeters:number;planeSeparationMm:number;
  classification:'possible-z-fighting';
};
export type V72Analysis={candidateFaces:number;testedPairs:number;overlapCount:number;reportedConflicts:V72Conflict[];truncated:boolean};
const subtract=(a:V72Point,b:V72Point):V72Point=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const cross=(a:V72Point,b:V72Point):V72Point=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const dot=(a:V72Point,b:V72Point)=>a.x*b.x+a.y*b.y+a.z*b.z;
const norm=(v:V72Point)=>Math.sqrt(dot(v,v));
const unit=(v:V72Point):V72Point=>{const m=norm(v);return m>1e-10?{x:v.x/m,y:v.y/m,z:v.z/m}:{x:0,y:0,z:0};};
type P2={x:number;y:number};
function area2(p:readonly P2[]):number{return p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y;},0)/2;}
function project(points:readonly V72Point[],axis:'x'|'y'|'z'):P2[]{
  return points.map(p=>axis==='x'?{x:p.y,y:p.z}:axis==='y'?{x:p.x,y:p.z}:{x:p.x,y:p.y});
}
function clipConvex(subject:P2[],clip:P2[]):P2[]{
  if(subject.length<3||clip.length<3)return [];
  let result=subject;
  const sense=area2(clip)>=0?1:-1;
  const side=(a:P2,b:P2,p:P2)=>sense*((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x));
  for(let i=0;i<clip.length;i++){
    if(result.length===0)break;
    const a=clip[i],b=clip[(i+1)%clip.length],input=result;result=[];
    for(let j=0;j<input.length;j++){
      const cur=input[j],prior=input[(j+input.length-1)%input.length];
      const c=side(a,b,cur),pr=side(a,b,prior);
      if((c>=-1e-9)!==(pr>=-1e-9)){
        const denom=pr-c;
        if(Math.abs(denom)>1e-12){const t=pr/denom;result.push({x:prior.x+(cur.x-prior.x)*t,y:prior.y+(cur.y-prior.y)*t});}
      }
      if(c>=-1e-9)result.push(cur);
    }
  }
  return result;
}
function makePlane(face:V72Face){
  const v=face.corners;
  if(v.length<3)return null;
  const n=unit(cross(subtract(v[1],v[0]),subtract(v[2],v[0])));
  if(norm(n)<.5)return null;
  // Canonical sign so reverse-winding faces compare equal.
  const flip=(Math.abs(n.x)>.0001?n.x:Math.abs(n.y)>.0001?n.y:n.z)<0?-1:1;
  const normal={x:n.x*flip,y:n.y*flip,z:n.z*flip};
  const plane=dot(normal,v[0]);
  const axis:'x'|'y'|'z'=Math.abs(normal.x)>=Math.abs(normal.y)&&Math.abs(normal.x)>=Math.abs(normal.z)?'x':
    Math.abs(normal.y)>=Math.abs(normal.z)?'y':'z';
  const projection=project(v,axis);
  return {normal,plane,axis,projection};
}
/** Returns conservative *candidates*, not proof of GPU z-fighting. */
export function auditCoplanarFacesV72(faces:readonly V72Face[], opts?:{maxPairs?:number;maxResults?:number;minOverlapSqMeters?:number}):V72Analysis{
  const maxPairs=opts?.maxPairs??2_000_000,maxResults=opts?.maxResults??200,minArea=opts?.minOverlapSqMeters??.012;
  const computed=faces.map(makePlane);
  let testedPairs=0,overlapCount=0,truncated=false;
  const found:V72Conflict[]=[];
  // Plane buckets avoid O(n²) comparisons between unrelated stories and orientations.
  // Neighbor buckets still catch planes within 3 mm of a 4 mm bucket boundary.
  const buckets=new Map<string,number[]>();
  const add=(key:string,i:number)=>{const arr=buckets.get(key);if(arr)arr.push(i);else buckets.set(key,[i]);};
  outer: for(let i=0;i<faces.length;i++){
    const a=computed[i];if(!a)continue;
    const bin=Math.floor(a.plane/.004);
    for(let offsetBin=-1;offsetBin<=1;offsetBin++){
      const candidates=buckets.get(`${a.axis}:${bin+offsetBin}`)??[];
      for(const j of candidates){
        if(++testedPairs>maxPairs){truncated=true;break outer;}
        if(faces[i].meshId===faces[j].meshId)continue;
        const b=computed[j];if(!b||a.axis!==b.axis)continue;
        if(Math.abs(dot(a.normal,b.normal))<.9999)continue;
        // The plane check rejects perpendicular wall intersections and finish-on-slab offsets.
        const offset=Math.abs(a.plane-b.plane);
        if(offset>.003)continue;
        const intersection=clipConvex(a.projection,b.projection);
        if(intersection.length<3)continue;
        const projectedArea=Math.abs(area2(intersection));
        const component=Math.abs(a.normal[a.axis]);
        const overlap=projectedArea/Math.max(component,1e-9);
        if(overlap<minArea)continue;
        overlapCount++;
        if(found.length<maxResults)found.push({meshA:faces[i].meshId,meshB:faces[j].meshId,
          ownerA:faces[i].owner,ownerB:faces[j].owner,categoryA:faces[i].category,categoryB:faces[j].category,
          overlapSqMeters:Number(overlap.toFixed(5)),planeSeparationMm:Number((offset*1000).toFixed(3)),
          classification:'possible-z-fighting'});
        else truncated=true;
      }
    }
    add(`${a.axis}:${bin}`,i);
  }
  return {candidateFaces:faces.length,testedPairs,overlapCount,reportedConflicts:found,truncated};
}


/** V72B: deduplicated, face-orientation-aware inspection.
 * A face touching another face is NOT automatically a visible rendering defect.
 * "same-facing" means competing outward faces are possible; "opposed-contact"
 * commonly represents adjoining solids but is not proof they are invisible.
 */
export type V72BClass = 'same-facing-overlap'|'opposed-contact'|'mixed-face-orientation';
export type V72BPair = {
  meshA:string; meshB:string; ownerA:string; ownerB:string;
  categoryA:string; categoryB:string;
  classification:V72BClass; faceHits:number;
  maxOverlapSqMeters:number; minPlaneSeparationMm:number;
  faceRolesA:string[]; faceRolesB:string[];
  facingCameraA:boolean; facingCameraB:boolean;
  materialSidesA:string[]; materialSidesB:string[];
  depthWriteA:boolean; depthWriteB:boolean;
};
export type V72BAnalysis={
  inputFaces:number; pairsTested:number; coplanarFaceHits:number;
  uniqueMeshPairs:number; sameFacingPairs:number;
  opposedContactPairs:number; mixedOrientationPairs:number;
  reportedPairs:V72BPair[]; truncated:boolean;
  limitations:string[];
};
const faceNormalV72B=(face:V72Face):V72Point|null=>{
  if(face.corners.length<3)return null;
  const n=unit(cross(subtract(face.corners[1],face.corners[0]),subtract(face.corners[2],face.corners[0])));
  return norm(n)>.5?n:null;
};
const faceCenterV72B=(face:V72Face):V72Point=>{
  const n=Math.max(1,face.corners.length);
  return face.corners.reduce((c,p)=>({x:c.x+p.x/n,y:c.y+p.y/n,z:c.z+p.z/n}),{x:0,y:0,z:0});
};
const frontFacingV72B=(face:V72Face,normal:V72Point,camera:V72Point)=>{
  const toCamera=subtract(camera,faceCenterV72B(face));
  return dot(normal,toCamera)>=0;
};
/** Does not sample the GPU depth buffer or verify ray visibility/occlusion. */
export function auditFacePairsV72B(
  faces:readonly V72Face[],
  options?:{maxComparisons?:number;maxReportedPairs?:number;minArea?:number;camera?:V72Point}
):V72BAnalysis{
  const maxComparisons=options?.maxComparisons??2_000_000;
  const maxReportedPairs=options?.maxReportedPairs??400;
  const minArea=options?.minArea??.012;
  const camera=options?.camera??{x:0,y:10,z:10};
  const computed=faces.map(makePlane),oriented=faces.map(faceNormalV72B);
  const pairs=new Map<string,V72BPair&{orientations:Set<'same'|'opposed'>}>();
  let compared=0,hits=0,truncated=false;
  outer:for(let i=0;i<faces.length;i++){
    const a=computed[i],na=oriented[i];if(!a||!na)continue;
    for(let j=i+1;j<faces.length;j++){
      if(++compared>maxComparisons){truncated=true;break outer;}
      const fa=faces[i],fb=faces[j];
      if(fa.meshId===fb.meshId)continue;
      const b=computed[j],nb=oriented[j];if(!b||!nb||a.axis!==b.axis)continue;
      if(Math.abs(dot(a.normal,b.normal))<.9999)continue;
      const planeSeparation=Math.abs(a.plane-b.plane);
      if(planeSeparation>.003)continue;
      const intersection=clipConvex(a.projection,b.projection);
      if(intersection.length<3)continue;
      const projectedArea=Math.abs(area2(intersection));
      const overlap=projectedArea/Math.max(Math.abs(a.normal[a.axis]),1e-9);
      if(overlap<minArea)continue;
      hits++;
      const canonical=fa.meshId<fb.meshId;
      const aFace=canonical?fa:fb,bFace=canonical?fb:fa;
      const aNorm=canonical?na:nb,bNorm=canonical?nb:na;
      const key=aFace.meshId+'|'+bFace.meshId;
      const orientation=dot(aNorm,bNorm)>0?'same':'opposed';
      let record=pairs.get(key);
      if(!record){
        record={meshA:aFace.meshId,meshB:bFace.meshId,
          ownerA:aFace.owner,ownerB:bFace.owner,
          categoryA:aFace.category,categoryB:bFace.category,
          classification:orientation==='same'?'same-facing-overlap':'opposed-contact',
          orientations:new Set(),faceHits:0,maxOverlapSqMeters:0,
          minPlaneSeparationMm:Number.POSITIVE_INFINITY,
          faceRolesA:[],faceRolesB:[],
          facingCameraA:false,facingCameraB:false,
          materialSidesA:[],materialSidesB:[],
          depthWriteA:aFace.depthWrite!==false,
          depthWriteB:bFace.depthWrite!==false};
        pairs.set(key,record);
      }
      record.orientations.add(orientation);
      record.faceHits++;
      record.maxOverlapSqMeters=Math.max(record.maxOverlapSqMeters,overlap);
      record.minPlaneSeparationMm=Math.min(record.minPlaneSeparationMm,planeSeparation*1000);
      const pushUnique=(items:string[],value:string)=>{if(!items.includes(value))items.push(value);};
      pushUnique(record.faceRolesA,aFace.surfaceRole??'unknown');
      pushUnique(record.faceRolesB,bFace.surfaceRole??'unknown');
      pushUnique(record.materialSidesA,aFace.materialSide??'unknown');
      pushUnique(record.materialSidesB,bFace.materialSide??'unknown');
      // These flags are camera-orientation hints, not occlusion checks.
      record.facingCameraA ||= frontFacingV72B(aFace,aNorm,camera);
      record.facingCameraB ||= frontFacingV72B(bFace,bNorm,camera);
      record.depthWriteA &&= aFace.depthWrite!==false;
      record.depthWriteB &&= bFace.depthWrite!==false;
    }
  }
  const all=Array.from(pairs.values()).map(rec=>{
    const {orientations,...publicRecord}=rec;
    publicRecord.classification=orientations.size>1?'mixed-face-orientation':
      orientations.has('same')?'same-facing-overlap':'opposed-contact';
    publicRecord.maxOverlapSqMeters=Number(publicRecord.maxOverlapSqMeters.toFixed(5));
    publicRecord.minPlaneSeparationMm=Number(publicRecord.minPlaneSeparationMm.toFixed(3));
    return publicRecord;
  });
  const high=all.filter(rec=>rec.classification==='same-facing-overlap').length;
  const opposed=all.filter(rec=>rec.classification==='opposed-contact').length;
  const mixed=all.length-high-opposed;
  const priority=(rec:V72BPair)=>rec.classification==='same-facing-overlap'?0:rec.classification==='mixed-face-orientation'?1:2;
  all.sort((a,b)=>priority(a)-priority(b)||b.maxOverlapSqMeters-a.maxOverlapSqMeters||a.meshA.localeCompare(b.meshA)||a.meshB.localeCompare(b.meshB));
  if(all.length>maxReportedPairs)truncated=true;
  return {inputFaces:faces.length,pairsTested:compared,coplanarFaceHits:hits,
    uniqueMeshPairs:all.length,sameFacingPairs:high,opposedContactPairs:opposed,mixedOrientationPairs:mixed,
    reportedPairs:all.slice(0,maxReportedPairs),truncated,
    limitations:[
      'Same-facing pairs are candidates, not proven visual z-fighting: occlusion and depth-buffer data are not measured.',
      'Opposed contacts are commonly internal slab/wall junction faces, but can still be visible with double-sided materials.',
      'Pair counts deduplicate face hits, but multiple mesh pairs can describe one architectural junction.',
      'Face winding may be unreliable for nonmanifold or negative-determinant custom meshes.',
    ]};
}
