import {describe,it,expect} from 'vitest';
import {makeCatalogProposalV73K,rectForStairStepV73K} from './stairCatalogPreviewV73K';
import {slabRectV73K,reviewSlabOpeningV73K} from './manualSlabEditV73K';
import type {BuildingLevel,FloorPlan,ArchitecturalSpace} from '../../types/architecture';
const space:ArchitecturalSpace={id:'room',name:'Room',kind:'interior',visible:true,elevation:0,
 boundary:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}],
 floor:{materialId:'oak-natural',rotation:0,scale:1}};
const level=(id:string,elevation:number):BuildingLevel=>({id,name:id,index:elevation?1:0,
 elevation,height:3.5,walls:[],openings:[],sceneObjects:[],spaces:elevation?[]:[space],staircases:[]});
const plan=():FloorPlan=>({id:'project',name:'Property',units:'meters',walls:[],openings:[],sceneObjects:[],
 createdAt:'',updatedAt:'',activeLevelId:'base',levels:[level('base',0),level('upper',3.5)]});
describe('V73K preview-first and independent slab cut contracts',()=>{
 it('catalog proposal is non-mutating, level-aware and initially uncommitted',()=>{
  const p=plan(), snapshot=JSON.stringify(p);
  const proposal=makeCatalogProposalV73K(p.levels![0],p.levels![1],{
    type:'u-shaped',position:{x:3,y:4},rotation:90,width:1.2,length:6.2,landingDepth:1.5});
  expect(proposal.sourceLevelId).toBe('base');expect(proposal.destinationLevelId).toBe('upper');
  expect(proposal.totalRise).toBe(3.5);expect(proposal.position.x).toBe(3);
  expect(JSON.stringify(p)).toBe(snapshot);expect(p.levels![1].floorOpenings).toBeUndefined();
 });
 it('rejects destination at or below source',()=>{
  const p=plan();expect(()=>makeCatalogProposalV73K(p.levels![1],p.levels![0],{
   type:'straight',position:{x:0,y:0},rotation:0,width:1.2,length:6,landingDepth:1.2
  })).toThrow('DESTINATION_MUST_BE_ABOVE_SOURCE');
 });
 it('generates oriented tread polygon without changing step source',()=>{
  const step={center:{x:3,y:2},heading:0,width:1.2,depth:.3};
  expect(rectForStairStepV73K(step)).toHaveLength(4);expect(step.center).toEqual({x:3,y:2});
 });
 it('accepts a supported manual opening independent of stair',()=>{
  const p=plan(),hole=slabRectV73K({x:5,y:5,width:1,depth:1});
  expect(reviewSlabOpeningV73K(p,'base',hole)).toEqual([]);
  expect(p.bimV65).toBeUndefined();
 });
 it('rejects a cut outside the accepted structural floor',()=>{
  const p=plan(),hole=slabRectV73K({x:15,y:15,width:1,depth:1});
  expect(reviewSlabOpeningV73K(p,'base',hole)).toContain('UNSUPPORTED_OR_SPLIT_FLOOR_AREA');
 });
 it('rejects an opening that crosses a different existing cut',()=>{
  const p=plan();p.bimV65={schemaVersion:1,manualSlabVoidsV66:[{id:'saved',targetLevelId:'base',
    footprint:slabRectV73K({x:5,y:5,width:2,depth:2}),purpose:'opening'}]};
  expect(reviewSlabOpeningV73K(p,'base',slabRectV73K({x:5,y:5,width:1,depth:1}))).toContain('OVERLAPS_EXISTING_OPENING');
  expect(reviewSlabOpeningV73K(p,'base',slabRectV73K({x:5,y:5,width:1,depth:1}),'saved')).toEqual([]);
 });
 it('requires an existing level',()=>{
  expect(reviewSlabOpeningV73K(plan(),'missing',slabRectV73K({x:3,y:3,width:1,depth:1}))).toContain('TARGET_LEVEL_NOT_FOUND');
 });
});
