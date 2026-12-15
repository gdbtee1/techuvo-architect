import {describe,it,expect} from 'vitest';
import {floorWallMasksV8016B5 as masks,clipFloorFinishV8016B5 as clip,finishUsesWallFacesV8016B5 as uses} from './floorFinishBoundsV8016B5';
import {floorTrianglesAreaV24 as area,type TriangleV24} from './convexFloorVoidV24';
import type {Wall,Opening,ArchitecturalSpace} from '../../types/architecture';
const p=(x:number,y:number)=>({x,y});
const wall:Wall={id:'w',start:p(0,0),end:p(4,0),thickness:.2,height:3};
const door:Opening={id:'d',wallId:'w',type:'door',offset:2,width:1,height:2,sillHeight:0};
const floor:TriangleV24[]=[[p(0,0),p(4,0),p(4,4)],[p(0,0),p(4,4),p(0,4)]];
describe('V80.16B5 finish bounds',()=>{
 it('removes half wall thickness from interior finish',()=>expect(area(clip(floor,masks([wall],[])))).toBeCloseTo(15.6,6));
 it('preserves door threshold',()=>expect(area(clip(floor,masks([wall],[door])))).toBeCloseTo(15.7,6));
 it('is invariant to reversed wall direction',()=>expect(area(clip(floor,masks([{...wall,start:wall.end,end:wall.start}],[])))).toBeCloseTo(15.6,6));
 it('does not add geometry or mutate structural triangles',()=>{expect(area(clip(floor,masks([wall],[])))<area(floor)).toBe(true);expect(area(floor)).toBe(16);});
 it('preserves a previously cut opening',()=>{const cut:TriangleV24[]=[[p(0,0),p(4,0),p(4,1)],[p(0,0),p(4,1),p(0,1)]];expect(area(clip(cut,masks([wall],[])))).toBeCloseTo(3.6,6);});
 it('preserves manual slabs and exterior platforms',()=>{expect(uses({id:'manual-slab-a',kind:'interior'} as ArchitecturalSpace)).toBe(false);expect(uses({id:'patio',kind:'patio'} as ArchitecturalSpace)).toBe(false);});
 it('leaves unrelated walls alone',()=>expect(area(clip(floor,masks([{...wall,start:p(0,10),end:p(4,10)}],[])))).toBe(16));
 it('subtracts overlapping masks without double counting',()=>expect(area(clip(floor,masks([wall,wall],[])))).toBeCloseTo(15.6,6));
});
