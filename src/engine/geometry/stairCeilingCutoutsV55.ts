/** V55: stair-owned openings for CEILING surfaces. A ceiling may be LOWER
 * than the slab above it. Cutting it at the upper slab threshold leaves a
 * floating ceiling across the staircase and violates headroom.
 */
import type {FloorPlan,BuildingLevel} from '../../types/architecture';
import type {FloorOpeningV24} from './linkedStairVoidsV24';
import type {StairAssemblyV47} from './stairAssemblyV47';
import {compileStairAssemblyV47} from './stairAssemblyV47';
import {stairTreadOpeningV55} from './stairConstructionV54';

export function stairCeilingTreadPolygonsV55(
 assembly:StairAssemblyV47,relativeCeilingHeight:number,
 headroom=2.05,ceilingThickness=.04,upperSlabThickness=.24
):{x:number;y:number}[][]{
 if(![relativeCeilingHeight,headroom,ceilingThickness,upperSlabThickness].every(Number.isFinite)||
    relativeCeilingHeight<=0||headroom<=0||ceilingThickness<0||upperSlabThickness<=0)
   throw new Error('INVALID_STAIR_CEILING_HEIGHT');
 const rise=assembly.steps.reduce((v,s)=>Math.max(v,s.top),0);
 // Never let a finished ceiling cover any portion already removed from the
 // destination slab. Close floor-to-floor levels can have a nominal ceiling
 // surface slightly higher than that slab's underside.
 const ceilingThreshold=relativeCeilingHeight-ceilingThickness-headroom;
 const slabThreshold=rise-upperSlabThickness-headroom;
 const threshold=Math.max(0,Math.min(ceilingThreshold,slabThreshold));
 const riser=rise/Math.max(1,assembly.risers);
 return assembly.steps.filter(step=>step.top+riser>=threshold-1e-7)
  .map(step=>stairTreadOpeningV55(step));
}
const bounds=(polygon:{x:number;y:number}[])=>({
 minX:Math.min(...polygon.map(p=>p.x)),maxX:Math.max(...polygon.map(p=>p.x)),
 minZ:Math.min(...polygon.map(p=>p.y)),maxZ:Math.max(...polygon.map(p=>p.y)),
});
export function compileStairCeilingCutoutsV55(
 plan:FloorPlan,sourceLevel:BuildingLevel,ceilingWorldY:number
):FloorOpeningV24[]{
 const out:FloorOpeningV24[]=[];
 for(const stair of sourceLevel.staircases??[]){
  if(stair.visible===false||stair.assemblyVersion!==47||stair.sourceLevelId!==sourceLevel.id)continue;
  const dest=plan.levels?.find(l=>l.id===stair.destinationLevelId);
  if(!dest||dest.elevation<=sourceLevel.elevation||ceilingWorldY>=dest.elevation-.001)continue;
  const rise=dest.elevation-sourceLevel.elevation;
  const a=compileStairAssemblyV47({...stair,totalRise:rise},rise);
  if(a.issues.length||!a.steps.length)continue; // fail closed; do not punch a phantom hole
  const polys=stairCeilingTreadPolygonsV55(a,ceilingWorldY-sourceLevel.elevation);
  for(let i=0;i<polys.length;i++){
   const polygon=polys[i];
   out.push({id:`stair-ceiling-v55:${stair.id}:${i}`,staircaseId:stair.id,
    sourceLevelId:sourceLevel.id,destinationLevelId:dest.id,
    kind:'stairwell',source:'linked-stair-v47',polygon,bounds:bounds(polygon),
    rotation:stair.rotation,clearance:.115});
  }
 }
 return out;
}
