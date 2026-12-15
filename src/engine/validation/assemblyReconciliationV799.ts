import {auditFloorOwnershipV8016B12} from './floorOwnershipGateV8016B12';
/**
 * V79.9 — headless floor/ceiling/roof dependency parity after wall edits.
 *
 * This does not modify structural geometry, assign load-bearing status, or certify
 * roof junctions. The rendering compilers already regenerate derived meshes from
 * the canonical plan: this audit checks their candidate inputs/output before a
 * wall transaction is committed, and detects explicitly orphaned roof controls.
 *
 * Errors are narrowly limited to provable geometry/data defects. An incomplete
 * drawing, unresolved roof junction, or ceiling fallback remains a review item.
 */
import type {FloorPlan,Point2D,Wall} from '../../types/architecture';
import {compileLevelSlabAssemblyV73P} from '../geometry/slabConstructionV73P';
import {compileCeilingEnvelopeV41} from '../geometry/ceilingEnvelopeV41';
import {compileBuildingTopologyV30A} from '../geometry/buildingTopologyV30A';

export type AssemblyFindingV799={
  severity:'error'|'review';code:string;owner:string;message:string;levelId?:string;overlapM2?:number;
};
export type AssemblyAuditV799={
  version:'79.9';units:'meters';findings:AssemblyFindingV799[];
  inspectedLevels:number;acceptedFloorRegions:number;ceilingZones:number;
  constructionApproved:false;
};
const EPS=0.005;
const finite=(x:number)=>Number.isFinite(x);
function area(points:readonly Point2D[]):number{
  if(points.length<3)return 0;
  return Math.abs(points.reduce((a,p,i)=>{
    const q=points[(i+1)%points.length];
    return a+p.x*q.y-q.x*p.y;
  },0))/2;
}
function wallIds(plan:FloorPlan):Map<string,Set<string>>{
  const result=new Map<string,Set<string>>();
  if(!plan.levels?.length){result.set(plan.activeLevelId??'legacy',new Set(plan.walls.map(w=>w.id)));return result;}
  for(const level of plan.levels){
    const walls=level.id===plan.activeLevelId?plan.walls:level.walls;
    result.set(level.id,new Set(walls.map(w=>w.id)));
  }
  return result;
}
function ownerFromRoofKey(key:string):{levelId:string;wallId:string}|null{
  const at=key.indexOf('::');
  if(at<1||at===key.length-2)return null;
  try{return {levelId:decodeURIComponent(key.slice(0,at)),wallId:decodeURIComponent(key.slice(at+2))};}
  catch{return null;}
}
function wallShapeSignature(w:Wall):string{
  return [w.id,w.start.x,w.start.y,w.end.x,w.end.y,w.thickness,w.height,
    w.curveControl?.x??'',w.curveControl?.y??''].join(':');
}
/** Walls may be painted without changing construction; avoids expensive audits. */
export function constructionGeometryChangedV799(before:FloorPlan,after:FloorPlan):boolean{
  const ids=[...new Set([...(before.levels??[]).map(l=>l.id),...(after.levels??[]).map(l=>l.id)])];
  if(ids.length===0){
    return before.walls.length!==after.walls.length||
      before.walls.some((w,i)=>wallShapeSignature(w)!==wallShapeSignature(after.walls[i]));
  }
  for(const id of ids){
    const a=before.levels?.find(l=>l.id===id),b=after.levels?.find(l=>l.id===id);
    if(!a||!b)return true;
    const wa=id===before.activeLevelId?before.walls:a.walls;
    const wb=id===after.activeLevelId?after.walls:b.walls;
    if(wa.length!==wb.length||wa.some((w,i)=>wallShapeSignature(w)!==wallShapeSignature(wb[i])))return true;
    if(a.elevation!==b.elevation||a.height!==b.height)return true;
  }
  return false;
}

