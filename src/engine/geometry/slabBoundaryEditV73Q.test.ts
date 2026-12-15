import {describe,it,expect} from 'vitest';
import type {FloorPlan,ArchitecturalSpace,BuildingLevel} from '../../types/architecture';
import {reviewSlabBoundaryV73Q,insertSlabVertexV73Q,removeSlabVertexV73Q,moveSlabVertexV73Q} from './slabBoundaryEditV73Q';
import {resolveFloorRegionsV67B} from './floorRegionsV67B';
import {compileLevelSlabAssemblyV73P} from './slabConstructionV73P';
const rect=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const space=(id:string,poly=rect(0,0,5,5)):ArchitecturalSpace=>({id,name:'Designed slab',kind:'interior',
  source:'manual',visible:true,elevation:0,boundary:poly,
  floor:{materialId:'oak-natural',rotation:0,scale:1}});
const makePlan=():FloorPlan=>{
 const s=space('manual-slab-one');
 const level:BuildingLevel={id:'level-1',name:'Ground',index:0,elevation:0,height:3,
   walls:[],openings:[],spaces:[s],staircases:[],sceneObjects:[]};
 return {id:'custom',name:'Custom',units:'meters',createdAt:'',updatedAt:'',
  walls:[],openings:[],sceneObjects:[],spaces:[s],levels:[level],activeLevelId:level.id};
};
describe('V73Q authored slab boundary editor',()=>{
 it('accepts a valid nonrectangular outline, preserving a manual floor identity',()=>{
  const result=reviewSlabBoundaryV73Q(makePlan(),'manual-slab-one',[
   {x:0,y:0},{x:6,y:0},{x:6,y:2},{x:3,y:2},{x:3,y:6},{x:0,y:6}]);
  expect(result.valid).toBe(true);expect(result.area).toBeGreaterThan(20);
 });
 it('rejects self-intersecting edits',()=>{
  expect(reviewSlabBoundaryV73Q(makePlan(),'manual-slab-one',[
    {x:0,y:0},{x:5,y:5},{x:5,y:0},{x:0,y:5}]).valid).toBe(false);
 });
 it('does not edit generated or imported rooms masquerading as manual slabs',()=>{
  const p=makePlan();p.spaces![0].source='ai';
  expect(reviewSlabBoundaryV73Q(p,'manual-slab-one',rect(0,0,4,4)).issues).toContain('MANUAL_SLAB_NOT_FOUND_OR_NOT_EDITABLE');
 });
 it('rejects overlap between independently authored slab regions',()=>{
  const p=makePlan();p.spaces!.push(space('manual-slab-two',rect(5,0,4,4)));
  expect(reviewSlabBoundaryV73Q(p,'manual-slab-one',rect(0,0,6,5)).issues)
    .toContain('OVERLAPS_MANUAL_SLAB:manual-slab-two');
 });
 it('permits touching slab edges without treating them as overlap',()=>{
  const p=makePlan();p.spaces!.push(space('manual-slab-two',rect(5,0,4,4)));
  expect(reviewSlabBoundaryV73Q(p,'manual-slab-one',rect(0,0,5,5)).valid).toBe(true);
 });
 it('rejects stale or missing manual slab identifiers',()=>{
  expect(reviewSlabBoundaryV73Q(makePlan(),'manual-slab-missing',rect(0,0,4,4)).valid).toBe(false);
 });
 it('inserts, moves, and removes an authored vertex without changing the original',()=>{
  const initial=rect(0,0,5,5),inserted=insertSlabVertexV73Q(initial,1);
  expect(initial).toHaveLength(4);expect(inserted).toHaveLength(5);
  const moved=moveSlabVertexV73Q(inserted,2,{x:6,y:2.5});
  expect(inserted[2]).not.toEqual(moved[2]);
  expect(removeSlabVertexV73Q(moved,2)).toHaveLength(4);
 });
 it('preserves a manually sculpted floor even if a nearby wall room matches closely',()=>{
  const drawn={...space('manual-slab-one',rect(0,0,5,5)),boundary:rect(0,0,5.15,5)};
  const regions=resolveFloorRegionsV67B([{id:'detected-room',points:rect(0,0,5,5),area:25}],[drawn],0);
  expect(regions.regions[0].boundary).toEqual(drawn.boundary);
 });
 it('shares two independent manual openings through the canonical level compiler',()=>{
  const p=makePlan();p.bimV65={schemaVersion:1,manualSlabVoidsV66:[
    {id:'cut-a',targetLevelId:'level-1',purpose:'opening',footprint:rect(.3,.3,.8,.8)},
    {id:'cut-b',targetLevelId:'level-1',purpose:'atrium',footprint:rect(3,3,.8,.8)}]};
  const visual=compileLevelSlabAssemblyV73P(p,'level-1');
  const collider=compileLevelSlabAssemblyV73P(p,'level-1');
  expect(visual.cutouts.linked).toHaveLength(2);
  expect(visual.cutouts).toEqual(collider.cutouts);
  expect(visual.issues).toEqual([]);
 });
 it('blocks an edit that strands a cutout previously supported by this floor',()=>{
  const p=makePlan();p.bimV65={schemaVersion:1,manualSlabVoidsV66:[
    {id:'existing-cut',targetLevelId:'level-1',purpose:'opening',footprint:rect(1,1,1,1)}]};
  expect(reviewSlabBoundaryV73Q(p,'manual-slab-one',rect(3,0,2,5)).issues)
    .toContain('WOULD_STRAND_EXISTING_STAIR_OR_SLAB_OPENING');
 });
 it('does not delete the last three corners',()=>{
  const tri=[{x:0,y:0},{x:4,y:0},{x:0,y:4}];
  expect(removeSlabVertexV73Q(tri,1)).toEqual(tri);
 });
});
