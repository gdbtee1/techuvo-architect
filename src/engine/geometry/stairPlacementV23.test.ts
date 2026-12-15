import {describe,it,expect} from 'vitest';
import {reviewStairPositionV23,relocateStairAssemblyV23,type Plan23} from './stairPlacementV23';
const room=(minX:number,minY:number,maxX:number,maxY:number)=>[{x:minX,y:minY},{x:maxX,y:minY},{x:maxX,y:maxY},{x:minX,y:maxY}];
const stair={id:'s1',position:{x:5,y:4},rotation:0,width:1.2,length:4,type:'straight',sourceLevelId:'ground',destinationLevelId:'upper',totalRise:3,stepCount:18,landingDepth:1.2,visible:true};
const plan:Plan23={levels:[
 {id:'ground',elevation:0,walls:[],spaces:[{id:'hall',name:'Great Hall',kind:'interior',boundary:room(0,0,12,12)}],staircases:[stair]},
 {id:'upper',elevation:3,walls:[],spaces:[{id:'gallery',name:'Upper Gallery',kind:'interior',boundary:room(0,0,12,12)}],staircases:[]}
]};
describe('Techuvo V23 staircase placement transaction',()=>{
 it('allows a manually placed stair to move to a supported landing',()=>{
  const next={x:6,y:4.5};const review=reviewStairPositionV23(plan,'s1',next);
  expect(review.ok).toBe(true);
  const result=relocateStairAssemblyV23(plan,'s1',next)!;
  expect(result.levels?.[0].staircases?.[0].position).toEqual(next);
  expect(plan.levels?.[0].staircases?.[0].position).toEqual({x:5,y:4});
  expect(result.levels?.[1].spaces?.[0].boundary).toEqual(plan.levels?.[1].spaces?.[0].boundary);
 });
 it('rejects a move that would place the stair beyond the source room',()=>{
  expect(reviewStairPositionV23(plan,'s1',{x:15,y:4}).ok).toBe(false);
 });
 it('rejects a move that has no supported upstairs landing',()=>{
  const result=reviewStairPositionV23(plan,'s1',{x:5,y:10});
  expect(result.ok).toBe(false);
  expect(result.reasons.some(r=>/landing/i.test(r))).toBe(true);
 });
 it('rejects wall intersections',()=>{
  const w={start:{x:6,y:2},end:{x:6,y:7},thickness:0.15};
  const blocked:Plan23={levels:[{...plan.levels![0],walls:[w]},plan.levels![1]]};
  expect(reviewStairPositionV23(blocked,'s1',{x:6,y:4.5}).ok).toBe(false);
 });
 it('does not silently relocate a legacy fixed void or its upper walls',()=>{
  const legacy:Plan23={levels:[plan.levels![0],{...plan.levels![1],spaces:[
    {id:'void',name:'Open Stairwell Void',kind:'void',boundary:room(4.2,2,5.8,6)},
    {id:'land',name:'Open Upper Stair Landing',kind:'interior',boundary:room(4.2,6,5.8,9)}]}]};
  const review=reviewStairPositionV23(legacy,'s1',{x:5.5,y:4});
  expect(review.ok).toBe(false);
  expect(relocateStairAssemblyV23(legacy,'s1',{x:5.5,y:4})).toBeNull();
 });
 it('flags a long residential straight flight for code review',()=>{
  const long:Plan23={levels:[{...plan.levels![0],staircases:[{...stair,totalRise:3.9} ]},plan.levels![1]]};
  const r=reviewStairPositionV23(long,'s1',stair.position);
  expect(r.warnings.some(x=>x.includes('intermediate landing'))).toBe(true);
 });
});
