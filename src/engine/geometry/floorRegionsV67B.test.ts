import {describe,it,expect} from 'vitest';
import {resolveFloorRegionsV67B,approximateOverlapAreaV67B} from './floorRegionsV67B';
import type {ArchitecturalSpace,Point2D} from '../../types/architecture';
const rect=(x:number,y:number,w:number,h:number):Point2D[]=>[
  {x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const space=(id:string,kind:ArchitecturalSpace['kind'],p:Point2D[]):ArchitecturalSpace=>({
  id,name:id,kind,visible:true,elevation:0,boundary:p,
  floor:{materialId:kind==='patio'?'outdoor-pavers':'oak-natural',rotation:0,scale:1}
});
const room=(id:string,points:Point2D[])=>({id,points,
  area:Math.abs(points.reduce((sum,a,i)=>{const b=points[(i+1)%points.length];return sum+a.x*b.y-b.x*a.y;},0))/2});
describe('V67B floor assembly authority',()=>{
 it('creates one fallback physical floor for each independent enclosed room',()=>{
  const result=resolveFloorRegionsV67B([room('A',rect(0,0,4,4)),room('B',rect(4,0,4,4))],[],7.4);
  expect(result.regions).toHaveLength(2);expect(result.regions.every(r=>r.source==='detected')).toBe(true);
  expect(result.regions.every(r=>r.elevation===7.4)).toBe(true);
 });
 it('uses updated wall geometry for a near-identical saved space, while preserving its material',()=>{
  const saved=space('Kitchen','interior',rect(0,0,4,4));
  const altered=rect(0,0,4.05,4);
  const result=resolveFloorRegionsV67B([room('wall-face',altered)],[saved],3.9);
  expect(result.regions).toHaveLength(1);
  expect(result.regions[0].source).toBe('saved');
  expect(result.regions[0].boundary).toEqual(altered);
  expect(result.regions[0].space.floor.materialId).toBe('oak-natural');
  expect(saved.boundary).toEqual(rect(0,0,4,4));
 });
 it('de-duplicates saved floor polygons, including reversed vertex order',()=>{
  const poly=rect(0,0,5,4);
  const result=resolveFloorRegionsV67B([],[space('one','interior',poly),space('two','interior',[...poly].reverse())],0);
  expect(result.regions).toHaveLength(1);expect(result.issues.some(s=>s.includes('DUPLICATE_SAVED_FLOOR'))).toBe(true);
 });
 it('does not create a room slab over a saved patio; preserves its outdoor material',()=>{
  const result=resolveFloorRegionsV67B([room('R',rect(0,0,5,5))],[space('pad','patio',rect(0,0,5,5))],0);
  expect(result.regions).toHaveLength(1);expect(result.regions[0].space.kind).toBe('patio');
  expect(result.regions[0].space.floor.materialId).toBe('outdoor-pavers');
 });
 it('rejects voids and does not refill them via room detection',()=>{
  const result=resolveFloorRegionsV67B([room('R',rect(0,0,3,3))],[space('atrium','void',rect(0,0,3,3))],7.4);
  expect(result.regions).toHaveLength(0);
 });
 it('reconstructs a uniquely matched partially stale saved floor',()=>{
  const result=resolveFloorRegionsV67B([room('R',rect(0,0,4,4))],[space('old','interior',rect(0,0,2,4))],0);
  expect(result.regions).toHaveLength(1);
  expect(result.regions[0].boundary).toEqual(rect(0,0,4,4));
 });
 it('rejects self-crossing saved polygons rather than passing invalid slab triangulation',()=>{
  const bad=[{x:0,y:0},{x:4,y:4},{x:0,y:4},{x:4,y:0}];
  const result=resolveFloorRegionsV67B([],[space('bad','interior',bad)],0);
  expect(result.regions).toHaveLength(0);
  expect(result.issues).toContain('bad:INVALID_FLOOR_BOUNDARY');
 });
 it('reports zero shared area for merely touching floor footprints',()=>{
  expect(approximateOverlapAreaV67B(rect(0,0,4,4),rect(4,0,3,3))).toBe(0);
 });
});
