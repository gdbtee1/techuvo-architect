/** Pure geometry foundation for Techuvo Architect. No React, store, or Three.js coupling. */
export type Point = { x:number; y:number };
export type RoofEdgeKind = 'eave'|'gable'|'hip'|'valley'|'parapet';
export type RoofStyle = 'flat'|'gable'|'hip'|'shed'|'multi-slope';
export type RoofEdge = {id:string; kind:RoofEdgeKind; overhang:number};
export type RoofSection = {id:string; levelId:string; footprint:Point[]; style:RoofStyle; pitchDegrees:number; eaveHeight:number; ridgeOffset:number; edges:RoofEdge[]; materialId:string;};
export type BuildingLevel = {id:string; elevation:number; wallHeight:number; roofBearingOffset?:number; hasRoof:boolean};
export type RoofIssue = {severity:'error'|'warning'; code:string; sectionId?:string; message:string};
export type RoofModel = {sections:RoofSection[]; issues:RoofIssue[]};
const EPS=1e-7;
export const distance=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y);
export function signedArea(p:Point[]):number {return p.reduce((s,v,i)=>{const w=p[(i+1)%p.length];return s+v.x*w.y-w.x*v.y},0)/2}
const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const onSegment=(a:Point,b:Point,p:Point)=>Math.abs(cross(a,b,p))<EPS&&p.x>=Math.min(a.x,b.x)-EPS&&p.x<=Math.max(a.x,b.x)+EPS&&p.y>=Math.min(a.y,b.y)-EPS&&p.y<=Math.max(a.y,b.y)+EPS;
export function segmentsIntersect(a:Point,b:Point,c:Point,d:Point):boolean {
 const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
 if((x>EPS&&y< -EPS||x< -EPS&&y>EPS)&&(z>EPS&&w< -EPS||z< -EPS&&w>EPS))return true;
 return onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b);
}
export function validateSection(section:RoofSection):RoofIssue[] {
 const issues:RoofIssue[]=[]; const add=(code:string,message:string)=>issues.push({severity:'error',code,sectionId:section.id,message});
 const p=section.footprint; const n=p.length;
 if(n<3){add('VERTEX_COUNT','A roof section needs at least three vertices');return issues;}
 if(p.some(v=>!Number.isFinite(v.x)||!Number.isFinite(v.y)))add('INVALID_COORDINATE','Roof coordinates must be finite');
 if(!Number.isFinite(section.eaveHeight)||section.eaveHeight<0)add('INVALID_EAVE','Eave height must be finite and nonnegative');
 if(!Number.isFinite(section.pitchDegrees)||section.pitchDegrees<0||section.pitchDegrees>70)add('INVALID_PITCH','Pitch must be between 0 and 70 degrees');
 if(section.style!=='flat'&&section.pitchDegrees<1)add('FLAT_PITCH','Pitched roofs require at least 1 degree');
 if(!Number.isFinite(section.ridgeOffset))add('INVALID_RIDGE_OFFSET','Ridge offset must be finite');
 if(section.edges.length!==n)add('EDGE_COUNT','Exactly one roof edge property is required per footprint segment');
 if(section.edges.some(e=>!Number.isFinite(e.overhang)||e.overhang<0||e.overhang>3))add('INVALID_OVERHANG','Overhang must be between 0 and 3 metres');
 if(Math.abs(signedArea(p))<0.1)add('SMALL_AREA','Roof footprint must enclose at least 0.1 square metre');
 for(let i=0;i<n;i++) if(distance(p[i],p[(i+1)%n])<0.1)add('SHORT_EDGE',`Edge ${i} is shorter than 0.1m`);
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++) {
  if(j===i+1||(i===0&&j===n-1))continue;
  if(segmentsIntersect(p[i],p[(i+1)%n],p[j],p[(j+1)%n]))add('SELF_INTERSECTION',`Edges ${i} and ${j} intersect`);
 }
 return issues;
}
export function roofBearingElevation(levels:BuildingLevel[],levelId:string):number {
 const l=levels.find(q=>q.id===levelId);
 if(!l)throw new Error(`Missing roof level ${levelId}`);
 if(!l.hasRoof)throw new Error(`Level ${levelId} is not marked as roof-bearing`);
 const values=[l.elevation,l.wallHeight,l.roofBearingOffset??0];
 if(values.some(v=>!Number.isFinite(v)))throw new Error('Non-finite level height');
 if(l.wallHeight<=0)throw new Error('Wall height must be positive');
 return l.elevation+l.wallHeight+(l.roofBearingOffset??0);
}
export function sectionAtLevel(section:Omit<RoofSection,'eaveHeight'>, levels:BuildingLevel[]):RoofSection {
 return {...section,eaveHeight:roofBearingElevation(levels,section.levelId)};
}
export function moveVertex(section:RoofSection,index:number,next:Point):RoofSection {
 if(index<0||index>=section.footprint.length)throw new Error('Invalid vertex index');
 const footprint=section.footprint.map((p,i)=>i===index?{...next}:p);
 const candidate={...section,footprint};const issues=validateSection(candidate);
 if(issues.some(x=>x.severity==='error'))throw new Error(issues.map(x=>x.code).join(', '));
 return candidate;
}
export function insertVertex(section:RoofSection,edgeIndex:number,point:Point):RoofSection {
 if(edgeIndex<0||edgeIndex>=section.footprint.length)throw new Error('Invalid edge index');
 const footprint=[...section.footprint];footprint.splice(edgeIndex+1,0,point);
 const edges=[...section.edges];const edge=edges[edgeIndex];edges.splice(edgeIndex+1,0,{...edge,id:`${edge.id}-split`});
 const candidate={...section,footprint,edges};const issues=validateSection(candidate);
 if(issues.length)throw new Error(issues.map(x=>x.code).join(', '));
 return candidate;
}
export function validateRoofModel(sections:RoofSection[],levels:BuildingLevel[]):RoofModel {
 const issues=sections.flatMap(validateSection);const ids=new Set<string>();
 for(const s of sections){if(ids.has(s.id))issues.push({severity:'error',code:'DUPLICATE_ID',sectionId:s.id,message:'Duplicate roof section ID'});ids.add(s.id);
  const level=levels.find(x=>x.id===s.levelId);
  if(!level)issues.push({severity:'error',code:'MISSING_LEVEL',sectionId:s.id,message:'Roof section references a missing building level'});
  else if(s.eaveHeight<level.elevation+level.wallHeight-0.01)issues.push({severity:'warning',code:'LOW_ROOF',sectionId:s.id,message:'Roof eave is below the top of the supporting walls'});
 }
 return {sections,issues};
}
/** A read-only prerequisite check. Explicitly not a valley/plane trimming solver. */
export function intersectionPrerequisites(a:RoofSection,b:RoofSection):RoofIssue[] {
 const issues:RoofIssue[]=[];
 if(validateSection(a).length||validateSection(b).length)issues.push({severity:'error',code:'INVALID_SECTION',message:'Validate roof sections before connecting'});
 if(a.id===b.id)issues.push({severity:'error',code:'SAME_SECTION',message:'Cannot intersect a roof section with itself'});
 if(a.levelId!==b.levelId)issues.push({severity:'warning',code:'DIFFERENT_LEVELS',message:'Sections belong to different levels; connection needs explicit elevation logic'});
 return issues;
}
