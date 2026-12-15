// TECHUVO V53 — ONE LEVEL-TO-LEVEL OPENING DECISION.
// Every physical/visual consumer must use the same inputs. A room name alone
// cannot punch a hole through a structural floor.
import type { ArchitecturalSpace, FloorPlan } from "../../types/architecture";
import { getStaircaseOpeningRect, type FloorRect } from "./stairOpeningGeometry";
import type { FloorOpeningV24 } from "./linkedStairVoidsV24";
import {compileStairConstructionV54} from "./stairConstructionV54";
import {compileBimSlabVoidsV66} from "./slabVoidV66";

export type LevelCutoutsV53 = {
  legacy: FloorRect[];
  linked: FloorOpeningV24[];
  ignored: string[];
};
const validRect = (r: FloorRect) =>
  [r.minX, r.maxX, r.minZ, r.maxZ].every(Number.isFinite) &&
  r.maxX - r.minX > 0.001 && r.maxZ - r.minZ > 0.001;
const polygonArea = (points: readonly {x: number; y: number}[]) =>
  Math.abs(points.reduce((area, a, index) => {
    const b = points[(index + 1) % points.length];
    return area + a.x * b.y - b.x * a.y;
  }, 0) / 2);
const validLinked = (h: FloorOpeningV24) =>
  h.polygon.length >= 3 && h.polygon.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)) &&
  polygonArea(h.polygon) > 1e-5 && validRect(h.bounds);

/** A semantic "Grand Stairwell" room is NOT sufficient to erase its slab.
 * Explicit vertical voids remain voids, independent of a staircase. */
export function explicitVerticalVoidV53(space: ArchitecturalSpace): boolean {
  const named = /^(atrium|vertical shaft|open to below)$/i.test(space.name.trim());
  return space.kind === "void" || (space as ArchitecturalSpace & {openToAbove?: boolean}).openToAbove === true || named;
}

/** V73B: A room open to the sky or next story still has its own supporting floor.
 * Only an explicit 'void' space represents absent slab/floor coverage.
 * Floor/physics/stair-landing consumers must use this predicate; ceiling
 * consumers continue using explicitVerticalVoidV53 for open-to-above semantics.
 */
export function isFloorVoidV73B(space: ArchitecturalSpace): boolean {
  return space.kind === "void";
}

export function compileLevelCutoutsV53(plan: FloorPlan, targetLevelId: string): LevelCutoutsV53 {
  const levels = plan.levels ?? [];
  const target = levels.find(l => l.id === targetLevelId);
  if (!target) return {legacy: [], linked: [], ignored: ["LEVEL_NOT_FOUND"]};
  // Explicit destination IDs, not a potentially stale floor-height field, determine
  // which stair enters this level (large luxury foyers may have taller storeys).
  const lower = levels.filter(l => l.elevation < target.elevation);
  const sourceStairs = lower.flatMap(l => (l.staircases ?? [])
    .filter(s => s.visible && s.destinationLevelId === target.id)
    .map(s => ({stair:s,sourceId:l.id})));
  const legacy: FloorRect[] = [];
  const legacyIds = new Set<string>();
  for (const {stair} of sourceStairs) {
    // Linked V47 openings are explicit polygons and must not also produce a rectangle.
    if (stair.assemblyVersion === 47) continue;
    const rect = getStaircaseOpeningRect(stair);
    if (!rect || !validRect(rect)) continue;
    const key = [rect.minX,rect.maxX,rect.minZ,rect.maxZ].map(v=>v.toFixed(5)).join(':');
    if (!legacyIds.has(key)) {legacyIds.add(key); legacy.push(rect);}
  }
  // The live model is authoritative. Do NOT reuse old serialized V47 holes:
  // an edited staircase or an older release may have stored full-run cuts.
  const linked: FloorOpeningV24[] = [], ignored: string[] = [];
  const seen = new Set<string>();
  for (const {stair,sourceId} of sourceStairs) {
    if (stair.assemblyVersion !== 47) continue;
    const source=levels.find(l=>l.id===sourceId);
    if (!source) continue;
    const result=compileStairConstructionV54(stair,source,target);
    if(result.issues.length){ignored.push(`${stair.id}:STAIR_GEOMETRY_INVALID:${result.issues.join(',')}`);continue;}
    for(const opening of result.openings){
      if(seen.has(opening.id))continue;
      seen.add(opening.id);linked.push(opening);
    }
  }
  for (const opening of target.floorOpenings ?? []) {
    if(opening.source==='linked-stair-v47') {
      // Its geometry is rebuilt above from the actual staircase path.
      if(!sourceStairs.some(({stair})=>stair.id===opening.staircaseId&&stair.assemblyVersion===47))
        ignored.push(`${opening.id}:ORPHAN_LINKED_STAIR`);
      continue;
    }
    if (!validLinked(opening)) {ignored.push(`${opening.id}:INVALID_OPENING`);continue;}
    if(opening.source==='linked-stair-v24'&&!sourceStairs.some(({stair,sourceId})=>
       stair.id===opening.staircaseId&&stair.assemblyVersion!==47&&sourceId===opening.sourceLevelId)) {
      ignored.push(`${opening.id}:ORPHAN_LINKED_STAIR`);continue;
    }
    if (seen.has(opening.id)) {ignored.push(`${opening.id}:DUPLICATE_OPENING`);continue;}
    seen.add(opening.id);linked.push(opening);
  }
  // Explicit authoring and requested vertical cores share this same per-level
  // decision. Every existing slab/finish/collider consumer receives them.
  const bimVoids=compileBimSlabVoidsV66(plan,targetLevelId);
  ignored.push(...bimVoids.issues);
  for(const hole of bimVoids.cuts){
    if(seen.has(hole.id)){ignored.push(`${hole.id}:DUPLICATE_OPENING`);continue;}
    seen.add(hole.id);linked.push(hole);
  }
  return {legacy, linked, ignored};
}
