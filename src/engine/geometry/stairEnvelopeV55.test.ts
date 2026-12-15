import {describe,expect,it} from 'vitest';
import type {ArchitecturalStaircase,BuildingLevel,FloorPlan} from '../../types/architecture';
import {compileStairConstructionV54,stairOpeningPolygonsV54} from './stairConstructionV54';
import {compileStairCeilingCutoutsV55,stairCeilingTreadPolygonsV55} from './stairCeilingCutoutsV55';
import {compileStairAssemblyV47} from './stairAssemblyV47';
import {floorTrianglesAreaV24,subtractConvexFloorVoidsV24} from './convexFloorVoidV24';
const shape=(type:ArchitecturalStaircase['type'],degrees=0):ArchitecturalStaircase=>({
 id:'shared-stair',name:'Stair',type,position:{x:20,y:20},rotation:degrees,
 width:1.25,length:type==='u-shaped'?5.2:type==='bifurcated'?9:8,
 totalRise:3.9,stepCount:22,landingDepth:1.35,material:'oak',railingLeft:true,railingRight:true,
 visible:true,assemblyVersion:47,sourceLevelId:'ground',destinationLevelId:'upper',
 enclosureV47:{left:'full-wall',right:'full-wall'},
 shape:type==='curved'?{curveRadius:5,sweepAngle:Math.PI/2}:
 type==='spiral'?{curveRadius:1.6,sweepAngle:Math.PI*2}:
 type==='bifurcated'?{branchSeparation:3.6,branchWidth:1.25}:
 type==='custom'?{pathPoints:[{x:0,y:-4},{x:0,y:4}]}:undefined,
});
const square=(min=-100,max=100)=>[{x:min,y:min},{x:max,y:min},{x:max,y:max},{x:min,y:max}];
const level=(id:string,y:number):BuildingLevel=>({id,index:y>0?1:0,name:id,elevation:y,height:2.8,
 walls:[],openings:[],sceneObjects:[],spaces:[{id:id+'-floor',name:'Main',visible:true,
 kind:'interior',elevation:y,boundary:square(),floor:{materialId:'oak-natural',rotation:0,scale:1}}]});
const types=['straight','l-shaped','u-shaped','curved','spiral','bifurcated','custom'] as const;
describe('V55 connected stair enclosure and ceiling clearance',()=>{
 it.each(types)('%s fills its flight sidewalls floor-to-floor across 5 rotations',(type:(typeof types)[number])=>{
  for(const rotation of [0,17,90,181,315]){
   const stair=shape(type,rotation),lower=level('ground',0),upper=level('upper',3.9);
   const c=compileStairConstructionV54(stair,lower,upper);
   expect(c.issues).toEqual([]);
   const sides=c.wallPanels.filter(w=>w.zone==='flight'&&w.style==='full-wall');
   expect(sides.length).toBeGreaterThan(0);
   expect(sides.some(w=>w.edge.side==='left')).toBe(true);
   expect(sides.some(w=>w.edge.side==='right')).toBe(true);
   for(const p of sides){
    expect(p.bottomA).toBe(0);expect(p.bottomB).toBe(0);
    expect(p.topA).toBeCloseTo(3.882,5);expect(p.topB).toBeCloseTo(3.882,5);
    expect(p.edge.zone).not.toBe('landing');
   }
   const ceil=stairCeilingTreadPolygonsV55(c.assembly,2.7);
   const slab=stairOpeningPolygonsV54(c.assembly,3.9);
   expect(ceil.length).toBeGreaterThan(slab.length);
   expect(slab.length).toBeGreaterThan(0);
  }
 });
 it('rejects reversed, coincident and invalid destination levels without throwing or creating holes',()=>{
  const stair=shape('straight'),ground=level('ground',0);
  const bad=[level('upper',-2),level('upper',0),{...level('upper',3.9),elevation:Number.NaN},
   {...level('ground',3.9),id:'ground'}];
  for(const destination of bad){
   const result=compileStairConstructionV54(stair,ground,destination);
   expect(result.issues).toContain('INVALID_LEVEL_CONNECTION');
   expect(result.openings).toEqual([]);
   expect(result.wallPanels).toEqual([]);
   expect(result.landingInfill).toEqual([]);
  }
 });
 it('never draws the ceiling across an upper-slab opening on short storeys',()=>{
  const s=shape('straight');s.totalRise=2.8;
  const a=compileStairAssemblyV47(s,2.8);
  expect(stairCeilingTreadPolygonsV55(a,2.7).length)
   .toBeGreaterThanOrEqual(stairOpeningPolygonsV54(a,2.8).length);
 });
 it('honors explicit customer railing and half-wall choices',()=>{
  const stair=shape('straight');stair.enclosureV47={left:'half-wall',right:'glass'};
  const c=compileStairConstructionV54(stair,level('ground',0),level('upper',3.9));
  expect(c.issues).toEqual([]);
  expect(c.wallPanels.every(p=>p.edge.side==='left')).toBe(true);
  expect(c.wallPanels.filter(p=>p.zone==='flight').some(p=>p.topA<3.88)).toBe(true);
 });
 it('ceiling cutouts are independent from the room material and active floor',()=>{
  const s=shape('straight'),a=level('ground',0),b=level('upper',3.9);
  a.staircases=[s];const plan={levels:[a,b],activeLevelId:'upper'} as FloorPlan;
  const holes=compileStairCeilingCutoutsV55(plan,a,2.7);
  expect(holes.length).toBeGreaterThan(0);
  a.spaces![0].floor.color='#ff0000';plan.activeLevelId='ground';
  expect(compileStairCeilingCutoutsV55(plan,a,2.7)).toEqual(holes);
  a.staircases=[];expect(compileStairCeilingCutoutsV55(plan,a,2.7)).toEqual([]);
 });
 it('ceiling holes remove the region above the flight without cutting the whole floor',()=>{
  const s=shape('straight'),a=compileStairAssemblyV47(s,3.9);
  const base:[{x:number;y:number},{x:number;y:number},{x:number;y:number}][]=[
   [{x:5,y:5},{x:45,y:5},{x:45,y:45}],
   [{x:5,y:5},{x:45,y:45},{x:5,y:45}]];
  const voids=stairCeilingTreadPolygonsV55(a,2.7),after=subtractConvexFloorVoidsV24(base,voids);
  expect(floorTrianglesAreaV24(after)).toBeGreaterThan(1500);
  expect(floorTrianglesAreaV24(after)).toBeLessThan(floorTrianglesAreaV24(base));
 });
 it('rejects disconnected, invisible and invalid stair sources without ghost cuts',()=>{
  const s=shape('straight'),a=level('ground',0),b=level('upper',3.9);
  a.staircases=[{...s,visible:false}];let plan={levels:[a,b]} as FloorPlan;
  expect(compileStairCeilingCutoutsV55(plan,a,2.7)).toEqual([]);
  a.staircases=[{...s,destinationLevelId:'absent'}];
  expect(compileStairCeilingCutoutsV55(plan,a,2.7)).toEqual([]);
  expect(()=>stairCeilingTreadPolygonsV55(compileStairAssemblyV47(s,3.9),Number.NaN)).toThrow();
 });
});
