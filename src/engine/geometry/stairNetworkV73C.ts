/** TECHUVO V73C — non-mutating, level-aware stair and opening integrity audit.
 * This module diagnoses authored model connectivity; it does NOT certify
 * building-code compliance, live physics, ceiling material, or headroom.
 * Shared with all categories and customer-drawn buildings; no template IDs.
 */
import type { ArchitecturalStaircase, BuildingLevel, FloorPlan } from '../../types/architecture';
import { compileLevelCutoutsV53 } from './levelCutoutParityV53';
import { compileStairConstructionV54 } from './stairConstructionV54';
import { getStaircaseOpeningRect, type FloorRect } from './stairOpeningGeometry';

export type StairAuditSeverityV73C = 'error' | 'warning' | 'info';
export type StairAuditIssueV73C = {
  code: string;
  severity: StairAuditSeverityV73C;
  message: string;
  levelId?: string;
  staircaseId?: string;
};
export type StairConnectionAuditV73C = {
  staircaseId: string;
  staircaseType: ArchitecturalStaircase['type'];
  sourceLevelId: string;
  destinationLevelId: string;
  assemblyVersion: 'v47' | 'legacy';
  riseMeters: number | null;
  cutoutsExpected: number;
  cutoutsCompiled: number;
  structuralReview: 'passed-model-checks' | 'requires-review' | 'invalid';
};
export type StairLevelAuditV73C = {
  levelId: string;
  levelName: string;
  elevationMeters: number;
  outgoingStairs: number;
  incomingStairs: number;
  connectedToLowestLevelByStairs: boolean;
};
export type StairNetworkAuditV73C = {
  version: 'V73C';
  readonly: true;
  levelCount: number;
  stairCount: number;
  levels: StairLevelAuditV73C[];
  connections: StairConnectionAuditV73C[];
  issues: StairAuditIssueV73C[];
  totals: {errors:number;warnings:number;info:number};
  notVerified: string[];
};
const finite=(n:number)=>Number.isFinite(n);
const rectMatch=(a:FloorRect,b:FloorRect)=>
  Math.abs(a.minX-b.minX)<1e-4 && Math.abs(a.maxX-b.maxX)<1e-4 &&
  Math.abs(a.minZ-b.minZ)<1e-4 && Math.abs(a.maxZ-b.maxZ)<1e-4;

/** Produces evidence, not mutations. Missing links are *warnings*: a building
 * may intentionally rely on elevators, ramps, or other separate connectors. */
