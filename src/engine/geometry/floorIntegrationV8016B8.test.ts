import {describe,it,expect} from 'vitest';
import type {FloorPlan,ArchitecturalSpace,BuildingLevel} from '../../types/architecture';
import {floorLevelInputsV8016B8} from './floorLevelInputsV8016B8';
import {compileTerrainSurfaceV8016A} from '../site/terrainSurfaceV8016A';
import {defaultSiteV74,SQ_METERS_PER_ACRE} from '../site/siteModelV74';
const room=(id:string,x:number,w:number,h:number):ArchitecturalSpace=>({id,name:id,kind:'interior',visible:true,elevation:0,boundary:[{x,y:0},{x:x+w,y:0},{x:x+w,y:h},{x,y:h}],floor:{materialId:'oak-natural',rotation:0,scale:1}});
const level=(id:string,elevation:number,spaces:ArchitecturalSpace[]):BuildingLevel=>({id,name:id,index:elevation?1:0,elevation,height:3,walls:[],openings:[],sceneObjects:[],spaces,staircases:[]});
const plan=():FloorPlan=>({id:'p',name:'p',units:'meters',createdAt:'',updatedAt:'',walls:[],openings:[],sceneObjects:[],spaces:[room('live',0,5,4)],activeLevelId:'ground',levels:[level('ground',0,[room('saved',0,2,2)]),level('upper',3,[room('upper',0,3,3)])]});
describe('B8 terrain and level integration',()=>{
 it('uses live floor polygons for terrain exclusion',()=>{const p=plan();expect(floorLevelInputsV8016B8(p,'ground')!.resolved.regions[0].id).toBe('live');expect(compileTerrainSurfaceV8016A(defaultSiteV74(),p).area).toBeCloseTo(SQ_METERS_PER_ACRE-20,6);});
 it('uses ground snapshot while editing upper level',()=>{const p=plan();p.activeLevelId='upper';expect(floorLevelInputsV8016B8(p,'ground')!.source).toBe('snapshot');expect(compileTerrainSurfaceV8016A(defaultSiteV74(),p).area).toBeCloseTo(SQ_METERS_PER_ACRE-4,6);});
 it('keeps upper floor independent of active ground edits',()=>expect(floorLevelInputsV8016B8(plan(),'upper')!.resolved.regions[0].area).toBe(9));
 it('supports legacy plans',()=>{const p=plan();p.levels=[];p.activeLevelId=undefined;expect(floorLevelInputsV8016B8(p,'legacy')!.source).toBe('legacy');expect(compileTerrainSurfaceV8016A(defaultSiteV74(),p).area).toBeCloseTo(SQ_METERS_PER_ACRE-20,6);});
 it('does not borrow geometry for missing level',()=>expect(floorLevelInputsV8016B8(plan(),'missing')).toBe(null));
 it('keeps terrain under raised floor',()=>{const p=plan();p.levels![0].elevation=1;expect(compileTerrainSurfaceV8016A(defaultSiteV74(),p).area).toBeCloseTo(SQ_METERS_PER_ACRE,6);});
 it('restores terrain after floor shrinks',()=>{const p=plan();p.spaces=[room('live',0,2,2)];expect(compileTerrainSurfaceV8016A(defaultSiteV74(),p).area).toBeCloseTo(SQ_METERS_PER_ACRE-4,6);});
});
