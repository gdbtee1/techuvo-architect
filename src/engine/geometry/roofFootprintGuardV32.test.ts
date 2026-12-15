import {describe,it,expect} from 'vitest';
import {checkRoofFootprintV32} from './roofFootprintGuardV32';
const outer=[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
const norm=[0,1,0,0,1,0,0,1,0];
const run=(pos:number[],overhang=0.6)=>checkRoofFootprintV32({positions:pos,normals:norm,
  supportedOuters:[outer],overhangMeters:overhang});
describe('V32 roof preview safety gate',()=>{
 it('accepts supported roof faces',()=>{expect(run([2,4,2,8,4,2,5,5,8]).ok).toBe(true);});
 it('rejects the enormous floating roof panels seen in the preview',()=>{
  expect(run([2,4,2,40,4,2,25,5,8]).ok).toBe(false);
 });
 it('permits a normal eave extension',()=>{expect(run([-0.5,4,2,2,4,2,2,5,8]).ok).toBe(true);});
 it('rejects global multi-mass shed roof without zone directions',()=>{
  const x=checkRoofFootprintV32({positions:[2,4,2,8,4,2,5,5,8],normals:norm,
    supportedOuters:[outer,outer],overhangMeters:.5,style:'shed',buildingMassCount:2});
  expect(x.issues).toContain('MULTI_MASS_SHED_REQUIRES_PER_ZONE_DIRECTION');
 });
 it('rejects roof top faces spanning a courtyard',()=>{
  const c=[{x:3,y:3},{x:7,y:3},{x:7,y:7},{x:3,y:7}];
  const x=checkRoofFootprintV32({positions:[1,4,1,9,4,1,5,5,5],normals:norm,
    supportedOuters:[outer],courtyardHoles:[c],overhangMeters:.5});
  expect(x.ok).toBe(false);
 });
});
