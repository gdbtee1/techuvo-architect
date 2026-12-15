import {describe,it,expect} from 'vitest';
import {createLinkedStairSlabV25,reconcileSlabCutoutsV25} from './stairSlabParityV25';
import {slabColliderData} from './architecturalSlabSolid';
import type {FloorOpeningV24} from './linkedStairVoidsV24';
const room=[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
const rect={minX:4,maxX:6,minZ:3,maxZ:7};
const linked=(polygon:{x:number;y:number}[],bounds=rect):FloorOpeningV24=>({
 id:'stair-void:s1',staircaseId:'s1',sourceLevelId:'g',destinationLevelId:'u',kind:'stairwell',source:'linked-stair-v24',polygon,bounds,rotation:0,clearance:.12,
});
const rectangle=[{x:4,y:3},{x:6,y:3},{x:6,y:7},{x:4,y:7}];
function topArea(g:ReturnType<typeof createLinkedStairSlabV25>){
 const p=g.getAttribute('position');let a=0;
 for(let i=0;i+2<p.count;i+=3){
  if([i,i+1,i+2].some(j=>Math.abs(p.getY(j))>1e-6))continue;
  const A={x:p.getX(i),y:p.getZ(i)},B={x:p.getX(i+1),y:p.getZ(i+1)},C={x:p.getX(i+2),y:p.getZ(i+2)};
  a+=Math.abs((B.x-A.x)*(C.y-A.y)-(B.y-A.y)*(C.x-A.x))/2;
 }
 return a;
}
describe('V25 shared slab / Rapier parity',()=>{
 it('cuts exactly once when old rectangular stair cutout and linked record match',()=>{
  const g=createLinkedStairSlabV25(room,[rect],[linked(rectangle)]);
  expect(topArea(g)).toBeCloseTo(92,4);
  const collider=slabColliderData(g);
  expect(collider[0].length).toBe(g.getAttribute('position').count*3);
  expect(collider[1].length).toBe(g.getAttribute('position').count);g.dispose();
 });
 it('supports rotated linked openings with matching visible and collider triangles',()=>{
  const poly=[{x:5,y:3},{x:7,y:5},{x:5,y:7},{x:3,y:5}];
  const g=createLinkedStairSlabV25(room,[],[linked(poly,{minX:3,maxX:7,minZ:3,maxZ:7})]);
  expect(topArea(g)).toBeCloseTo(92,4);
  expect(slabColliderData(g)[0].length).toBe(g.getAttribute('position').count*3);g.dispose();
 });
 it('conservatively preserves existing cutout if stored linked bounds conflict',()=>{
  const wrong={minX:5.8,maxX:7.8,minZ:3,maxZ:7};
  const d=reconcileSlabCutoutsV25([rect],[linked([{x:5.8,y:3},{x:7.8,y:3},{x:7.8,y:7},{x:5.8,y:7}],wrong)]);
  expect(d.blocked.length).toBe(1);expect(d.legacy).toHaveLength(1);expect(d.linked).toHaveLength(0);
 });
 it('preserves original slab if there are no linked opening records',()=>{
  const g=createLinkedStairSlabV25(room,[rect],[]);
  expect(topArea(g)).toBeCloseTo(92,4);g.dispose();
 });
});
