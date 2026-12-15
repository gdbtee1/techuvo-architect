import {describe,it,expect} from 'vitest';
import type {ArchitecturalStaircase} from '../../types/architecture';
import {compileStairAssemblyV47} from './stairAssemblyV47';
import {compileStairEnclosureV50} from './stairConformingEnclosureV50';
const stair=(type:ArchitecturalStaircase['type']):ArchitecturalStaircase=>({
 id:'s',name:'Test',type,assemblyVersion:47,position:{x:0,y:0},rotation:0,
 sourceLevelId:'g',destinationLevelId:'u',width:1.35,length:type==='straight'?5.3:type==='u-shaped'?4.7:type==='bifurcated'?7.2:6.2,totalRise:2.8,stepCount:16,landingDepth:2.2,material:'oak',visible:true,railingLeft:true,railingRight:true,
 shape:type==='bifurcated'?{branchSeparation:3.6,branchWidth:1.35}:type==='curved'?{curveRadius:3.2,sweepAngle:Math.PI/2}:type==='spiral'?{curveRadius:1.8,sweepAngle:Math.PI*2}:type==='custom'?{pathPoints:[{x:0,y:-3},{x:0,y:3}]}:undefined
});
const distance=(e:{a:{x:number;y:number};b:{x:number;y:number}})=>Math.hypot(e.b.x-e.a.x,e.b.y-e.a.y);
describe('V50 stair-local full wall construction',()=>{
 for(const type of ['straight','l-shaped','u-shaped','curved','spiral','bifurcated','custom'] as const){
  it(`${type} full walls stop at the flight and short upper transition`,()=>{
   const built=compileStairAssemblyV47(stair(type));
   expect(built.issues).toEqual([]);
   const result=compileStairEnclosureV50(built,{left:'full-wall',right:'full-wall'}, {rise:2.8,lowerStoreyHeight:2.8,upperStoreyHeight:2.7});
   expect(result.issues).toEqual([]);
   expect(result.panels.length).toBeGreaterThan(2);
   expect(result.panels.filter(p=>p.zone==='arrival-throat').length).toBe(built.landings.length*2);
   expect(result.panels.filter(p=>p.zone==='arrival-throat').every(p=>distance(p.edge)<=.24+1e-6)).toBe(true);
   expect(result.panels.every(p=>p.topA>p.bottomA&&p.topB>p.bottomB)).toBe(true);
   expect(result.panels.filter(p=>p.zone==='flight').every(p=>p.topA<=2.8+1e-4&&p.topB<=2.8+1e-4)).toBe(true);
   expect(result.panels.filter(p=>p.zone==='arrival-throat').every(p=>p.bottomA>=2.8-1e-4)).toBe(true);
  });
 }
 it('flight-owned full walls end at the next-floor elevation instead of crossing upper rooms',()=>{
  const built=compileStairAssemblyV47(stair('straight'));
  const result=compileStairEnclosureV50(built,{left:'full-wall',right:'full-wall'}, {rise:2.8,lowerStoreyHeight:2.8,upperStoreyHeight:2.7});
  const first=result.panels.find(p=>p.zone==='flight'&&p.edge.side==='left')!;
  const last=[...result.panels].reverse().find(p=>p.zone==='flight'&&p.edge.side==='left')!;
  expect(first.topA).toBeCloseTo(2.76,2);
  expect(last.topB).toBeCloseTo(2.8,2);
  expect(result.panels.filter(p=>p.zone==='flight').every(p=>p.topA<=2.8+1e-6&&p.topB<=2.8+1e-6)).toBe(true);
 });
 it('Modern Luxury Estate 3.9m floor-to-floor stair never sends its flight partitions upstairs',()=>{
  const target={...stair('straight'),length:6.4,totalRise:3.9,position:{x:25,y:5.6}};
  const built=compileStairAssemblyV47(target);
  expect(built.issues).toEqual([]);
  const result=compileStairEnclosureV50(built,{left:'full-wall',right:'full-wall'}, {rise:3.9,lowerStoreyHeight:3.9,upperStoreyHeight:3.2});
  expect(result.issues).toEqual([]);
  expect(result.panels.filter(p=>p.zone==='flight').length).toBeGreaterThan(0);
  for(const p of result.panels.filter(p=>p.zone==='flight')){
   expect(p.topA).toBeLessThanOrEqual(3.900001);
   expect(p.topB).toBeLessThanOrEqual(3.900001);
  }
  expect(result.panels.filter(p=>p.zone==='arrival-throat').every(p=>distance(p.edge)<=.24+1e-6)).toBe(true);
 });
 it('half-walls follow treads and begin on the upper floor at the arrival',()=>{
  const built=compileStairAssemblyV47(stair('straight'));
  const result=compileStairEnclosureV50(built,{left:'half-wall',right:'open'}, {rise:2.8,lowerStoreyHeight:2.8,upperStoreyHeight:2.7});
  expect(result.issues).toEqual([]);
  expect(result.panels.every(p=>p.edge.side==='left')).toBe(true);
  const arrivals=result.panels.filter(p=>p.zone==='arrival-throat');
  expect(arrivals.length).toBe(built.landings.length);
  for(const panel of arrivals){
   // Geometry is correct within CAD tolerance: 2.8 + 1.05 is stored as
   // 3.8499999999999996 in IEEE-754, not the literal 3.85.
   expect(panel.bottomA).toBeCloseTo(2.8,6);
   expect(panel.bottomB).toBeCloseTo(2.8,6);
   expect(panel.topA).toBeCloseTo(3.85,6);
   expect(panel.topB).toBeCloseTo(3.85,6);
   expect(distance(panel.edge)).toBeLessThanOrEqual(.24+1e-6);
  }
 });
 it('preserves rail and glass edges for their own existing guard system',()=>{
  const built=compileStairAssemblyV47(stair('straight'));
  expect(compileStairEnclosureV50(built,{left:'railing',right:'glass'}, {rise:2.8,lowerStoreyHeight:2.8,upperStoreyHeight:2.7}).panels).toEqual([]);
 });
 it('rejects impossible floor heights instead of drawing an enclosure',()=>{
  const built=compileStairAssemblyV47(stair('straight'));
  expect(compileStairEnclosureV50(built,{left:'full-wall',right:'full-wall'}, {rise:2.8,lowerStoreyHeight:2.8,upperStoreyHeight:1.7}).issues).toContain('INSUFFICIENT_STAIR_HEADROOM');
 });
});
