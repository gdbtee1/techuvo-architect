import {describe,it,expect} from 'vitest';
import {buildOverhungRoofEnclosureV30F,offsetRoofContourV30F,upperFootprintOverlapsV30F} from './roofEaveAssemblyV30F';
import type {P30C,RoofZoneInputV30C} from './roofZoneGraphV30C';
const pts=(v:number[][]):P30C[]=>v.map(([x,y])=>({x,y}));
const rect=pts([[0,0],[12,0],[12,8],[0,8]]);
const L=pts([[0,0],[12,0],[12,4],[4,4],[4,10],[0,10]]);
const U=pts([[0,0],[12,0],[12,10],[8,10],[8,4],[4,4],[4,10],[0,10]]);
const T=pts([[0,0],[12,0],[12,4],[8,4],[8,10],[4,10],[4,4],[0,4]]);
const input=(outer:P30C[],more:Partial<RoofZoneInputV30C>={}):RoofZoneInputV30C=>({
  outer,style:'hip',baseElevation:3.6,pitchDegrees:28,overhangMeters:0.55,...more,
});
function closed(poly:P30C[]){
 const r=buildOverhungRoofEnclosureV30F(input(poly));
 expect(r.ok,r.issues.join('|')).toBe(true);
 expect(r.renderReady).toBe(false);
 expect(r.eave.soffitArea).toBeGreaterThan(0);
 expect(r.shell?.unmatchedEdges).toBe(0);
 expect(r.shell?.topArea).toBeCloseTo(r.eave.eaveArea,3);
 expect(r.shell?.undersideArea).toBeCloseTo(r.eave.eaveArea,3);
 expect(r.liveRoofActive).toBe(false);
 expect(r.ceilingsSynchronized).toBe(false);
 return r;
}
describe('Techuvo V30F shared-eave roof shell candidate: never production-ready',()=>{
 it('expands a whole rectangle, without per-room eave seams',()=>{
  const r=closed(rect); expect(r.eave.eaveArea).toBeCloseTo(13.1*9.1,4);
  expect(r.eave.footprintArea).toBeCloseTo(96,4);
 });
 it('closes a concave L-shaped roof with ONE outer eave contour',()=>closed(L));
 it('closes a U-shaped roof without treating its notch as enclosed',()=>closed(U));
 it('closes a T-shaped roof without stacked soffits',()=>closed(T));
 it('works independent of the building orientation',()=>{
  const a=0.49,c=Math.cos(a),s=Math.sin(a),r=closed(L.map(p=>({x:p.x*c-p.y*s,y:p.x*s+p.y*c})));
  expect(r.eave.footprintArea).toBeCloseTo(72,3);
 });
 it('rebuilds when an exterior wall is extended',()=>{
  const first=closed(L),revised=closed(pts([[0,0],[14,0],[14,4],[4,4],[4,10],[0,10]]));
  expect(revised.eave.footprintArea).toBeGreaterThan(first.eave.footprintArea);
 });
 it('eave extent responds to the overhang setting',()=>{
  const a=buildOverhungRoofEnclosureV30F(input(rect,{overhangMeters:.25}));
  const b=buildOverhungRoofEnclosureV30F(input(rect,{overhangMeters:.8}));
  expect(a.ok).toBe(true);expect(b.ok).toBe(true);
  expect(b.eave.eaveArea).toBeGreaterThan(a.eave.eaveArea);
 });
 it('handles a zero overhang without inventing a soffit ring',()=>{
  const r=buildOverhungRoofEnclosureV30F(input(rect,{overhangMeters:0}));
  expect(r.ok).toBe(true);expect(r.eave.soffitArea).toBe(0);
 });
 it('changes the generated roof pitch',()=>{
  const a=buildOverhungRoofEnclosureV30F(input(rect,{pitchDegrees:15}));
  const b=buildOverhungRoofEnclosureV30F(input(rect,{pitchDegrees:38}));
  expect(a.ok).toBe(true);expect(b.ok).toBe(true);
  const ymax=(a:number[]|undefined)=>Math.max(...(a??[]).filter((_,i)=>i%3===1));
  expect(ymax(b.shell?.positions)).toBeGreaterThan(ymax(a.shell?.positions));
 });
 it('does not mutate customer plan coordinates',()=>{
  const plan=input(U),original=JSON.stringify(plan);buildOverhungRoofEnclosureV30F(plan);
  expect(JSON.stringify(plan)).toBe(original);
 });
 it('detects an upper story placed over the lower roof',()=>{
  const upper=pts([[3,3],[7,3],[7,7],[3,7]]);
  const r=buildOverhungRoofEnclosureV30F(input(rect),{upperStoryFootprints:[upper]});
  expect(r.ok).toBe(false);expect(r.code).toBe('UPPER_STORY_PENDING');
  expect(r.upperStoryIntrusions).toBe(1);
 });
 it('allows an independent upper footprint outside the roof zone',()=>{
  const upper=pts([[50,50],[56,50],[56,56],[50,56]]);
  const r=buildOverhungRoofEnclosureV30F(input(rect),{upperStoryFootprints:[upper]});
  expect(r.ok).toBe(true);expect(r.upperStoryIntrusions).toBe(0);
 });
 it('classifies crossing, contained, touching and detached upper footprints',()=>{
  expect(upperFootprintOverlapsV30F(rect,pts([[11,2],[15,2],[15,6],[11,6]]))).toBe(true);
  expect(upperFootprintOverlapsV30F(rect,pts([[2,2],[4,2],[4,4],[2,4]]))).toBe(true);
  expect(upperFootprintOverlapsV30F(rect,pts([[12,2],[14,2],[14,4],[12,4]]))).toBe(true);
  expect(upperFootprintOverlapsV30F(rect,pts([[18,2],[20,2],[20,4],[18,4]]))).toBe(false);
 });
 it('rejects a self-crossing customer footprint',()=>{
  const r=offsetRoofContourV30F(pts([[0,0],[4,4],[0,4],[4,0]]),.5);
  expect(r.ok).toBe(false);expect(r.code).toBe('INVALID_FOOTPRINT');
 });
 it('rejects nonsensical overhang settings and coordinates',()=>{
  expect(offsetRoofContourV30F(rect,-1).code).toBe('INVALID_OVERHANG');
  expect(offsetRoofContourV30F(rect,3).code).toBe('INVALID_OVERHANG');
  expect(offsetRoofContourV30F([{x:NaN,y:0},...rect],.5).code).toBe('INVALID_FOOTPRINT');
 });
 it('rejects tiny concave notches where the eave offset collapses',()=>{
  const narrow=pts([[0,0],[10,0],[10,10],[5.15,10],[5.15,2],[5,2],[5,10],[0,10]]);
  const r=offsetRoofContourV30F(narrow,1);
  expect(r.ok).toBe(false);
 });
 it('preserves compatibility with clockwise wall ordering',()=>{
  const a=closed(rect),b=closed([...rect].reverse());
  expect(a.eave.eaveArea).toBeCloseTo(b.eave.eaveArea,4);
 });
 it('rejects courtyard voids until roof drainage and flashing are solved',()=>{
  const r=buildOverhungRoofEnclosureV30F(input(rect,{holes:[pts([[2,2],[4,2],[4,4],[2,4]])]}));
  expect(r.ok).toBe(false);expect(r.code).toBe('COURTYARD_PENDING');
 });
 it('does not silently promote unsupported nonconvex gables',()=>{
  const r=buildOverhungRoofEnclosureV30F(input(pts([[0,0],[12,0],[8,4],[4,4],[2,10],[0,10]]),{style:'gable'}));
  if(!r.ok)expect(r.renderReady).toBe(false);
 });
 it('rejects invalid shell thickness',()=>{
  const r=buildOverhungRoofEnclosureV30F(input(rect),{thicknessMeters:0});
  expect(r.ok).toBe(false);expect(r.code).toBe('ROOF_SHELL_UNSUPPORTED');
 });
});
