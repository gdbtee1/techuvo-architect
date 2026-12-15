import {describe,it,expect} from 'vitest';
import {fitSlabCutPlanV73Q4,slabScreenToWorldV73Q4,slabWorldToScreenV73Q4,slabRectFromDragV73Q4} from './slabCutPlanV73Q4';
describe('V73Q4 slab cut plan camera and rectangle drawing',()=>{
 it('round-trips world/screen coordinates without moving building geometry',()=>{
  const points=[{x:-20,y:-10},{x:30,y:22}];const c=fitSlabCutPlanV73Q4(points,880,560);
  for(const p of points){const q=slabScreenToWorldV73Q4(slabWorldToScreenV73Q4(p,c,880,560),c,880,560);expect(q.x).toBeCloseTo(p.x,8);expect(q.y).toBeCloseTo(p.y,8);}
 });
 it('constructs valid clockwise-independent rectangle draft with exact 5cm snapping',()=>{
  expect(slabRectFromDragV73Q4({x:4.11,y:2.08},{x:1.126,y:-.074}))
   .toEqual([{x:1.15,y:-.05},{x:4.1,y:-.05},{x:4.1,y:2.1},{x:1.15,y:2.1}]);
 });
 it('rejects click-only and narrow rectangles',()=>{
  expect(slabRectFromDragV73Q4({x:1,y:2},{x:1,y:2})).toBeNull();
  expect(slabRectFromDragV73Q4({x:1,y:2},{x:1.05,y:6})).toBeNull();
 });
});

import type {FloorPlan} from '../../types/architecture';
import {compileLevelCutoutsV53} from './levelCutoutParityV53';
import {compileCeilingEnvelopeV32} from './ceilingEnvelopeV32';
describe('V73Q4 persistent removal of manual structural cuts',()=>{
 it('restores slab and ceiling while leaving the existing plan/levels intact',()=>{
  const footprint=[{x:1,y:1},{x:3,y:1},{x:3,y:2},{x:1,y:2}];
  const plan={id:'restore',activeLevelId:'lower',
   levels:[{id:'lower',elevation:0,height:3.2,walls:[],openings:[],sceneObjects:[],index:0,name:'Lower'},
    {id:'upper',elevation:3.3,height:3.2,walls:[],openings:[],sceneObjects:[],index:1,name:'Upper'}],
   bimV65:{schemaVersion:1,manualSlabVoidsV66:[{id:'manual-cut',targetLevelId:'upper',footprint,purpose:'opening'}]}
  } as unknown as FloorPlan;
  const beforeCut=compileLevelCutoutsV53(plan,'upper');
  expect(beforeCut.linked.some(c=>c.id==='manual-v66:manual-cut')).toBe(true);
  const restored={...plan,bimV65:{...plan.bimV65!,manualSlabVoidsV66:[]}} as FloorPlan;
  expect(compileLevelCutoutsV53(restored,'upper').linked.some(c=>c.id==='manual-v66:manual-cut')).toBe(false);
  const lower=compileCeilingEnvelopeV32(restored,{},()=>null).find(l=>l.levelId==='lower');
  expect(lower?.linkedOpenings.some(c=>c.id==='manual-v66:manual-cut')).toBe(false);
  expect(restored.levels).toBe(plan.levels);
 });
});
