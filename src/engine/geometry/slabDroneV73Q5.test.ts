import {describe,it,expect} from 'vitest';
import type {FloorPlan} from '../../types/architecture';
import {slabDroneTargetV73Q5,slabDroneAnglesV73Q5,slabDronePositionV73Q5,slabDroneZoomV73Q5} from './slabDroneV73Q5';
const fakePlan={
 activeLevelId:'L2',walls:[{id:'w',start:{x:4,y:2},end:{x:14,y:2},height:3,thickness:.2}],
 spaces:[],levels:[{id:'L1',name:'Lower',elevation:0,walls:[{id:'lo',start:{x:-6,y:-7},end:{x:6,y:7},height:3,thickness:.2}],spaces:[]},
  {id:'L2',name:'Upper',elevation:3.1,walls:[],spaces:[]}],
} as unknown as FloorPlan;
describe('V73Q5 real-context drone (display-only)',()=>{
 it('targets correct level and avoids leaking active-level walls into other floors',()=>{
  const upper=slabDroneTargetV73Q5(fakePlan,'L2');
  expect(upper.center).toEqual({x:9,y:3.1,z:2});
  const lower=slabDroneTargetV73Q5(fakePlan,'L1');
  expect(lower.center).toEqual({x:0,y:0,z:0});
  expect(lower.levelName).toBe('Lower');
 });
 it('top and below look from opposite sides of the same slab',()=>{
  const c={x:0,y:4,z:0},r=10;
  expect(slabDronePositionV73Q5(c,r,slabDroneAnglesV73Q5('top')).y).toBeGreaterThan(4);
  expect(slabDronePositionV73Q5(c,r,slabDroneAnglesV73Q5('below')).y).toBeLessThan(4);
 });
 it('zoom clamps safely and cannot move the project floor',()=>{
  expect(slabDroneZoomV73Q5(3,-900)).toBeGreaterThanOrEqual(1.5);
  expect(slabDroneZoomV73Q5(170,1000)).toBeLessThanOrEqual(175);
  expect(fakePlan.levels?.[1]?.elevation).toBe(3.1);
 });
});
