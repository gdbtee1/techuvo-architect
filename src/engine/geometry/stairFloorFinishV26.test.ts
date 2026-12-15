import {describe,it,expect} from 'vitest';
import {createStairFloorFinishV26} from './stairFloorFinishV26';
import {createLinkedStairSlabV25} from './stairSlabParityV25';
import type {FloorOpeningV24} from './linkedStairVoidsV24';
const room=[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
const hole={minX:4,maxX:6,minZ:3,maxZ:7};
const polygon=[{x:4,y:3},{x:6,y:3},{x:6,y:7},{x:4,y:7}];
const linked=(shape=polygon,bounds=hole):FloorOpeningV24=>({
 id:'stair-void:s1',staircaseId:'s1',sourceLevelId:'g',destinationLevelId:'u',
 kind:'stairwell',source:'linked-stair-v24',polygon:shape,bounds,rotation:0,clearance:.12,
});
function topArea(g:ReturnType<typeof createStairFloorFinishV26>){
 const p=g.getAttribute('position');let a=0;
 for(let i=0;i+2<p.count;i+=3){
  const ax=p.getX(i),az=p.getZ(i),bx=p.getX(i+1),bz=p.getZ(i+1),cx=p.getX(i+2),cz=p.getZ(i+2);
  a+=Math.abs((bx-ax)*(cz-az)-(bz-az)*(cx-ax))/2;
 }
 return a;
}
describe('V26 active floor finish uses V25 stair-cut structural geometry',()=>{
 it('does not visually cover a matched rectangular stair opening',()=>{
  const g=createStairFloorFinishV26(room,[hole],[linked()]);
  const s=createLinkedStairSlabV25(room,[hole],[linked()]);
  expect(topArea(g)).toBeCloseTo(92,4);
  // This comparison uses the same underlying cutout generator as collider geometry.
  const top=s.getAttribute('position');
  expect(top.count).toBeGreaterThan(g.getAttribute('position').count);
  expect(g.getAttribute('position').count).toBeGreaterThan(0);
  g.dispose();s.dispose();
 });
 it('respects an angled polygon cutout and leaves 92 m² visible',()=>{
  const shape=[{x:5,y:3},{x:7,y:5},{x:5,y:7},{x:3,y:5}];
  const g=createStairFloorFinishV26(room,[],[linked(shape,{minX:3,maxX:7,minZ:3,maxZ:7})]);
  expect(topArea(g)).toBeCloseTo(92,4);g.dispose();
 });
 it('preserves old floor area when no stair is linked',()=>{
  const g=createStairFloorFinishV26(room,[],[]);
  expect(topArea(g)).toBeCloseTo(100,4);g.dispose();
 });
 it('preserves the legacy cutout if linked edit conflicts',()=>{
  const wrong={minX:6,maxX:8,minZ:3,maxZ:7};
  const g=createStairFloorFinishV26(room,[hole],[linked([{x:6,y:3},{x:8,y:3},{x:8,y:7},{x:6,y:7}],wrong)]);
  expect(topArea(g)).toBeCloseTo(92,4);g.dispose();
 });
 it('preserves two genuine matched stair openings rather than suppressing the second stair',()=>{
  const second={minX:7,maxX:9,minZ:3,maxZ:7};
  const poly2=[{x:7,y:3},{x:9,y:3},{x:9,y:7},{x:7,y:7}];
  const secondLinked={...linked(poly2,second),id:'stair-void:s2',staircaseId:'s2'};
  const g=createStairFloorFinishV26(room,[hole,second],[linked(),secondLinked]);
  expect(topArea(g)).toBeCloseTo(84,4);g.dispose();
 });
 it('fails closed when a linked opening is unpaired while a legacy stairwell exists',()=>{
  const wrong={minX:6,maxX:8,minZ:3,maxZ:7};
  const slab=createLinkedStairSlabV25(room,[hole],[linked([{x:6,y:3},{x:8,y:3},{x:8,y:7},{x:6,y:7}],wrong)]);
  const g=createStairFloorFinishV26(room,[hole],[linked([{x:6,y:3},{x:8,y:3},{x:8,y:7},{x:6,y:7}],wrong)]);
  // The finish must match the structural slab AND the Rapier collider source.
  expect(topArea(g)).toBeCloseTo(92,4);
  const a=slab.getAttribute('position');expect(a.count).toBeGreaterThan(g.getAttribute('position').count);
  slab.dispose();g.dispose();
 });
 it('maintains world-scale UVs',()=>{
  const g=createStairFloorFinishV26(room,[],[],2);
  const p=g.getAttribute('position'),uv=g.getAttribute('uv');
  for(let i=0;i<p.count;i++){
    expect(uv.getX(i)).toBeCloseTo(p.getX(i)/2,4);
    expect(uv.getY(i)).toBeCloseTo(p.getZ(i)/2,4);
  }
  g.dispose();
 });
});
