/** TECHUVO V80.10: template-independent construction-envelope acceptance contract.
 * This analyzes the *wall-derived* topology used by V39-V41. It never builds
 * meshes, mutates a customer plan, changes requested pitch or approves a render.
 * It is deliberately not a substitute for a future continuous watertightness gate.
 */
export type PointV8010={x:number;y:number};
export type RoofTopologyInputV8010={safeToCompileRoof:boolean;levels:readonly {
  id:string;elevation:number;height:number;readyForRoof?:boolean;
  boundaries:readonly {id:string;kind:'outer'|'hole';points:readonly PointV8010[]}[];
}[];issues?:readonly {code:string;severity:'error'|'warning';levelId:string}[]};
export type RoofCandidateInputV8010={roof:unknown|null;
  report:{accepted:boolean;uncoveredSamples:number;unclassifiedTopSeams:number;
    unsupportedSupportSegments:number;unresolvedUpperWallSegments:number;
    unresolvedJunctions:readonly unknown[];rejectedReasonCodes:readonly string[]};
  wingV41:{status:'constructed'|'v40-fallback';reasonCodes:readonly string[]};
  resolution:{requiresApproval:boolean;orphanedAreaSettings:readonly string[]};
};
export type RoofSupportSpanV8010={levelId:string;ringId:string;edgeKey:string;
  a:PointV8010;b:PointV8010;lengthMeters:number;levelElevation:number;nominalLevelTop:number};
export type RoofAcceptanceV8010={schemaVersion:'80.10';
  state:'rejected'|'requires-approval'|'candidate-pass';
  acceptedForPreview:boolean;productionApproved:false;
  issues:{code:string;severity:'error'|'warning'|'info';message:string}[];
  supportSpanCount:number;supportLengthMeters:number;
  topologySignature:string;
  supportSpans:RoofSupportSpanV8010[];
  constraints:{closureProof:'not-established';structuralProof:'not-established';roofRendererPromoted:false};
};
const MAX_SPANS=8000,MAX_COORD=100000,TOL=0.0001;
const round=(n:number)=>Math.round(n*10000)/10000;
const point=(p:PointV8010):PointV8010=>({x:round(p.x),y:round(p.y)});
const ptkey=(p:PointV8010)=>`${round(p.x)},${round(p.y)}`;
const edgekey=(a:PointV8010,b:PointV8010)=>[ptkey(a),ptkey(b)].sort().join('|');
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,'0');};
/** A shared, deterministic map of actual exterior support edges across every level.
 * Ring order, direction and starting vertex do not influence the signature.
 * Does not confuse an upper story's perimeter with a lower roof closure.
 */