export function auditStairNetworkV73C(plan: FloorPlan): StairNetworkAuditV73C {
  const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation||a.index-b.index);
  const issues:StairAuditIssueV73C[]=[];
  const connections:StairConnectionAuditV73C[]=[];
  const byId=new Map<string,BuildingLevel>();
  const edgeMap=new Map<string,Set<string>>();
  const push=(severity:StairAuditSeverityV73C,code:string,message:string,levelId?:string,staircaseId?:string)=>
    issues.push({severity,code,message,...(levelId?{levelId}:{}),...(staircaseId?{staircaseId}:{})});
  for(const level of levels){
    if(byId.has(level.id))push('error','DUPLICATE_LEVEL_ID','Multiple levels share the same ID',level.id);
    byId.set(level.id,level);
    edgeMap.set(level.id,new Set());
    if(!finite(level.elevation))push('error','INVALID_LEVEL_ELEVATION','Level elevation is not finite',level.id);
  }
  for(let i=1;i<levels.length;i++){
    if(Math.abs(levels[i].elevation-levels[i-1].elevation)<.001)
      push('error','DUPLICATE_LEVEL_DATUM','Two levels occupy the same elevation',levels[i].id);
  }
  const cutouts=new Map<string,ReturnType<typeof compileLevelCutoutsV53>>();
  for(const level of levels){
    try{cutouts.set(level.id,compileLevelCutoutsV53(plan,level.id));}
    catch(error){
      push('error','CUTOUT_COMPILER_EXCEPTION',
        'Unable to compile level openings: '+(error instanceof Error?error.message:String(error)),level.id);
      cutouts.set(level.id,{legacy:[],linked:[],ignored:[]});
    }
  }
  const seenStairs=new Set<string>();
  for(const level of levels){
    for(const stair of level.staircases??[]){
      if(stair.visible===false)continue;
      const source=byId.get(stair.sourceLevelId),target=byId.get(stair.destinationLevelId);
      const rise=source&&target?target.elevation-source.elevation:null;
      const connection:StairConnectionAuditV73C={staircaseId:stair.id,staircaseType:stair.type,
        sourceLevelId:stair.sourceLevelId,destinationLevelId:stair.destinationLevelId,
        assemblyVersion:stair.assemblyVersion===47?'v47':'legacy',
        riseMeters:rise,cutoutsExpected:0,cutoutsCompiled:0,structuralReview:'requires-review'};
      connections.push(connection);
      if(seenStairs.has(stair.id))push('error','DUPLICATE_STAIR_ID','Visible stair ID appears more than once',level.id,stair.id);
      seenStairs.add(stair.id);
      if(stair.sourceLevelId!==level.id){
        connection.structuralReview='invalid';
        push('error','STAIR_STORED_ON_WRONG_LEVEL','Stair ownership differs from its source level',level.id,stair.id);
        continue;
      }
      if(!source||!target){
        connection.structuralReview='invalid';
        push('error','STAIR_LEVEL_NOT_FOUND','Stair references a missing source or destination level',level.id,stair.id);
        continue;
      }
      if(rise===null||!finite(rise)||rise<=0){
        connection.structuralReview='invalid';
        push('error','INVALID_STAIR_RISE','Stair must connect to a higher finite level',level.id,stair.id);
        continue;
      }
      if(!finite(stair.totalRise)||Math.abs(stair.totalRise-rise)>.01)
        push('warning','SAVED_STAIR_RISE_STALE','Saved rise differs from level elevations; geometry must derive from level datum',level.id,stair.id);
      if(stair.assemblyVersion===47){
        let compiled:ReturnType<typeof compileStairConstructionV54>;
        try{compiled=compileStairConstructionV54(stair,source,target);}
        catch(error){
          connection.structuralReview='invalid';
          push('error','STAIR_COMPILER_EXCEPTION',
            'Unable to compile stair assembly: '+(error instanceof Error?error.message:String(error)),level.id,stair.id);
          continue;
        }
        connection.cutoutsExpected=compiled.openings.length;
        connection.cutoutsCompiled=(cutouts.get(target.id)?.linked??[])
          .filter(h=>h.source==='linked-stair-v47'&&h.staircaseId===stair.id).length;
        if(compiled.issues.length){
          connection.structuralReview='invalid';
          for(const issue of compiled.issues)
            push('error','STAIR_ASSEMBLY_'+issue,'Linked stair construction returned an issue: '+issue,level.id,stair.id);
        }else if(compiled.openings.length===0||connection.cutoutsCompiled!==connection.cutoutsExpected){
          connection.structuralReview='invalid';
          push('error','STAIR_OPENING_PARITY','Compiled upper-floor openings do not match the accepted stair assembly',target.id,stair.id);
        }else connection.structuralReview='passed-model-checks';
      }else{
        const expected=getStaircaseOpeningRect(stair);
        connection.cutoutsExpected=expected?1:0;
        connection.cutoutsCompiled=expected?(cutouts.get(target.id)?.legacy.some(r=>rectMatch(r,expected))?1:0):0;
        if(!expected||!connection.cutoutsCompiled){
          connection.structuralReview='invalid';
          push('error','LEGACY_STAIR_OPENING_MISSING','Legacy stair has no matching compiled upper-floor opening',target.id,stair.id);
        }else {
          push('info','LEGACY_STAIR_REQUIRES_RUNTIME_REVIEW',
            'Bounding-box opening exists; exact tread/headroom and landing collider parity require a live review',target.id,stair.id);
        }
      }
      // Only valid authored stair connections count as traversable graph edges.
      // Legacy bounds are accepted provisionally, not physically certified.
      if(connection.structuralReview!=='invalid'){
        edgeMap.get(source.id)?.add(target.id);
        edgeMap.get(target.id)?.add(source.id);
      }
    }
  }
  // Failures ignored by the real cutout compiler must not be disguised as
  // successful floor meshes; manual holes are independent from stairs.
  for(const level of levels){
    for(const ignored of cutouts.get(level.id)?.ignored??[]){
      const linked=connections.find(s=>ignored.startsWith(s.staircaseId+':'));
      push('warning','CUTOUT_COMPILER_IGNORED',ignored,level.id,linked?.staircaseId);
    }
  }
  const visited=new Set<string>();
  if(levels.length){
    const queue=[levels[0].id];visited.add(levels[0].id);
    for(let i=0;i<queue.length;i++)for(const next of edgeMap.get(queue[i])??[]){
      if(!visited.has(next)){visited.add(next);queue.push(next);}
    }
  }
  for(let i=1;i<levels.length;i++){
    const lower=levels[i-1],upper=levels[i];
    const direct=connections.some(s=>
      (s.sourceLevelId===lower.id&&s.destinationLevelId===upper.id) ||
      (s.sourceLevelId===upper.id&&s.destinationLevelId===lower.id));
    if(!direct)push('warning','ADJACENT_LEVEL_STAIR_GAP',
      `No authored staircase directly joins ${lower.name} and ${upper.name}; other vertical access may exist`,upper.id);
    if(!visited.has(upper.id))push('warning','STAIR_NETWORK_DISCONNECTED',
      `${upper.name} is not reachable from the lowest level using authored stairs alone`,upper.id);
  }
  const levelStatus=levels.map(level=>({levelId:level.id,levelName:level.name,
    elevationMeters:level.elevation,
    outgoingStairs:connections.filter(s=>s.sourceLevelId===level.id).length,
    incomingStairs:connections.filter(s=>s.destinationLevelId===level.id).length,
    connectedToLowestLevelByStairs:visited.has(level.id)}));
  return {version:'V73C',readonly:true,levelCount:levels.length,
    stairCount:connections.length,levels:levelStatus,connections,issues,
    totals:{errors:issues.filter(i=>i.severity==='error').length,
      warnings:issues.filter(i=>i.severity==='warning').length,
      info:issues.filter(i=>i.severity==='info').length},
    notVerified:[
      'Walkthrough ascent and descent at runtime',
      'Rapier collider parity with rendered floor/slab/landing surfaces',
      'Ceiling cutout and headroom through every stair run',
      'Guardrails and jurisdiction-specific building-code compliance',
      'Other vertical access modes (elevators, ramps, escalators)'
    ]};
}
