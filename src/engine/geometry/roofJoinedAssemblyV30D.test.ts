import {describe,it,expect} from 'vitest';
import {buildJoinedRoofAssemblyV30D, type JoinedRoofResultV30D} from './roofJoinedAssemblyV30D';
import type {P30C,RoofZoneInputV30C} from './roofZoneGraphV30C';
const pts=(v:number[][]):P30C[]=>v.map(([x,y])=>({x,y}));
const rectangle=pts([[0,0],[12,0],[12,8],[0,8]]);
const L=pts([[0,0],[12,0],[12,4],[4,4],[4,10],[0,10]]);
const U=pts([[0,0],[12,0],[12,10],[8,10],[8,4],[4,4],[4,10],[0,10]]);
const T=pts([[0,0],[12,0],[12,4],[8,4],[8,10],[4,10],[4,4],[0,4]]);
const input=(outer:P30C[],o:Partial<RoofZoneInputV30C>={}):RoofZoneInputV30C=>
  ({outer,style:'hip',baseElevation:3.6,pitchDegrees:28,overhangMeters:0,...o});
function safe(r:JoinedRoofResultV30D){
 expect(r.ok,JSON.stringify(r.issues)).toBe(true);
 expect(r.coveredArea).toBeCloseTo(r.sourceArea,2);
 expect(r.seamGapSamples).toBe(0);expect(r.steppedSeamSamples).toBe(0);
 expect(r.triangles).toBeGreaterThan(0);
 expect(r.positions).toHaveLength(r.triangles*9);
 expect(r.normals).toHaveLength(r.positions.length);
 expect(r.uvs).toHaveLength(r.triangles*6);
 // The generated roof is a top-surface candidate only.
 expect(r.renderReady).toBe(false);
 expect(r.upperStoryClippingComplete).toBe(false);
}
describe('V30D — exact joined roof upper-surface overlay (NOT production-ready)',()=>{
 it('joins a rectangle without duplicated planar faces',()=>{const r=buildJoinedRoofAssemblyV30D(input(rectangle));safe(r);expect(r.joinedFaces.length).toBe(4);});
 it('joins an L-shaped hip roof without stacked faces',()=>{const r=buildJoinedRoofAssemblyV30D(input(L));safe(r);expect(r.joinedFaces.length).toBeGreaterThan(4);});
 it('joins U-shaped roof zones across their shared interior boundary',()=>safe(buildJoinedRoofAssemblyV30D(input(U))));
 it('joins a T-shaped hip roof',()=>safe(buildJoinedRoofAssemblyV30D(input(T))));
 it('handles angled user-built geometry',()=>{
  const a=Math.PI/6,rotate=(p:P30C)=>({x:p.x*Math.cos(a)-p.y*Math.sin(a),y:p.x*Math.sin(a)+p.y*Math.cos(a)});
  safe(buildJoinedRoofAssemblyV30D(input(L.map(rotate))));
 });
 it('recomputes from edited walls instead of stale roof polygons',()=>{
  const old=buildJoinedRoofAssemblyV30D(input(L));const widened=buildJoinedRoofAssemblyV30D(input(pts([[0,0],[14,0],[14,4],[4,4],[4,10],[0,10]])));
  safe(old);safe(widened);expect(widened.coveredArea).toBeGreaterThan(old.coveredArea);
 });
 it('raises roof facets after a pitch change',()=>{
  const a=buildJoinedRoofAssemblyV30D(input(rectangle,{pitchDegrees:15}));
  const b=buildJoinedRoofAssemblyV30D(input(rectangle,{pitchDegrees:40}));
  safe(a);safe(b);expect(Math.max(...b.positions.filter((_,i)=>i%3===1))).toBeGreaterThan(Math.max(...a.positions.filter((_,i)=>i%3===1)));
 });
 it('has upward-facing top triangles',()=>{
  const r=buildJoinedRoofAssemblyV30D(input(L));safe(r);
  for(let i=1;i<r.normals.length;i+=3)expect(r.normals[i]).toBeGreaterThan(0);
 });
 it('flat roof uses a single coherent height and fully covers a concave mass',()=>{
  const r=buildJoinedRoofAssemblyV30D(input(U,{style:'flat'}));safe(r);
  expect(r.positions.filter((_,i)=>i%3===1).every(y=>Math.abs(y-3.6)<1e-5)).toBe(true);
 });
 it('rejects ambiguous gable zone geometry, rather than converting it to hip',()=>{
  const r=buildJoinedRoofAssemblyV30D(input(pts([[0,0],[4,0],[2,3]]),{style:'gable'}));expect(r.ok).toBe(false);expect(r.code).toBe('ZONE_UNSUPPORTED');
 });
 it('rejects multi-wing exterior overhang as unfinished and never calls it render ready',()=>{
  const r=buildJoinedRoofAssemblyV30D(input(L,{overhangMeters:0.65}));expect(r.ok).toBe(false);
  expect(r.code).toBe('EXTERIOR_EAVES_PENDING');expect(r.renderReady).toBe(false);
 });
 it('rejects arbitrary courtyards until roof void/valley closure is implemented',()=>{
  const r=buildJoinedRoofAssemblyV30D(input(rectangle,{holes:[pts([[2,2],[4,2],[4,4],[2,4]])]}));
  expect(r.ok).toBe(false);expect(r.code).toBe('ZONE_UNSUPPORTED');
 });
 it('does not mutate a client design',()=>{
  const plan=input(L);const before=JSON.stringify(plan);buildJoinedRoofAssemblyV30D(plan);
  expect(JSON.stringify(plan)).toBe(before);
 });
 it('fails gracefully on bad imported wall geometry',()=>{
  const r=buildJoinedRoofAssemblyV30D(input([{x:Number.NaN,y:0},...rectangle]));expect(r.ok).toBe(false);
 });
});
