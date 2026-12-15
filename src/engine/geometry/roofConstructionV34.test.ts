import {describe,it,expect} from 'vitest';
import type {FloorPlan,Point2D,Wall} from '../../types/architecture';
import {analyzeRoofConstructionV34} from './roofConstructionV34';
const rect:Point2D[]=[{x:0,y:0},{x:12,y:0},{x:12,y:8},{x:0,y:8}];
const makeWalls=(p:Point2D[],prefix='w'):Wall[]=>p.map((x,i)=>({id:`${prefix}-${i}`,start:x,end:p[(i+1)%p.length],height:2.7,thickness:0.15}));
const makePlan=(p:Point2D[],style:'gable'|'shed'|'hip'|'flat'='gable',pitch=30,overhang=0):FloorPlan=>({
 id:'test',name:'Custom from scratch',units:'meters',walls:makeWalls(p),openings:[],sceneObjects:[],
 createdAt:'2026-01-01',updatedAt:'2026-01-01',roof:{style,pitch,overhang,ridgeDirection:'auto',finish:'shingle-charcoal'}
});
const rotate=(p:Point2D[],rad:number)=>p.map(q=>({x:q.x*Math.cos(rad)-q.y*Math.sin(rad),y:q.x*Math.sin(rad)+q.y*Math.cos(rad)}));
describe('V34 construction first — actual support geometry',()=>{
 it('calculates Gable ridge and wall infill on a newly drawn house',()=>{
  const report=analyzeRoofConstructionV34(makePlan(rect,'gable',30));
  expect(report.safe).toBe(true);
  const m=report.masses[0];expect(m.supportSpan).toBeCloseTo(8,3);
  expect(m.requiredRise).toBeCloseTo(8*Math.tan(Math.PI/6)/2,3);
  expect(m.supportPanels).toBeGreaterThan(0);
  expect(m.positions.length%9).toBe(0);
  expect(m.positions.every(Number.isFinite)).toBe(true);
  expect(Math.max(...m.positions.filter((_,i)=>i%3===1))).toBeGreaterThan(2.7);
 });
 it('keeps gable supports aligned to a rotated property instead of world X',()=>{
  const report=analyzeRoofConstructionV34(makePlan(rotate(rect,0.52),'gable'));
  expect(report.safe).toBe(true);
  expect(report.masses[0].supportSpan).toBeCloseTo(8,2);
  expect(Math.abs(report.masses[0].ridgeAzimuthDegrees)).toBeGreaterThan(10);
 });
 it('rejects an implausibly tall Shed without creating fake high walls',()=>{
  const report=analyzeRoofConstructionV34(makePlan(rect,'shed',31));
  expect(report.safe).toBe(false);
  expect(report.masses[0].reason).toBe('HIGH_WALL_REQUIRED');
  expect(report.masses[0].positions).toEqual([]);
  expect(report.masses[0].suggestedPitchDegrees).toBeLessThan(31);
 });
 it('offers wall infill for a supported low-pitch Shed without mutating source',()=>{
  const plan=makePlan(rect,'shed',10,0.5),before=JSON.stringify(plan);
  const result=analyzeRoofConstructionV34(plan);
  expect(result.safe).toBe(true);
  expect(result.masses[0].requiredRise).toBeGreaterThan(0);
  expect(result.masses[0].positions.length).toBeGreaterThan(0);
  expect(JSON.stringify(plan)).toBe(before);
 });
 it('changes supports when a customer edits the exterior wall',()=>{
  const narrow=analyzeRoofConstructionV34(makePlan(rect,'gable')).masses[0];
  const grown=analyzeRoofConstructionV34(makePlan([{x:0,y:0},{x:12,y:0},{x:12,y:12},{x:0,y:12}],'gable')).masses[0];
  expect(grown.supportSpan).toBeGreaterThan(narrow.supportSpan);
  expect(grown.requiredRise).toBeGreaterThan(narrow.requiredRise);
 });
 it('refuses one roof support plane over concave customer-created wings',()=>{
  const l=[{x:0,y:0},{x:12,y:0},{x:12,y:4},{x:5,y:4},{x:5,y:9},{x:0,y:9}];
  const report=analyzeRoofConstructionV34(makePlan(l));
  expect(report.safe).toBe(false);
  expect(report.masses[0].reason).toBe('CONCAVE_SUPPORT_REQUIRES_ZONING');
 });
 it('does not invent lower-roof high walls through an upper story',()=>{
  const base=makePlan(rect,'gable');
  const upper=[{x:2,y:1},{x:9,y:1},{x:9,y:6},{x:2,y:6}];
  base.levels=[
   {id:'L1',index:0,name:'Ground Floor',elevation:0,height:2.7,walls:makeWalls(rect),openings:[],spaces:[],staircases:[],sceneObjects:[]} as FloorPlan['levels'] extends (infer L)[]?L:never,
   {id:'L2',index:1,name:'Upper',elevation:3,height:2.7,walls:makeWalls(upper,'upper'),openings:[],spaces:[],staircases:[],sceneObjects:[]} as FloorPlan['levels'] extends (infer L)[]?L:never
  ];
  base.activeLevelId='L1';
  const report=analyzeRoofConstructionV34(base);
  expect(report.masses.find(x=>x.levelId==='L1')?.reason).toBe('UPPER_STORY_JUNCTION');
  expect(report.safe).toBe(false);
 });
 it('rejects invalid inputs without throwing and preserves legacy projects',()=>{
  const p=makePlan(rect,'shed',30);p.walls=[];
  const report=analyzeRoofConstructionV34(p);
  expect(report.safe).toBe(false);
  expect(report.issues.length).toBeGreaterThan(0);
 });
 it('does not create gable or shed support strips for hip/flat roof styles',()=>{
  for(const type of ['flat','hip'] as const){
   const r=analyzeRoofConstructionV34(makePlan(rect,type,20));
   expect(r.safe).toBe(true);
   expect(r.masses[0].positions.length).toBe(0);
  }
 });
});
