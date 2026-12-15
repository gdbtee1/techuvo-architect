import {describe,it,expect} from 'vitest';
import type {FloorPlan,ArchitecturalStaircase,ArchitecturalSpace} from '../../types/architecture';
import {compileLevelCutoutsV53,explicitVerticalVoidV53} from './levelCutoutParityV53';
const low = (stairs:ArchitecturalStaircase[]=[]) => ({id:'ground',name:'Ground',elevation:0,height:3,walls:[],openings:[],spaces:[],staircases:stairs});
const stair = (id:string,version?:47):ArchitecturalStaircase => ({id,name:'Test staircase',material:'oak',railingLeft:true,railingRight:true,sourceLevelId:'ground',destinationLevelId:'upper',type:'straight',position:{x:5,y:4},rotation:0,width:1.2,length:5,totalRise:3,stepCount:17,landingDepth:1.4,visible:true,assemblyVersion:version});
const hole = (id:string,staircaseId:string) => ({id,staircaseId,sourceLevelId:'ground',destinationLevelId:'upper',kind:'stairwell' as const,source:'linked-stair-v47' as const,polygon:[{x:4,y:2},{x:6,y:2},{x:6,y:7},{x:4,y:7}],bounds:{minX:4,maxX:6,minZ:2,maxZ:7},rotation:0,clearance:0.1});
const plan = (stairs:ArchitecturalStaircase[]=[],holes:ReturnType<typeof hole>[]=[])=>({activeLevelId:'ground',levels:[low(stairs),{id:'upper',name:'Second',elevation:3,height:3,walls:[],openings:[],spaces:[{id:'upper-floor',kind:'interior',name:'Gallery',visible:true,elevation:3,boundary:[{x:-100,y:-100},{x:100,y:-100},{x:100,y:100},{x:-100,y:100}]}],staircases:[],floorOpenings:holes}]} as unknown as FloorPlan);
describe('V53 shared floor, ceiling, collision opening inputs',()=>{
 it('does not infer a structural opening from a room named Grand Stairwell',()=>{
  const p=plan();p.levels![0].spaces=[{id:'s',name:'Grand Stairwell',kind:'interior',visible:true,boundary:[],elevation:0} as unknown as ArchitecturalSpace];
  expect(compileLevelCutoutsV53(p,'upper').legacy).toHaveLength(0);
  expect(explicitVerticalVoidV53(p.levels![0].spaces[0])).toBe(false);
 });
 it('does preserve explicitly authored vertical voids',()=>{
  const sample={name:'Atrium',kind:'interior'} as ArchitecturalSpace;
  expect(explicitVerticalVoidV53(sample)).toBe(true);
  expect(explicitVerticalVoidV53({...sample,name:'Open room',openToAbove:true} as ArchitecturalSpace)).toBe(true);
  expect(explicitVerticalVoidV53({...sample,kind:'void',name:'Custom shaft'})).toBe(true);
 });
 it('keeps legacy staircase rectangles and never invents linked V47 rectangles',()=>{
  const r=compileLevelCutoutsV53(plan([stair('old'),stair('linked',47)],[hole('h','linked')]),'upper');
  expect(r.legacy).toHaveLength(1);expect(r.linked.length).toBeGreaterThan(0);
  expect(r.legacy[0].minX).toBeLessThan(r.legacy[0].maxX);
 });
 it('keeps a tall foyer stair when saved level height is smaller than floor-to-floor rise',()=>{
  const p=plan([{...stair('grand',47),length:7}],[hole('h','grand')]);
  p.levels![0].height=2.7;p.levels![1].elevation=3.9;
  expect(compileLevelCutoutsV53(p,'upper').linked.length).toBeGreaterThan(0);
 });
 it('does not render stale linked holes after stair deletion',()=>{
  const r=compileLevelCutoutsV53(plan([], [hole('orphan','deleted')]),'upper');
  expect(r.linked).toHaveLength(0);expect(r.ignored[0]).toContain('ORPHAN');
 });
 it('does not render holes belonging to hidden stairs',()=>{
  expect(compileLevelCutoutsV53(plan([{...stair('x',47),visible:false}],[hole('h','x')]),'upper').linked).toHaveLength(0);
 });
 it('rejects invalid polygons rather than creating unintended floor gaps',()=>{
  const bad={...hole('bad','x'),polygon:[{x:0,y:0},{x:1,y:1},{x:2,y:2}]};
  expect(compileLevelCutoutsV53(plan([stair('x',47)],[bad]),'upper').linked.length).toBeGreaterThan(0);
 });
 it('deduplicates holes and legacy bounds',()=>{
  const r=compileLevelCutoutsV53(plan([stair('x'),stair('y')],[hole('h','x'),hole('h','x')]),'upper');
  expect(r.legacy).toHaveLength(1);expect(r.linked).toHaveLength(0);
 });
 it('handles missing floors without inventing openings',()=>{
  const r=compileLevelCutoutsV53(plan(),'unknown');
  expect(r.legacy).toHaveLength(0);expect(r.ignored).toContain('LEVEL_NOT_FOUND');
 });
 it('keeps legacy rotated openings finite across cardinal and non-cardinal angles',()=>{
  for(let deg=0;deg<360;deg+=13){
   const r=compileLevelCutoutsV53(plan([{...stair('s'),rotation:deg}]),'upper');
   expect(r.legacy).toHaveLength(1);
   expect(Object.values(r.legacy[0]).every(Number.isFinite)).toBe(true);
  }
 });
 it('shares the same result independent of which floor is active',()=>{
  const p=plan([stair('x',47)],[hole('h','x')]);
  const a=compileLevelCutoutsV53(p,'upper');p.activeLevelId='upper';
  const b=compileLevelCutoutsV53(p,'upper');expect(a).toEqual(b);
 });
});