/** Same accepted V73P + V41/V30A compilers used by the live scene. */
export function auditAssembliesV799(plan:FloorPlan):AssemblyAuditV799{
  const findings:AssemblyFindingV799[]=[];
  const add=(severity:AssemblyFindingV799['severity'],code:string,owner:string,message:string,levelId?:string)=>{
    findings.push({severity,code,owner,message,levelId});
  };
  const levels=plan.levels?.length?plan.levels.map(l=>l.id):['legacy'];
  // Limit expensive diagnostics on malformed/unbounded imported files; flag the
  // skipped checks rather than pretending their geometry has been verified.
  const totalWalls=plan.levels?.length?plan.levels.reduce((n,l)=>n+l.walls.length,0):plan.walls.length;
  if(levels.length>12||totalWalls>400){
    add('review','ASSEMBLY_AUDIT_COMPLEXITY_LIMIT','building',
      `Assembly parity skipped for ${levels.length} levels / ${totalWalls} walls; inspect manually.`);
    return {version:'79.9',units:'meters',findings,inspectedLevels:0,acceptedFloorRegions:0,
      ceilingZones:0,constructionApproved:false};
  }
  let acceptedFloorRegions=0;
  for(const levelId of levels){
    try{
      const assembly=compileLevelSlabAssemblyV73P(plan,levelId);
      for(const region of assembly.regions){
        if(!finite(region.area)||region.area<=.02||
           !region.boundary.every(p=>finite(p.x)&&finite(p.y))||
           Math.abs(area(region.boundary)-region.area)>.025){
          add('error','SLAB_REGION_INVALID',`${levelId}/${region.id}`,
            `Accepted floor region ${region.id} has nonfinite, degenerate or inconsistent square-meter area.`,levelId);
        }
      }
      acceptedFloorRegions+=assembly.regions.length;
      for(const finding of auditFloorOwnershipV8016B12(levelId,assembly.regions))
        findings.push({...finding,severity:'error',levelId});
      for(const problem of assembly.rejectedCutouts){
        add('error','SLAB_CUTOUT_REJECTED',`${levelId}/${problem}`,
          `The canonical slab compiler rejected a cutout: ${problem}`,levelId);
      }
      for(const issue of assembly.issues){
        // The floor compiler intentionally reports some nonfatal saved-space
        // semantics. A newly invalid/duplicate authored floor is provable;
        // partial room matches require review, not speculative auto-repair.
        const structural=/:INVALID_FLOOR_BOUNDARY$|:DUPLICATE_SAVED_FLOOR$/.test(issue);
        add(structural?'error':'review',structural?'SLAB_SAVED_REGION_INVALID':'SLAB_REGION_REVIEW',
          `${levelId}/${issue}`,`Floor region compiler: ${issue}.`,levelId);
      }
    }catch(e){
      add('error','SLAB_ASSEMBLY_FAILED',levelId,
        `Canonical slab assembly failed for ${levelId}: ${e instanceof Error?e.message:'unknown error'}`,levelId);
    }
  }
  let ceilingZones=0;
  if(plan.levels?.length){
    try{
      const ceiling=compileCeilingEnvelopeV41(plan);
      ceilingZones=ceiling.zones.length;
      for(const zone of ceiling.zones){
        if(!finite(zone.elevation)||!finite(zone.areaM2)||zone.areaM2<=EPS)
          add('error','CEILING_ZONE_INVALID',`${zone.levelId}/${zone.id}`,
            'A derived ceiling has a nonfinite elevation or nonpositive area.',zone.levelId);
      }
      for(const issue of ceiling.issues){
        add('review','CEILING_ENVELOPE_REVIEW',`ceiling/${issue}`,
          `Ceiling envelope compiler requires review: ${issue}.`);
      }
      if(!ceiling.ok&&plan.levels.some(l=>l.walls.length>=4))
        add('review','CEILING_NOT_COMPILED','ceiling',
          'No complete V41 ceiling was accepted. Sketches remain editable; finish construction before export.');
    }catch(e){
      add('review','CEILING_COMPILER_REVIEW','ceiling',
        `Ceiling construction could not be assessed: ${e instanceof Error?e.message:'unknown error'}.`);
    }
  }
  // Roof area settings are anchored to actual wall IDs. Deleting the owner
  // cannot silently convert an authored independent pitch into global defaults.
  const ids=wallIds(plan);
  for(const key of Object.keys(plan.roof?.areaOverrides??{})){
    const parsed=ownerFromRoofKey(key);
    if(!parsed){
      add('review','ROOF_AREA_KEY_REVIEW',`roof/${key}`,
        'Roof area key is not in the canonical level::wall format; verify its ownership.');
    }else if(!ids.get(parsed.levelId)?.has(parsed.wallId)){
      add('error','ROOF_AREA_OWNER_MISSING',`roof/${key}`,
        `Authored roof setting ${key} has no surviving host wall. Reassign or remove the setting before editing this roof.`,parsed.levelId);
    }
  }
  if(plan.roof){
    try{
      const topology=compileBuildingTopologyV30A(plan);
      // Topology can be transient during wall drawing. Never block a new wall
      // merely because the shape is not yet enclosed.
      if(!topology.safeToCompileRoof)
        add('review','ROOF_TOPOLOGY_UNRESOLVED','roof',
          'Roof source wall topology is incomplete/ambiguous; it cannot be treated as a validated roof connection.');
      if(plan.roof.footprint?.length)
        add('review','MANUAL_ROOF_FOOTPRINT_REVIEW','roof',
          'Manual roof footprint is independent of walls and must be reviewed after wall movement.');
    }catch{
      add('review','ROOF_TOPOLOGY_AUDIT_FAILED','roof',
        'Roof wall topology could not be compiled for review.');
    }
  }
  return {version:'79.9',units:'meters',findings,inspectedLevels:levels.length,
    acceptedFloorRegions,ceilingZones,constructionApproved:false};
}
