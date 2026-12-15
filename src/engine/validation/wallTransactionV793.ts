/** V79.3 — conservative, read-only wall-edit transaction gate.
 * The active floor's authored coordinates remain authoritative. This gate checks
 * measured geometry and rejects newly introduced critical defects before a
 * single Zustand history/autosave commit. It does NOT validate structural,
 * staircase headroom, roof engineering or local code compliance.
 */
import type { FloorPlan, Opening, Wall } from '../../types/architecture';
import { wallArcLength } from '../geometry/curvedWall';
import { auditBuildingIntegrityV792, type IntegrityFindingV792 } from './buildingIntegrityV792';
import {reviewDependencyChangeV795} from './constructionDependenciesV795';

export type WallTransactionKindV793 = 'add' | 'update' | 'delete';
export type WallTransactionResultV793 = {
  accepted: boolean;
  code: string;
  message: string;
  introduced: string[];
  existingCriticalCount: number;
  candidateCriticalCount: number;
};
export type WallEditFeedbackV793 = {kind:WallTransactionKindV793;code:string;message:string;at:string};
const EPS = 0.001;
const MIN_END_CLEARANCE = 0.15;
const MIN_OPENING_GAP = 0.15;
const MUST_NOT_INTRODUCE = new Set(['CROSSING_WALLS','NEAR_MISS_JUNCTION']);
function findingKey(f: IntegrityFindingV792):string {
  // Include the message: two distinct collisions can share the same wall ID.
  return [f.levelId??'',f.code,f.objectId??'',f.message].join('\u0000');
}
function reject(code:string,message:string,existingCriticalCount:number,candidateCriticalCount:number,introduced:string[]=[]):WallTransactionResultV793{
  return {accepted:false,code,message,existingCriticalCount,candidateCriticalCount,introduced};
}
function numeric(x:number){return Number.isFinite(x);}
function checkOpeningClearances(walls:Wall[], openings:Opening[], affected:Set<string>):string|null{
  const byWall = new Map<string, Opening[]>();
  for(const opening of openings){
    if(!affected.has(opening.wallId))continue;
    const wall=walls.find(w=>w.id===opening.wallId);
    if(!wall)return `Hosted opening ${opening.id} lost its wall.`;
    const length=wallArcLength(wall);
    if(![length, opening.offset,opening.width,opening.height,opening.sillHeight].every(numeric) ||
       opening.width<0.3 || opening.height<0.3 || opening.sillHeight<0 ||
       opening.offset-opening.width/2<MIN_END_CLEARANCE-EPS ||
       opening.offset+opening.width/2>length-MIN_END_CLEARANCE+EPS ||
       opening.height+opening.sillHeight>wall.height+EPS){
      return `Opening ${opening.id} would no longer fit on its host wall with 150 mm end clearance.`;
    }
    if(opening.type==='door' && opening.sillHeight>EPS)return `Door ${opening.id} has a nonzero sill.`;
    byWall.set(opening.wallId,[...(byWall.get(opening.wallId)??[]),opening]);
  }
  for(const group of byWall.values()){
    for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
      const a=group[i],b=group[j];
      const separation=Math.max(a.offset-a.width/2,b.offset-b.width/2)-Math.min(a.offset+a.width/2,b.offset+b.width/2);
      if(separation< MIN_OPENING_GAP-EPS)return `Host openings ${a.id} and ${b.id} are less than 150 mm apart.`;
    }
  }
  return null;
}

/** Pure candidate review; no mutation. Baseline defects elsewhere don't freeze unrelated edits. */
export function reviewWallTransactionV793(
  before:FloorPlan, candidate:FloorPlan, kind:WallTransactionKindV793, affectedIds:readonly string[],
): WallTransactionResultV793 {
  const baseline=auditBuildingIntegrityV792(before);
  const after=auditBuildingIntegrityV792(candidate);
  const baselineKeys=new Set(baseline.findings
    .filter(f=>f.severity==='error'||MUST_NOT_INTRODUCE.has(f.code)).map(findingKey));
  const newlyIntroduced=after.findings.filter(f=>
    (f.severity==='error'||MUST_NOT_INTRODUCE.has(f.code))&&!baselineKeys.has(findingKey(f)));
  if(newlyIntroduced.length){
    const first=newlyIntroduced[0];
    return reject(first.code,first.message,baseline.errors,after.errors,newlyIntroduced.map(f=>f.code));
  }
  // Check active-level dependent hosted openings, even if the V79.2 audit
  // accepted an opening at the very tip of a wall. Other levels remain untouched.
  const baselineWalls=new Map(before.walls.map(w=>[w.id,w]));
  const affected=new Set(affectedIds.filter(id=>{
    const prev=baselineWalls.get(id),next=candidate.walls.find(w=>w.id===id);
    return !prev||!next||prev.start.x!==next.start.x||prev.start.y!==next.start.y||
      prev.end.x!==next.end.x||prev.end.y!==next.end.y||prev.height!==next.height||
      prev.curveControl?.x!==next.curveControl?.x||prev.curveControl?.y!==next.curveControl?.y;
  }));
  if(kind!=='delete'){
    const problem=checkOpeningClearances(candidate.walls,candidate.openings,affected);
    if(problem)return reject('OPENING_CLEARANCE',problem,baseline.errors,after.errors);
  }
  const seen=new Set<string>();
  for(const wall of candidate.walls){
    if(seen.has(wall.id))return reject('DUPLICATE_WALL_ID','A wall identifier would be duplicated.',baseline.errors,after.errors);
    seen.add(wall.id);
  }
  const dependencies=reviewDependencyChangeV795(before,candidate);
  if(!dependencies.accepted)
    return reject(dependencies.code,dependencies.message,baseline.errors,after.errors,dependencies.introduced.map(f=>f.code));
  return {accepted:true,code:'ACCEPTED',message:'Wall and checked dependent construction geometry passed. Structural, roof and headroom review remain required.',
    introduced:[],existingCriticalCount:baseline.errors,candidateCriticalCount:after.errors};
}
