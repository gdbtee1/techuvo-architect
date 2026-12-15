import {describe,it,expect} from 'vitest';
import type {BuildingLevel,FloorPlan,Point2D} from '../../types/architecture';
import {selectXRayLevelsV73L} from './xrayConstructionV73L';
import {replaceSlabVertexV73L,addSlabVertexV73L,removeSlabVertexV73L} from './polygonSlabEditV73L';
import {reviewSlabOpeningV73K,slabRectV73K} from './manualSlabEditV73K';
const makeLevel=(id:string,elevation:number):BuildingLevel=>({id,index:0,name:id,elevation,height:3.2,walls:[],openings:[],sceneObjects:[],staircases:[],
 spaces:[{id:id+'-room',name:'Room',kind:'interior',visible:true,elevation,
  boundary:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}],floor:{materialId:'oak-natural',rotation:0,scale:1}}]});
const plan=():FloorPlan=>({id:'arbitrary-property',name:'Unrelated to template',units:'meters',createdAt:'',updatedAt:'',
 walls:[],openings:[],sceneObjects:[],activeLevelId:'middle',levels:[makeLevel('top',6.4),makeLevel('ground',0),makeLevel('middle',3.2)]});
const poly:Point2D[]=[{x:2,y:2},{x:6,y:2},{x:6,y:6},{x:2,y:6}];
describe('V73L non-destructive construction tools',()=>{
 it('selects adjacent levels by elevations, not template indices',()=>{
  const p=plan(),before=JSON.stringify(p);
  expect(selectXRayLevelsV73L(p,'below').map(l=>l.id)).toEqual(['ground']);
  expect(selectXRayLevelsV73L(p,'above').map(l=>l.id)).toEqual(['top']);
  expect(selectXRayLevelsV73L(p,'all').map(l=>l.id)).toEqual(['ground','top']);
  expect(JSON.stringify(p)).toBe(before);
 });
 it('rejects requests without a real active level',()=>{
  const p=plan();p.activeLevelId='absent';expect(selectXRayLevelsV73L(p,'all')).toEqual([]);
 });
 it('draft vertex edits return new arrays and preserve saved source',()=>{
  const before=JSON.stringify(poly);
  const edited=replaceSlabVertexV73L(poly,1,{x:7,y:2});
  expect(edited[1].x).toBe(7);expect(JSON.stringify(poly)).toBe(before);
  const withCorner=addSlabVertexV73L(poly,0);
  expect(withCorner).toHaveLength(5);expect(withCorner[1]).toEqual({x:4,y:2});
  expect(removeSlabVertexV73L(withCorner,1)).toEqual(poly);
  expect(removeSlabVertexV73L(poly.slice(0,3),0)).toHaveLength(3);
 });
 it('validates triangular and irregular convex slab openings on any floor',()=>{
  const p=plan(); const triangle=[{x:2,y:2},{x:6,y:2},{x:5,y:6}];
  expect(reviewSlabOpeningV73K(p,'middle',triangle)).toEqual([]);
  expect(reviewSlabOpeningV73K(p,'middle',slabRectV73K({x:5,y:5,width:2,depth:2}))).toEqual([]);
  expect(reviewSlabOpeningV73K(p,'middle',[{x:1,y:1},{x:7,y:1},{x:3,y:3},{x:7,y:7},{x:1,y:7}]))
   .toContain('INVALID_OPENING:NONCONVEX_POLYGON');
 });
 it('never silently replaces a stair-owned opening or saved BIM hole',()=>{
  const p=plan();p.bimV65={schemaVersion:1,manualSlabVoidsV66:[{id:'saved',targetLevelId:'middle',purpose:'opening',footprint:poly}]};
  const before=JSON.stringify(p);
  expect(reviewSlabOpeningV73K(p,'middle',poly)).toContain('OVERLAPS_EXISTING_OPENING');
  expect(reviewSlabOpeningV73K(p,'middle',poly,'saved')).toEqual([]);
  expect(JSON.stringify(p)).toBe(before);
 });
});
