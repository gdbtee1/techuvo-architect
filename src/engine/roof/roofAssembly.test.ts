import {describe,it,expect} from 'vitest';
import type {FloorPlan,Wall} from '../../types/architecture';
import {assembleRoof} from './roofAssembly';
const wall=(x:number,y:number,u:number,v:number,height=2.7):Wall=>({start:{x,y},end:{x:u,y:v},height} as Wall);
const box=(w=10,d=8,h=2.7)=>[wall(0,0,w,0,h),wall(w,0,w,d,h),wall(w,d,0,d,h),wall(0,d,0,0,h)];
const plan=(walls:Wall[],roof:FloorPlan['roof']={style:'gable',pitch:30,overhang:0.2,ridgeDirection:'auto',finish:'slate-gray'}):FloorPlan=>({id:'test',name:'test',units:'meters',walls,openings:[],sceneObjects:[],createdAt:'',updatedAt:'',roof});
describe('Unified building-to-roof assembly',()=>{
 it('derives one coherent rectangular gable',()=>{const a=assembleRoof(plan(box()),null);expect(a.sections).toHaveLength(1);expect(a.result.triangles.length).toBeGreaterThan(0);expect(a.result.ridgeSegments).toHaveLength(1);});
 it('uses highest occupied upper level, not active editor floor',()=>{const p=plan(box());p.levels=[{id:'ground',name:'Ground',index:0,elevation:0,height:2.7,walls:box(),openings:[],sceneObjects:[]},{id:'upper',name:'Upper',index:1,elevation:3.3,height:3.0,walls:box(7,6,3),openings:[],sceneObjects:[]}];p.activeLevelId='ground';const a=assembleRoof(p,null);expect(a.levelId).toBe('upper');expect(a.eave).toBeCloseTo(6.3);expect(a.sections[0].rect.width).toBeCloseTo(7.4);});
 it('maintains independent gable ridge offsets and peak heights',()=>{const p=plan(box(),{style:'gable',pitch:20,overhang:0,ridgeDirection:'x',finish:'slate-gray',sculptSections:{main:{ridgeOffset:0.2,targetRise:2}}});const a=assembleRoof(p,null);expect(a.sections[0].ridgeOffset).toBe(0.2);expect(a.result.ridgeSegments[0].start.z).toBeCloseTo(a.eave+2);});
 it('derives two wings from L layout with persistent IDs',()=>{const p=plan(box());const a=assembleRoof(p,{minX:0,maxX:10,minZ:0,maxZ:10,xCut:4,zCut:4,missingX:'max',missingZ:'max'});expect(a.sections.map(s=>s.id)).toEqual(['wing-vertical','wing-horizontal']);expect(a.result.triangles.length).toBeGreaterThan(0);});
 it('reports a custom-polygon limitation instead of claiming coverage',()=>{const p=plan(box());p.roof!.footprint=[{x:0,y:0},{x:3,y:0},{x:3,y:3}];expect(assembleRoof(p,null).warnings.join(' ')).toMatch(/Custom footprint/);});
 it('rejects empty wall sets without throwing',()=>{expect(assembleRoof(plan([]),null).warnings).toContain('No walls available for roof generation');});
});
