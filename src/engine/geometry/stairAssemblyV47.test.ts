import {describe,it,expect} from 'vitest';
import type {ArchitecturalStaircase,BuildingLevel,FloorPlan,Point2D} from '../../types/architecture';
import {compileStairAssemblyV47} from './stairAssemblyV47';
import {compileStairConstructionV54} from './stairConstructionV54';
import {reviewStairAssemblyV47,syncLinkedStairOpeningsV47} from './stairLinkedAssemblyV47';
import {subtractConvexFloorVoidsV24,floorTrianglesAreaV24,type TriangleV24} from './convexFloorVoidV24';
const box=(a:number,b:number,c:number,d:number):Point2D[]=>[{x:a,y:b},{x:c,y:b},{x:c,y:d},{x:a,y:d}];
const floor=(id:string,elevation:number):BuildingLevel=>({id,index:elevation?1:0,elevation,height:2.8,name:id,walls:[],openings:[],sceneObjects:[],spaces:[{id:`space-${id}`,kind:'interior',visible:true,name:'Great room',boundary:box(-30,-30,40,40),floor:{materialId:'oak-natural',scale:1,rotation:0},elevation}]});
const plan=():FloorPlan=>({id:'p',name:'test',units:'meters',walls:[],openings:[],sceneObjects:[],activeLevelId:'g',levels:[floor('g',0),floor('u',2.8)],roof:{style:'gable',pitch:30,overhang:.3,ridgeDirection:'auto',finish:'shingle-charcoal'},updatedAt:'',createdAt:'',spaces:[]});
const stair=(type:ArchitecturalStaircase['type']):ArchitecturalStaircase=>({id:'s',name:type,type,assemblyVersion:47,position:{x:4,y:4},rotation:0,sourceLevelId:'g',destinationLevelId:'u',width:1.2,length:type==='straight'?5.3:type==='u-shaped'?4.7:type==='bifurcated'?7.2:6.2,totalRise:2.8,stepCount:16,landingDepth:1.2,material:'oak',railingLeft:true,railingRight:true,visible:true,shape:type==='curved'?{curveRadius:3.2,sweepAngle:Math.PI/2}:type==='spiral'?{curveRadius:1.4,sweepAngle:Math.PI*2}:type==='bifurcated'?{branchSeparation:3.6,branchWidth:1.2}:type==='custom'?{pathPoints:[{x:0,y:-3},{x:0,y:3}]}:undefined});
const big:TriangleV24[]=[[{x:-30,y:-30},{x:40,y:-30},{x:40,y:40}],[{x:-30,y:-30},{x:40,y:40},{x:-30,y:40}]];
describe('V47 linked stair construction',()=>{
 it.each(['straight','l-shaped','u-shaped','curved','spiral','bifurcated','custom'] as const)('builds %s and joins upper floor',type=>{
  const s=stair(type),built=compileStairAssemblyV47(s),review=reviewStairAssemblyV47(plan(),s);
  expect(built.issues).toEqual([]);expect(review.ok).toBe(true);
  expect(built.steps.length).toBeGreaterThan(10);
  expect(built.landings.length).toBe(type==='bifurcated'?2:1);
  expect(built.floorVoids.length).toBeGreaterThan(0);
  const levels=syncLinkedStairOpeningsV47([{...plan().levels![0],staircases:[s]},plan().levels![1]]);
  expect(levels[1].floorOpenings).toHaveLength(compileStairConstructionV54(s,levels[0],levels[1]).openings.length);
  const linked=levels[1].floorOpenings!;
  const out=subtractConvexFloorVoidsV24(big,linked.map(h=>h.polygon));
  const area=floorTrianglesAreaV24(out);
  expect(area).toBeGreaterThan(0);expect(area).toBeLessThan(4900);
 });
 it('supports shifted and rotated layouts',()=>{
  for(const angle of [0,17,45,90,137,180,271])for(const type of ['straight','u-shaped','curved','bifurcated'] as const){
   const s={...stair(type),position:{x:10,y:10},rotation:angle};
   expect(compileStairAssemblyV47(s).issues).toEqual([]);
   expect(reviewStairAssemblyV47(plan(),s).ok).toBe(true);
  }
 });
 it('corrects an upper opening when a stair is moved, and removes it on deletion',()=>{
  const old=stair('straight');
  const a=syncLinkedStairOpeningsV47([{...floor('g',0),staircases:[old]},floor('u',2.8)]);
  const moved={...old,position:{x:8,y:11},rotation:30};
  const b=syncLinkedStairOpeningsV47([{...a[0],staircases:[moved]},a[1]]);
  expect(b[1].floorOpenings?.[0].polygon).not.toEqual(a[1].floorOpenings?.[0].polygon);
  const c=syncLinkedStairOpeningsV47([{...a[0],staircases:[]},b[1]]);
  expect(c[1].floorOpenings).toEqual([]);
 });
 it('preserves unrelated manual floor openings',()=>{
  const manual={id:'m',staircaseId:'another',sourceLevelId:'g',destinationLevelId:'u',kind:'stairwell' as const,source:'manual' as const,polygon:box(-4,-4,-2,-2),bounds:{minX:-4,maxX:-2,minZ:-4,maxZ:-2},rotation:0,clearance:0};
  const b=syncLinkedStairOpeningsV47([{...floor('g',0),staircases:[stair('straight')]},{...floor('u',2.8),floorOpenings:[manual]}]);
  expect(b[1].floorOpenings?.find(h=>h.id==='m')).toEqual(manual);
 });
 it('rejects unsafe modifications without writing a new opening',()=>{
  const moved={...stair('straight'),position:{x:600,y:200}};
  expect(reviewStairAssemblyV47(plan(),moved).ok).toBe(false);
  const blocked={...stair('straight'),length:1.8};
  expect(compileStairAssemblyV47(blocked).issues).toContain('STAIR_RUN_TOO_SHORT_FOR_RISE');
 });
 it('rejects a missing upper landing',()=>{
  const p=plan(),upper=p.levels![1];
  upper.spaces=upper.spaces!.map(s=>({...s,boundary:box(-30,-30,-20,-20)}));
  expect(reviewStairAssemblyV47(p,stair('straight')).issues).toContain('UPPER_LANDING_HAS_NO_CONNECTED_FLOOR');
 });
 it('rejects malformed custom paths',()=>{
  const s=stair('custom');s.shape={pathPoints:[{x:0,y:-3},{x:4,y:3},{x:-4,y:3},{x:0,y:-3},{x:0,y:3}]};
  expect(compileStairAssemblyV47(s).issues.length).toBeGreaterThan(0);
 });
 it('rejects wall intersections',()=>{
  const p=plan();p.levels![0].walls.push({id:'w',start:{x:4,y:0},end:{x:4,y:9},thickness:.15,height:2.8});
  expect(reviewStairAssemblyV47(p,stair('straight')).issues).toContain('STAIR_FLIGHT_INTERSECTS_LOWER_WALL');
 });
});
