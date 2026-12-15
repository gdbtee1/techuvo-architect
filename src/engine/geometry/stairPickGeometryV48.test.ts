import {describe,it,expect} from 'vitest';
import type {ArchitecturalStaircase,StaircaseType} from '../../types/architecture';
import {compileStairAssemblyV47} from './stairAssemblyV47';
import {stairPickBoxesV48} from './stairPickGeometryV48';
const kinds:StaircaseType[]=['straight','l-shaped','u-shaped','curved','spiral','bifurcated','custom'];
function sample(type:StaircaseType,rotation:number):ArchitecturalStaircase{
 return {
 id:`stair-${type}-${rotation}`, name:type,type,visible:true,
 position:{x:7,y:-3},rotation,sourceLevelId:'ground',destinationLevelId:'upper',
 width:1.1,length:7.3,totalRise:3.1,stepCount:19,landingDepth:1.1,
 material:'oak',railingLeft:true,railingRight:true,
 shape:type==='curved'?{curveRadius:3.6,sweepAngle:Math.PI/2}:
 type==='spiral'?{curveRadius:2.6,sweepAngle:2*Math.PI}:
 type==='custom'?{pathPoints:[{x:0,y:-4.5},{x:0,y:4.5}]}:
 type==='bifurcated'?{branchSeparation:3.6,branchWidth:1.1}:undefined,
 };
}
describe('V48 stair selection mesh parity',()=>{
 for(const type of kinds){
  it(`${type}: track constructed tread centers, top elevations and rotations`,()=>{
   for(const rotation of [-180,-90,0,30,45,90,180]){
    const stair=sample(type,rotation);
    const built=compileStairAssemblyV47(stair);
    const proxies=stairPickBoxesV48(stair,2.9);
    expect(proxies.length).toBe(built.steps.length+built.landings.length);
    for(let i=0;i<built.steps.length;i++){
     const a=built.steps[i],p=proxies[i];
     expect(p.center[0]).toBeCloseTo(a.center.x,6);
     expect(p.center[1]+p.size[1]/2).toBeCloseTo(2.9+a.top,6);
     expect(p.center[2]).toBeCloseTo(a.center.y,6);
     expect(p.rotationY).toBeCloseTo(a.heading,6);
     expect(p.size.every(v=>v>0&&Number.isFinite(v))).toBe(true);
    }
   }
  });
 }
 it('returns no phantom click target on invalid stairs',()=>{
  expect(stairPickBoxesV48({...sample('straight',0),width:0},0)).toEqual([]);
 });
});
