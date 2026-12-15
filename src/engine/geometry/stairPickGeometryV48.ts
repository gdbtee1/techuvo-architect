/** Deterministic selection geometry derived from the same stair solver as
 * visible V47 treads. These are ONLY raycast hit targets, not building solids. */
import type {ArchitecturalStaircase} from '../../types/architecture';
import {compileStairAssemblyV47} from './stairAssemblyV47';
export type StairPickBoxV48={id:string;center:[number,number,number];rotationY:number;size:[number,number,number]};
export function stairPickBoxesV48(stair:ArchitecturalStaircase,elevation:number):StairPickBoxV48[]{
 const compiled=compileStairAssemblyV47(stair);
 const boxes:StairPickBoxV48[]=compiled.steps.map(step=>({
  id:`step-${step.branch}-${step.index}`,
  center:[step.center.x,elevation+step.top/2,step.center.y],
  rotationY:step.heading,
  size:[Math.max(.15,step.width-.04),Math.max(.12,step.top),Math.max(.12,step.depth-.015)],
 }));
 compiled.landings.forEach((landing,i)=>boxes.push({
  id:`landing-${i}`,center:[landing.center.x,elevation+landing.rise+.025,landing.center.y],
  rotationY:landing.heading,size:[landing.width,.055,landing.length],
 }));
 return boxes;
}
