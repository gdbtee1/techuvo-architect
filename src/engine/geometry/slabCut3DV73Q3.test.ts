import {describe,it,expect} from 'vitest';
import type {FloorPlan} from '../../types/architecture';
import {compileCeilingEnvelopeV32} from './ceilingEnvelopeV32';
import {compileLevelCutoutsV53} from './levelCutoutParityV53';
import {appendCutPointV73Q3,cutTargetV73Q3,moveCutPointV73Q3,
  snapCutPointV73Q3,validCutSessionV73Q3} from './slabCut3DV73Q3';
const plan={id:'test',levels:[{id:'top',elevation:6.4,height:3.1},
 {id:'bottom',elevation:0,height:3.3},{id:'middle',elevation:3.4,height:3}]} as FloorPlan;
describe('V73Q3 ceiling-to-slab trace mapping',()=>{
 it('routes the bottom ceiling to the nearest upper floor, not the roof or current floor',()=>{
  const t=cutTargetV73Q3(plan,'bottom','ceiling');
  expect(t?.targetLevelId).toBe('middle');expect(t?.fromBelow).toBe(true);
  expect(t?.elevation).toBeLessThan(3.4);
 });
 it('routes slab selection to itself, and refuses a top-level ceiling with no slab above',()=>{
  expect(cutTargetV73Q3(plan,'middle','slab')?.targetLevelId).toBe('middle');
  expect(cutTargetV73Q3(plan,'top','ceiling')).toBeNull();
  expect(cutTargetV73Q3(plan,'missing','slab')).toBeNull();
 });
 it('blocks committing stale target after levels change',()=>{
  expect(validCutSessionV73Q3(plan,'bottom','middle','ceiling')).toBe(true);
  expect(validCutSessionV73Q3(plan,'bottom','top','ceiling')).toBe(false);
  const changed={...plan,levels:plan.levels?.filter(l=>l.id!=='middle')};
  expect(validCutSessionV73Q3(changed,'bottom','middle','ceiling')).toBe(false);
 });
 it('snap is exact to 5cm, including negative values, and duplicates do not add corners',()=>{
  expect(snapCutPointV73Q3({x:1.126,y:-.074})).toEqual({x:1.15,y:-.05});
  const first=appendCutPointV73Q3([],{x:1.126,y:-.074});
  expect(appendCutPointV73Q3(first,{x:1.13,y:-.07})).toEqual(first);
  expect(moveCutPointV73Q3(first,0,{x:-.126,y:2.224})).toEqual([{x:-.15,y:2.2}]);
 });
 it('committed V66 manual cut reaches BOTH upper slab and lower finished ceiling',()=>{
  const shape=[{x:1,y:1},{x:3,y:1},{x:3,y:2},{x:1,y:2}];
  const building={id:'cut-regression',activeLevelId:'lower',
    levels:[{id:'lower',elevation:0,height:3.3,walls:[],openings:[],sceneObjects:[],index:0,name:'Lower'},
      {id:'upper',elevation:3.4,height:3.3,walls:[],openings:[],sceneObjects:[],index:1,name:'Upper'}],
    bimV65:{schemaVersion:1,manualSlabVoidsV66:[{id:'test-cut',targetLevelId:'upper',footprint:shape,purpose:'opening'}]}
  } as unknown as FloorPlan;
  const slab=compileLevelCutoutsV53(building,'upper');
  const ceiling=compileCeilingEnvelopeV32(building,{},()=>null).find(l=>l.levelId==='lower');
  expect(slab.linked.some(c=>c.id==='manual-v66:test-cut')).toBe(true);
  expect(ceiling?.linkedOpenings.some(c=>c.id==='manual-v66:test-cut')).toBe(true);
 });
 it('rejects invalid, non-finite, or excessive points before structural validation',()=>{
  expect(appendCutPointV73Q3([],{x:Infinity,y:2})).toEqual([]);
  let points=[] as {x:number;y:number}[];
  for(let i=0;i<30;i++)points=appendCutPointV73Q3(points,{x:i,y:i+.2});
  expect(points).toHaveLength(16);
 });
});
