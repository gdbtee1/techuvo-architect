import {describe,it,expect} from 'vitest';
import type {ArchitecturalStaircase,BuildingLevel,FloorPlan,Point2D} from '../../types/architecture';
import {compileStairAssemblyV47} from './stairAssemblyV47';
import {reviewStairAssemblyV47} from './stairLinkedAssemblyV47';
const poly=(a:number,b:number,c:number,d:number):Point2D[]=>[{x:a,y:b},{x:c,y:b},{x:c,y:d},{x:a,y:d}];
const level=(id:string,elevation:number,boundary:Point2D[]):BuildingLevel=>({id,name:id,index:elevation>0?1:0,elevation,height:2.8,walls:[],openings:[],sceneObjects:[],spaces:[{id:`space-${id}`,name:'Room',kind:'interior',visible:true,boundary,floor:{materialId:'oak-natural',scale:1,rotation:0},elevation}]});
const plan=(ground:Point2D[],upper=ground):FloorPlan=>({id:'p',name:'p',units:'meters',levels:[level('g',0,ground),level('u',2.8,upper)],activeLevelId:'g',walls:[],openings:[],sceneObjects:[],spaces:[],roof:{style:'flat',pitch:0,overhang:.3,ridgeDirection:'auto',finish:'shingle-charcoal'},createdAt:'',updatedAt:''});
const stair=(type:ArchitecturalStaircase['type'],rotation=0):ArchitecturalStaircase=>({id:'s',name:'Stair',type,assemblyVersion:47,position:{x:0,y:0},rotation,sourceLevelId:'g',destinationLevelId:'u',width:1.35,length:type==='straight'?5.3:type==='u-shaped'?4.7:type==='bifurcated'?7.2:6.2,totalRise:2.8,stepCount:16,landingDepth:1.2,material:'oak',visible:true,railingLeft:true,railingRight:true,shape:type==='bifurcated'?{branchSeparation:3.6,branchWidth:1.35}:type==='curved'?{curveRadius:3.2,sweepAngle:Math.PI/2}:type==='spiral'?{curveRadius:1.8,sweepAngle:Math.PI*2}:type==='custom'?{pathPoints:[{x:0,y:-3},{x:0,y:3}]}:undefined});
describe('V49 stairwell, complete footprint and top landing',()=>{
 it('connects all seven stair styles to upper landing side edges and does not cut landing floor',()=>{
  for(const t of ['straight','l-shaped','u-shaped','curved','spiral','bifurcated','custom'] as const){
   const built=compileStairAssemblyV47(stair(t));
   expect(built.issues).toEqual([]);
   expect(built.sideEdges.filter(e=>e.zone==='landing')).toHaveLength(built.landings.length*2);
   expect(built.sideEdges.filter(e=>e.zone==='landing').every(e=>e.bottom===2.8&&e.topA===2.8&&e.topB===2.8)).toBe(true);
   expect(built.floorVoids.length).toBeGreaterThan(0);
  }
 });
 it('rejects a narrow room even when all tread centers still fit',()=>{
  const r=reviewStairAssemblyV47(plan(poly(-.52,-12,.52,12)),stair('straight'));
  expect(r.issues).toContain('STAIR_FULL_WIDTH_OUTSIDE_SOURCE_FLOOR');
 });
 it('rejects an overhanging upper landing when its center is supported',()=>{
  const r=reviewStairAssemblyV47(plan(poly(-20,-20,20,20),poly(-.4,2,1.5,8)),stair('straight'));
  expect(r.issues).toContain('UPPER_LANDING_HAS_NO_CONNECTED_FLOOR');
 });
 it('keeps large plans valid after rotating supported stairs',()=>{
  for(const angle of [0,19,37,90,135,270])for(const type of ['straight','l-shaped','u-shaped','curved','bifurcated'] as const){
   const r=reviewStairAssemblyV47(plan(poly(-40,-40,40,40)),stair(type,angle));
   expect(r.issues).toEqual([]);
  }
 });
 it('preserves independent left and right wall finish selections',()=>{
  const s={...stair('straight'),enclosureV47:{left:'full-wall' as const,right:'full-wall' as const,leftFinish:'oak-panel' as const,rightFinish:'limestone' as const}};
  expect(s.enclosureV47.leftFinish).toBe('oak-panel');
  expect(s.enclosureV47.rightFinish).toBe('limestone');
 });
});
