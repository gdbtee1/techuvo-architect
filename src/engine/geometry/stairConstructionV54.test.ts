import {describe,it,expect} from 'vitest';
import type {ArchitecturalStaircase,BuildingLevel,FloorPlan,Point2D} from '../../types/architecture';
import {compileStairConstructionV54,stairCutStartV54,triangulateFloorRegionV54} from './stairConstructionV54';
import {syncLinkedStairOpeningsV47} from './stairLinkedAssemblyV47';
import {compileLevelCutoutsV53} from './levelCutoutParityV53';
const bounds=(x0=-100,y0=-100,x1=100,y1=100):Point2D[]=>[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
const level=(id:string,elevation:number):BuildingLevel=>({id,index:elevation?1:0,name:id,elevation,height:2.8,
  walls:[],openings:[],sceneObjects:[],spaces:[{id:`room-${id}`,name:'Gallery',visible:true,kind:'interior',elevation,boundary:bounds(),floor:{materialId:'oak-natural',rotation:0,scale:1}}]});
const stair=(type:ArchitecturalStaircase['type'],rise=2.8):ArchitecturalStaircase=>({
  id:'stair',name:'Any Property Stair',type,position:{x:10,y:10},rotation:0,
  sourceLevelId:'ground',destinationLevelId:'upper',width:1.2,
  length:type==='straight'?7:type==='bifurcated'?8:type==='u-shaped'?4.7:7,
  totalRise:rise,stepCount:Math.ceil(rise/.18),landingDepth:1.25,
  material:'oak',railingLeft:true,railingRight:true,visible:true,assemblyVersion:47,
  enclosureV47:{left:'full-wall',right:'full-wall'},
  shape:type==='curved'?{curveRadius:5,sweepAngle:Math.PI/2}:
   type==='spiral'?{curveRadius:1.55,sweepAngle:2*Math.PI}:
   type==='bifurcated'?{branchSeparation:3.6,branchWidth:1.2}:
   type==='custom'?{pathPoints:[{x:0,y:-4},{x:0,y:4}]}:undefined,
});
const planFor=(s:ArchitecturalStaircase):FloorPlan=>({activeLevelId:'ground',
  levels:[{...level('ground',0),staircases:[s]},level('upper',s.totalRise)]} as FloorPlan);
const keys=['straight','l-shaped','u-shaped','curved','spiral','bifurcated','custom'] as const;
describe('V54 universal stair construction',()=>{
 it.each(keys)('keeps opening/rails/enclosure attached to %s under 7 rotations',type=>{
  for(const deg of [0,16,45,90,135,230,345]){
   const s={...stair(type),rotation:deg};const p=planFor(s);
   const construction=compileStairConstructionV54(s,p.levels![0],p.levels![1]);
   expect(construction.issues).toEqual([]);
   expect(construction.openings.length).toBeGreaterThan(0);
   expect(construction.wallPanels.some(w=>w.edge.side==='left')).toBe(true);
   expect(construction.wallPanels.some(w=>w.edge.side==='right')).toBe(true);
   // Both saved and rendered consumers derive the same geometry.
   const synced=syncLinkedStairOpeningsV47(p.levels!);
   const visible=compileLevelCutoutsV53({...p,levels:synced},'upper').linked;
   expect(visible).toEqual(construction.openings);
  }
 });
 it('triangulates concave customer rooms with collinear CAD wall junctions',()=>{
  const poly=[{x:0,y:0},{x:4,y:0},{x:8,y:0},{x:8,y:4},{x:5,y:4},
   {x:5,y:2},{x:3,y:2},{x:3,y:4},{x:0,y:4}];
  const out=triangulateFloorRegionV54(poly);
  expect(out).not.toBeNull();
  const area=(out??[]).reduce((sum,t)=>sum+Math.abs((t[1].x-t[0].x)*(t[2].y-t[0].y)-(t[1].y-t[0].y)*(t[2].x-t[0].x))/2,0);
  expect(area).toBeCloseTo(28,4);
 });
 it('does not cut the entire flight where a ceiling still has headroom',()=>{
  const s=stair('straight',3.9),p=planFor(s);const c=compileStairConstructionV54(s,p.levels![0],p.levels![1]);
  expect(c.issues).toEqual([]);
  expect(stairCutStartV54(3.9)).toBeGreaterThan(1.5);
  expect(c.openings.length).toBeLessThan(c.assembly.steps.length);
  expect(c.openings.every(h=>h.bounds.minX<h.bounds.maxX&&h.bounds.minZ<h.bounds.maxZ)).toBe(true);
 });
 it('builds only missing upper-landing support rather than duplicating a whole slab',()=>{
  const s=stair('straight'),p=planFor(s);
  const end=s.position.y+s.length/2;
  p.levels![1].spaces![0].boundary=bounds(-30,end+.45,30,30);
  const c=compileStairConstructionV54(s,p.levels![0],p.levels![1]);
  expect(c.issues).toEqual([]);
  expect(c.landingInfill.length).toBeGreaterThan(0);
  const area=c.landingInfill.reduce((sum,t)=>sum+Math.abs((t[1].x-t[0].x)*(t[2].y-t[0].y)-(t[1].y-t[0].y)*(t[2].x-t[0].x))/2,0);
  expect(area).toBeGreaterThan(0);expect(area).toBeLessThan(s.width*s.landingDepth);
  const whole=compileStairConstructionV54(s,p.levels![0],level('upper',s.totalRise));
  expect(whole.landingInfill).toHaveLength(0);
 });
 it('rejects disconnected floating upper exits rather than creating phantom floors',()=>{
  const s=stair('straight'),p=planFor(s);
  p.levels![1].spaces![0].boundary=bounds(70,70,80,80);
  const c=compileStairConstructionV54(s,p.levels![0],p.levels![1]);
  expect(c.issues).toContain('UPPER_LANDING_HAS_NO_CONNECTED_FLOOR');
 });
 it('does not create phantom holes after deleting stairs or switching floors',()=>{
  const s=stair('straight'),p=planFor(s);const synced=syncLinkedStairOpeningsV47(p.levels!);
  const a=compileLevelCutoutsV53({...p,levels:synced},'upper');
  const b=compileLevelCutoutsV53({...p,levels:synced,activeLevelId:'upper'},'upper');
  expect(a).toEqual(b);
  const deleted=syncLinkedStairOpeningsV47([{...synced[0],staircases:[]},synced[1]]);
  expect(compileLevelCutoutsV53({...p,levels:deleted},'upper').linked).toEqual([]);
 });
 it('leaves manual openings intact',()=>{
  const s=stair('straight'),p=planFor(s);
  const manual={id:'manual',staircaseId:'none',sourceLevelId:'ground',destinationLevelId:'upper',kind:'stairwell' as const,
   source:'manual' as const,polygon:bounds(25,25,26,26),bounds:{minX:25,minZ:25,maxX:26,maxZ:26},rotation:0,clearance:0};
  const updated=syncLinkedStairOpeningsV47([p.levels![0],{...p.levels![1],floorOpenings:[manual]}]);
  expect(compileLevelCutoutsV53({...p,levels:updated},'upper').linked).toContainEqual(manual);
 });
 it('never extends full walls beyond the landing into the next room',()=>{
  const s=stair('straight'),p=planFor(s);
  const c=compileStairConstructionV54(s,p.levels![0],p.levels![1]);
  for(const panel of c.wallPanels.filter(p=>p.zone==='arrival-throat')){
   const edge=c.assembly.sideEdges.find(e=>e.zone==='landing'&&e.side===panel.edge.side);
   expect(edge).toBeDefined();
   expect(Math.hypot(panel.edge.b.x-panel.edge.a.x,panel.edge.b.y-panel.edge.a.y))
    .toBeLessThanOrEqual(Math.hypot(edge!.b.x-edge!.a.x,edge!.b.y-edge!.a.y)+1e-6);
  }
 });
 it('supports independent side choices and avoids duplicating existing walls',()=>{
  const s={...stair('straight'),enclosureV47:{left:'full-wall' as const,right:'open' as const}};
  const p=planFor(s);const c=compileStairConstructionV54(s,p.levels![0],p.levels![1]);
  expect(c.wallPanels.every(w=>w.edge.side==='left')).toBe(true);
  const e=c.assembly.sideEdges.find(e=>e.side==='left'&&e.zone==='flight')!;
  p.levels![0].walls=[{id:'existing',start:e.a,end:e.b,height:3,thickness:.16}];
  const next=compileStairConstructionV54(s,p.levels![0],p.levels![1]);
  expect(next.wallPanels.length).toBeLessThan(c.wallPanels.length);
 });
 it('rejects a missing or reversed level without producing invalid holes',()=>{
  const s=stair('straight'),source=level('ground',0),upper=level('upper',-2);
  expect(compileStairConstructionV54(s,source,upper).issues).toContain('INVALID_LEVEL_CONNECTION');
  expect(compileStairConstructionV54(s,source,upper).openings).toEqual([]);
 });
});
