import type { Triangle, Vertex } from './roofSectionSolver';

/** A closed roof *surface shell*: top, underside, exposed sides. World units: metres.
 * Geometry is display-oriented; not a building-physics collider or structural analysis.
 * It assumes the incoming top envelope has consistent, non-self-intersecting triangles.
 */
export type SolidTriangle = { kind:'top'|'underside'|'edge'; vertices:[Vertex,Vertex,Vertex]; sectionId:string; materialId:string };
export type SolidIssue = { code:'invalid-thickness'|'non-finite'|'degenerate'|'non-manifold-edge'|'t-junction'; message:string };
export type SolidResult = { triangles:SolidTriangle[]; issues:SolidIssue[]; perimeterSegments:number; volumeEstimate:number };
const EPS=1e-6;
const pointKey=(v:Vertex)=>[v.x,v.y,v.z].map(n=>Math.round(n/EPS)).join(':');
const edgeKey=(a:Vertex,b:Vertex)=>[pointKey(a),pointKey(b)].sort().join('|');
const cross=(a:Vertex,b:Vertex,c:Vertex)=>{
 const ab=[b.x-a.x,b.y-a.y,b.z-a.z],ac=[c.x-a.x,c.y-a.y,c.z-a.z];
 const v=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
 return Math.hypot(...v);
};
const tri=(kind:SolidTriangle['kind'],v:[Vertex,Vertex,Vertex],t:Triangle):SolidTriangle=>({kind,vertices:v,sectionId:t.sectionId,materialId:t.materialId});
const bottom=(v:Vertex,thickness:number):Vertex=>({x:v.x,y:v.y,z:v.z-thickness});
function liesInside(a:Vertex,b:Vertex,p:Vertex){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 const dp=[p.x-a.x,p.y-a.y,p.z-a.z],d2=dx*dx+dy*dy+dz*dz;
 if(d2<EPS*EPS)return false;
 const u=(dp[0]*dx+dp[1]*dy+dp[2]*dz)/d2;
 return u>EPS&&u<1-EPS && Math.hypot(dp[0]-u*dx,dp[1]-u*dy,dp[2]-u*dz)<EPS*4;
}
/**
 * Reject invalid topology instead of manufacturing misleading "watertight" faces.
 * A T-junction between triangles means more mesh healing is required upstream.
 */
export function buildRoofSurfaceShell(source:Triangle[],thickness=0.18):SolidResult {
 const issues:SolidIssue[]=[],out:SolidTriangle[]=[],edges=new Map<string,{a:Vertex;b:Vertex;count:number;t:Triangle}>();
 if(!Number.isFinite(thickness)||thickness<0.02||thickness>2){
  return {triangles:[],issues:[{code:'invalid-thickness',message:'Roof thickness must be between 0.02 and 2 metres'}],perimeterSegments:0,volumeEstimate:0};
 }
 let volumeEstimate=0;
 for(const t of source){
  const v=t.vertices;
  if(v.some(p=>![p.x,p.y,p.z].every(Number.isFinite))){issues.push({code:'non-finite',message:'A roof triangle contains non-finite coordinates'});continue;}
  if(cross(...v)<EPS){issues.push({code:'degenerate',message:'A roof triangle has zero area'});continue;}
  out.push(tri('top',v,t));
  const under=v.map(p=>bottom(p,thickness)) as [Vertex,Vertex,Vertex];
  out.push(tri('underside',[under[2],under[1],under[0]],t));
  const planarArea=Math.abs((v[1].x-v[0].x)*(v[2].y-v[0].y)-(v[1].y-v[0].y)*(v[2].x-v[0].x))/2;
  volumeEstimate+=planarArea*thickness;
  for(let i=0;i<3;i++){
   const a=v[i],b=v[(i+1)%3],key=edgeKey(a,b),existing=edges.get(key);
   if(existing){existing.count++;}else edges.set(key,{a,b,count:1,t});
  }
 }
 const vertices=source.flatMap(t=>t.vertices);
 for(const e of edges.values()){
  if(e.count>2)issues.push({code:'non-manifold-edge',message:'More than two triangles share the same roof edge'});
  if(e.count===1&&vertices.some(p=>liesInside(e.a,e.b,p))){
   issues.push({code:'t-junction',message:'A triangle endpoint lies within another edge; top envelope must be retessellated'});
  }
 }
 if(issues.length)return {triangles:[],issues,perimeterSegments:0,volumeEstimate:0};
 let perimeterSegments=0;
 for(const e of edges.values())if(e.count===1){
  perimeterSegments++;
  const a=e.a,b=e.b,aa=bottom(a,thickness),bb=bottom(b,thickness);
  out.push(tri('edge',[a,b,bb],e.t));out.push(tri('edge',[a,bb,aa],e.t));
 }
 return {triangles:out,issues,perimeterSegments,volumeEstimate};
}
