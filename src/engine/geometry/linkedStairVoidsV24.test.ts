import {describe,expect,it} from 'vitest';
import {outlineStairVoidV24,syncLinkedFloorOpeningsV24,reviewStairEditV24,calculateStairStepsV24,type V24Level,type FloorOpeningV24,type StairEditV24} from './linkedStairVoidsV24';
import type {ArchitecturalStaircase} from '../../types/architecture';
const stair={id:'s1',sourceLevelId:'a',destinationLevelId:'b',position:{x:3,y:4},rotation:0,width:1.2,length:5,totalRise:3.12,stepCount:18,landingDepth:1.5,type:'straight',visible:true};
const plan=():{levels:V24Level[]}=>({levels:[{id:'a',elevation:0,staircases:[{...stair}]},{id:'b',elevation:3.12,floorOpenings:[]}]});
describe('V24 atomic floor opening model',()=>{
 it('keeps the full architectural staircase type union when accepting store edits',()=>{
   const update:Partial<ArchitecturalStaircase>={type:'custom'};
   const edit:StairEditV24=update;
   expect(edit.type).toBe('custom');
 });
 it('calculates risers using actual level difference, never wall height',()=>{
   expect(calculateStairStepsV24(3.12)).toEqual({count:18,riser:3.12/18});
   expect(calculateStairStepsV24(3.9)?.count).toBe(22);
 });
 it('creates a linked void upstairs with stable identity',()=>{
   const result=syncLinkedFloorOpeningsV24(plan().levels);
   expect(result[0].floorOpenings).toBeUndefined();
   expect(result[1].floorOpenings?.[0].id).toBe('stair-void:s1');
   expect(result[1].floorOpenings?.[0].bounds.minX).toBeCloseTo(2.28);
   expect(result[1].floorOpenings?.[0].bounds.maxZ).toBeCloseTo(6.62);
 });
 it('moves, rotates and deletes stair voids without orphan records',()=>{
   const p=plan();
   let levels=syncLinkedFloorOpeningsV24(p.levels);
   levels=levels.map(l=>l.id==='a'?{...l,staircases:[{...stair,position:{x:12,y:14},rotation:90}]}:l);
   levels=syncLinkedFloorOpeningsV24(levels);
   expect(levels[1].floorOpenings?.[0].bounds.minX).toBeGreaterThan(9);
   levels=syncLinkedFloorOpeningsV24(levels.map(l=>l.id==='a'?{...l,staircases:[]}:l));
   expect(levels[1].floorOpenings).toEqual([]);
 });
 it('preserves manually authored openings and avoids duplicate records',()=>{
   const p=plan();
   p.levels[1].floorOpenings=[{id:'custom',staircaseId:'other',source:'manual',kind:'stairwell',polygon:[],bounds:{minX:0,maxX:0,minZ:0,maxZ:0},rotation:0,clearance:0,sourceLevelId:'a',destinationLevelId:'b'} as FloorOpeningV24];
   const first=syncLinkedFloorOpeningsV24(p.levels);
   const next=syncLinkedFloorOpeningsV24(first);
   expect(next[1].floorOpenings).toHaveLength(2);
   expect(next[1].floorOpenings?.[0].id).toBe('custom');
   expect(next[1]).toBe(first[1]);
 });
 it('refuses non-cardinal rotation and impossible step count',()=>{
   expect(reviewStairEditV24(plan(),'s1',{rotation:23}).errors).toContain('ROTATED_BOOLEAN_NOT_YET_VALIDATED');
   expect(reviewStairEditV24(plan(),'s1',{stepCount:2}).errors).toContain('STEP_COUNT_IS_AUTOMATIC');
   expect(reviewStairEditV24(plan(),'s1',{totalRise:2.7}).errors).toContain('TOTAL_RISE_LOCKED_TO_LEVEL_ELEVATIONS');
 });
 it('accepts custom stairs in saved schema but blocks unsupported structural edits',()=>{
   const existing=plan();
   existing.levels[0].staircases![0].type='custom';
   // Existing custom stair objects are retained; a railing-only edit is nonstructural.
   expect(reviewStairEditV24(existing,'s1',{railingLeft:true}).ok).toBe(true);
   expect(reviewStairEditV24(existing,'s1',{position:{x:5,y:5}}).errors)
     .toContain('NONSTRAIGHT_STAIR_PATH_NOT_YET_VALIDATED');
   expect(reviewStairEditV24(plan(),'s1',{type:'custom'}).errors)
     .toContain('NONSTRAIGHT_STAIR_PATH_NOT_YET_VALIDATED');
 });
 it('does not invent nonstraight opening shapes',()=>{
   expect(outlineStairVoidV24({...stair,type:'spiral'})).toBeNull();
 });
});
