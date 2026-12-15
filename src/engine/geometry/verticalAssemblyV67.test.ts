import {describe,it,expect} from 'vitest';
import {STRUCTURAL_SLAB_DEPTH_V67, slabTopYV67,slabBottomYV67,finishedFloorYV67,baseboardCenterYV67,
 localFinishOffsetV67,nextUnobstructedLevelDatumV67,copiedLevelHeightV67,findWallIntrusionsV67} from './verticalAssemblyV67';
const floor=(id:string,elevation:number,height:number,wallHeights:number[])=>({
 id,elevation,height,walls:wallHeights.map((h,i)=>({id:id+'-wall-'+i,height:h}))
});
describe('V67 vertical assembly parity',()=>{
 it('maintains a constant finish and baseboard offset on every level',()=>{
  for(const y of [0,3.9,7.1,9.9,16.2]){
   expect(slabTopYV67(y)).toBe(y);
   expect(slabBottomYV67(y)).toBeCloseTo(y-STRUCTURAL_SLAB_DEPTH_V67);
   expect(finishedFloorYV67(y)).toBeCloseTo(y+localFinishOffsetV67());
   expect(baseboardCenterYV67(y)-finishedFloorYV67(y)).toBeCloseTo(.05);
  }
 });
 it('prevents new levels from starting inside an unusually tall wall',()=>{
  const ground=floor('g',0,3.6,[3.6]);
  const second=floor('s',3.9,3.2,[3.5,3.2]);
  expect(nextUnobstructedLevelDatumV67([ground,second])).toBeCloseTo(7.4);
  expect(nextUnobstructedLevelDatumV67([ground,second,floor('third',7.4,3.5,[3.5])])).toBeCloseTo(10.9);
 });
 it('sizes a copied story to its tallest unchanged wall',()=>{
  expect(copiedLevelHeightV67([{height:3.5},{height:3.2}])).toBe(3.5);
  expect(copiedLevelHeightV67([])).toBe(2.8);
 });
 it('reports existing overlaps without moving old levels',()=>{
  const a=floor('s',3.9,3.2,[3.5,3.2]),b=floor('t',7.1,2.8,[2.8]);
  const issues=findWallIntrusionsV67([a,b]);
  expect(issues).toHaveLength(1);
  expect(issues[0].lowerLevelId).toBe('s');
  expect(issues[0].upperLevelId).toBe('t');
  expect(issues[0].wallId).toBe('s-wall-0');
  expect(issues[0].overrun).toBeCloseTo(0.3);
  expect(b.elevation).toBe(7.1);
 });
 it('refuses nonsensical copied height or datum',()=>{
  expect(()=>copiedLevelHeightV67([{height:-1}])).toThrow();
  expect(()=>nextUnobstructedLevelDatumV67([floor('g',0,0,[])])).toThrow();
 });
});