export function roofSupportTopologyV8010(topology:RoofTopologyInputV8010):{
  spans:RoofSupportSpanV8010[];lengthMeters:number;signature:string;error:string|null
}{
  const spans:RoofSupportSpanV8010[]=[];
  if(!topology||!Array.isArray(topology.levels)||topology.levels.length>32)
    return {spans:[],lengthMeters:0,signature:'invalid',error:'INVALID_TOPOLOGY_LEVELS'};
  for(const level of topology.levels){
    if(!Array.isArray(level.boundaries)||!Number.isFinite(level.elevation)||!Number.isFinite(level.height)||level.height<=0)
      return {spans:[],lengthMeters:0,signature:'invalid',error:'INVALID_LEVEL_HEIGHT'};
    for(const ring of level.boundaries){
      if(ring.kind!=='outer')continue;
      if(ring.points.length<3||ring.points.length>2500)
        return {spans:[],lengthMeters:0,signature:'invalid',error:'INVALID_ROOF_SUPPORT_RING'};
      for(let i=0;i<ring.points.length;i++){
        const rawA=ring.points[i],rawB=ring.points[(i+1)%ring.points.length];
        if([rawA.x,rawA.y,rawB.x,rawB.y].some(v=>!Number.isFinite(v)||Math.abs(v)>MAX_COORD))
          return {spans:[],lengthMeters:0,signature:'invalid',error:'INVALID_SUPPORT_COORDINATES'};
        const a=point(rawA),b=point(rawB),length=Math.hypot(b.x-a.x,b.y-a.y);
        if(length<TOL)return {spans:[],lengthMeters:0,signature:'invalid',error:'ZERO_LENGTH_SUPPORT_EDGE'};
        spans.push({levelId:level.id,ringId:ring.id,edgeKey:`${level.id}:${edgekey(a,b)}`,
          a,b,lengthMeters:round(length),levelElevation:level.elevation,
          nominalLevelTop:round(level.elevation+level.height)});
        if(spans.length>MAX_SPANS)
          return {spans:[],lengthMeters:0,signature:'invalid',error:'SUPPORT_EDGE_LIMIT'};
      }
    }
  }
  spans.sort((a,b)=>a.edgeKey.localeCompare(b.edgeKey));
  return {spans,lengthMeters:round(spans.reduce((sum,s)=>sum+s.lengthMeters,0)),
    signature:hash(spans.map(s=>`${s.edgeKey}@${round(s.levelElevation)}:${round(s.nominalLevelTop)}`).join(';')),error:null};
}
/** Acceptance is never assumed from a closed roof mesh or a V40 fallback. */
export function assessRoofAssemblyV8010(
  topology:RoofTopologyInputV8010,candidate:RoofCandidateInputV8010
):RoofAcceptanceV8010{
  const support=roofSupportTopologyV8010(topology);
  const issues:RoofAcceptanceV8010['issues']=[];
  const add=(code:string,severity:'error'|'warning'|'info',message:string)=>issues.push({code,severity,message});
  if(support.error)add(support.error,'error','Exterior wall topology cannot be normalized safely.');
  if(!topology.safeToCompileRoof)add('INVALID_WALL_TOPOLOGY','error','The wall compiler has rejected this construction topology.');
  if(!support.spans.length)add('NO_SUPPORT_ENVELOPE','error','No closed exterior support ring exists for this building.');
  if(!candidate.roof)add('NO_CONNECTED_ROOF_MESH','error','No connected roof surface was emitted.');
  if(!candidate.report.accepted)add('ENVELOPE_GEOMETRY_REJECTED','error',
    `Roof gate rejected geometry: ${candidate.report.rejectedReasonCodes.join(', ')||'unknown reason'}`);
  if(candidate.wingV41.status!=='constructed')add('V40_COMPATIBILITY_FALLBACK','error',
    `Advanced roof fell back to V40: ${candidate.wingV41.reasonCodes.join(', ')||'unreported'}`);
  const counts:readonly [string,number][]=[
    ['UNCOVERED_ROOF_SAMPLES',candidate.report.uncoveredSamples],
    ['UNCLASSIFIED_ROOF_SEAMS',candidate.report.unclassifiedTopSeams],
    ['UNSUPPORTED_SUPPORT_SEGMENTS',candidate.report.unsupportedSupportSegments],
    ['UNRESOLVED_UPPER_STORY_CONNECTIONS',candidate.report.unresolvedUpperWallSegments],
    ['UNRESOLVED_JUNCTIONS',candidate.report.unresolvedJunctions.length],
  ];
  for(const [code,count] of counts)if(!Number.isFinite(count)||count<0||count>0)
    add(code,'error',`${count} unresolved geometry obligations`);
  if(candidate.resolution.orphanedAreaSettings.length)add('ROOF_AREA_ANCHOR_LOST','error',
    `${candidate.resolution.orphanedAreaSettings.length} authored roof control(s) have lost their owning wall.`);
  if(candidate.resolution.requiresApproval)add('PITCH_APPROVAL_REQUIRED','warning',
    'Candidate adjusts the customer requested roof pitch; no saved values are changed.');
  add('PHYSICAL_ENCLOSURE_UNVERIFIED','info',
    'Geometry sampling does not certify a watertight enclosure, roof/wall seal, per-wall top alignment or structural design.');
  const hard=issues.some(i=>i.severity==='error');
  return {schemaVersion:'80.10',state:hard?'rejected':candidate.resolution.requiresApproval?'requires-approval':'candidate-pass',
    acceptedForPreview:!hard,productionApproved:false,issues,supportSpanCount:support.spans.length,
    supportLengthMeters:support.lengthMeters,topologySignature:support.signature,
    supportSpans:support.spans,constraints:{closureProof:'not-established',structuralProof:'not-established',roofRendererPromoted:false}};
}
