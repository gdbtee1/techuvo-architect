import {describe,it,expect} from 'vitest';
import type {ArchitecturalStaircase,BuildingLevel,FloorPlan} from '../../types/architecture';
import {auditStairNetworkV73C} from './stairNetworkV73C';
const level=(name:string,index:number):BuildingLevel=>({id:name,name,index,
  elevation:index*3,height:2.8,walls:[],openings:[],sceneObjects:[],
  spaces:[{id:`room-${name}`,name:`Hall ${name}`,kind:'interior',visible:true,
    elevation:index*3,boundary:[{x:-20,y:-20},{x:20,y:-20},{x:20,y:20},{x:-20,y:20}],
    floor:{materialId:'oak-natural',scale:1,rotation:0}}]});
const stair=(from:string,to:string,id:string,position={x:0,y:0}):ArchitecturalStaircase=>({
  id,name:id,type:'straight',sourceLevelId:from,destinationLevelId:to,position,rotation:0,
  width:1.3,length:7.2,totalRise:3,stepCount:18,landingDepth:1.3,
  material:'oak',railingLeft:true,railingRight:true,visible:true,assemblyVersion:47
});
const plan=(levels:BuildingLevel[]):FloorPlan=>({id:'sample',name:'Sample building',units:'meters',
  walls:[],openings:[],sceneObjects:[],levels,activeLevelId:levels[0]?.id,
  createdAt:'2026-11-15',updatedAt:'2026-11-15'});
const codes=(p:FloorPlan)=>auditStairNetworkV73C(p).issues.map(i=>i.code);
describe('V73C universal stair network and cutout integrity',()=>{
 it('recognizes working stair + compiled destination cuts with no connectivity gaps',()=>{
  const a=level('ground',0),b=level('upper',1);
  a.staircases=[stair(a.id,b.id,'s')];
  const r=auditStairNetworkV73C(plan([a,b]));
  expect(r.totals.errors).toBe(0);
  expect(r.connections[0].cutoutsExpected).toBeGreaterThan(0);
  expect(r.connections[0].cutoutsCompiled).toBe(r.connections[0].cutoutsExpected);
  expect(r.levels.every(l=>l.connectedToLowestLevelByStairs)).toBe(true);
 });
 it('supports non-coincident flights and alternating directions across levels',()=>{
  const a=level('a',0),b=level('b',1),c=level('c',2),d=level('d',3);
  a.staircases=[stair('a','b','s1',{x:0,y:0})];
  b.staircases=[{...stair('b','c','s2',{x:8,y:0}),rotation:180}];
  c.staircases=[{...stair('c','d','s3',{x:-5,y:4}),rotation:90}];
  const r=auditStairNetworkV73C(plan([a,b,c,d]));
  expect(r.levels.every(l=>l.connectedToLowestLevelByStairs)).toBe(true);
  expect(r.issues.filter(i=>i.code==='ADJACENT_LEVEL_STAIR_GAP')).toHaveLength(0);
 });
 it('reports missing upper connections without changing the working lower staircase',()=>{
  const levels=Array.from({length:7},(_,i)=>level('level'+i,i));
  levels[0].staircases=[stair('level0','level1','known-good')];
  const p=plan(levels),before=JSON.stringify(p);
  const r=auditStairNetworkV73C(p);
  expect(r.levels.filter(l=>!l.connectedToLowestLevelByStairs)).toHaveLength(5);
  expect(r.issues.filter(i=>i.code==='ADJACENT_LEVEL_STAIR_GAP')).toHaveLength(5);
  expect(JSON.stringify(p)).toBe(before);
 });
 it('rejects dangling destinations and reversed connections',()=>{
  const a=level('a',0),b=level('b',1);
  a.staircases=[stair('a','absent','dangling')];
  b.staircases=[stair('b','a','reversed')];
  const failures=codes(plan([a,b]));
  expect(failures).toContain('STAIR_LEVEL_NOT_FOUND');
  expect(failures).toContain('INVALID_STAIR_RISE');
 });
 it('never converts manual slab holes into automatically authored stairs',()=>{
  const a=level('a',0),b=level('b',1);
  b.floorOpenings=[{id:'manual',staircaseId:'none',sourceLevelId:'a',destinationLevelId:'b',kind:'stairwell',
    source:'manual',rotation:0,clearance:0,
    polygon:[{x:10,y:10},{x:11,y:10},{x:11,y:11},{x:10,y:11}],
    bounds:{minX:10,minZ:10,maxX:11,maxZ:11}}];
  const r=auditStairNetworkV73C(plan([a,b]));
  expect(r.stairCount).toBe(0);
  expect(r.issues.some(i=>i.code==='LEGACY_STAIR_OPENING_MISSING')).toBe(false);
 });
 it('reports stale saved rise without modifying its source stair',()=>{
  const a=level('a',0),b=level('b',1);
  a.staircases=[{...stair('a','b','s'),totalRise:2}];
  const r=auditStairNetworkV73C(plan([a,b]));
  expect(r.issues.map(i=>i.code)).toContain('SAVED_STAIR_RISE_STALE');
  expect(a.staircases[0].totalRise).toBe(2);
 });
});
