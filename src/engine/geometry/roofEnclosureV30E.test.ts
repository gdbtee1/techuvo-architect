import {describe,it,expect} from 'vitest';
import {buildRoofEnclosureV30E} from './roofEnclosureV30E';
import type {P30C,RoofZoneInputV30C} from './roofZoneGraphV30C';
const pts=(v:number[][]):P30C[]=>v.map(([x,y])=>({x,y}));
const rect=pts([[0,0],[12,0],[12,8],[0,8]]);
const L=pts([[0,0],[12,0],[12,4],[4,4],[4,10],[0,10]]);
const U=pts([[0,0],[12,0],[12,10],[8,10],[8,4],[4,4],[4,10],[0,10]]);
const T=pts([[0,0],[12,0],[12,4],[8,4],[8,10],[4,10],[4,4],[0,4]]);
const input=(outer:P30C[],options:Partial<RoofZoneInputV30C>={}):RoofZoneInputV30C=>({
  outer,style:'hip',baseElevation:3.6,pitchDegrees:28,overhangMeters:0,...options,
});
function closed(outer:P30C[],expectedArea:number){
  const r=buildRoofEnclosureV30E(input(outer));
  expect(r.ok,r.issues.join(' | ')).toBe(true);
  expect(r.renderReady).toBe(false);
  expect(r.code).toBe(undefined);
  expect(r.topArea).toBeCloseTo(expectedArea,3);
  expect(r.undersideArea).toBeCloseTo(expectedArea,3);
  expect(r.shellTriangles).toBeGreaterThan(0);
  expect(r.boundarySegments).toBeGreaterThan(2);
  expect(r.unmatchedEdges).toBe(0);
  expect(r.verticalStepSegments).toBe(0);
  expect(r.positions).toHaveLength(r.shellTriangles*9);
  expect(r.normals).toHaveLength(r.positions.length);
  expect(r.uvs).toHaveLength(r.shellTriangles*6);
  for(const n of r.normals)expect(Number.isFinite(n)).toBe(true);
  return r;
}
describe('Techuvo V30E closed roof shell candidate — NOT a production renderer',()=>{
  it('makes a closed rectangular hip shell',()=>closed(rect,96));
  it('makes a closed L-shaped shell without internal fascia',()=>closed(L,72));
  it('makes a closed U-shaped shell with an unfilled courtyard notch',()=>closed(U,96));
  it('makes a closed T-shaped shell with no internal walls',()=>closed(T,72));
  it('accepts a rotated L shape without template IDs',()=>{
    const a=Math.PI/6,c=Math.cos(a),s=Math.sin(a);
    closed(L.map(p=>({x:p.x*c-p.y*s,y:p.x*s+p.y*c})),72);
  });
  it('rebuilds the shell after a client moves a wall',()=>{
    const old=closed(L,72);
    const edited=closed(pts([[0,0],[14,0],[14,4],[4,4],[4,10],[0,10]]),80);
    expect(edited.topArea).toBeGreaterThan(old.topArea);
  });
  it('raises the connected top when the customer changes roof pitch',()=>{
    const a=buildRoofEnclosureV30E(input(rect,{pitchDegrees:15}));
    const b=buildRoofEnclosureV30E(input(rect,{pitchDegrees:40}));
    expect(a.ok).toBe(true);expect(b.ok).toBe(true);
    const peak=(x:number[])=>Math.max(...x.filter((_,i)=>i%3===1));
    expect(peak(b.positions)).toBeGreaterThan(peak(a.positions));
  });
  it('preserves the roof input and its material-independent geometry',()=>{
    const plan=input(L);const saved=JSON.stringify(plan);
    const a=buildRoofEnclosureV30E(plan);
    expect(a.ok).toBe(true);expect(JSON.stringify(plan)).toBe(saved);
  });
  it('rejects overhang until shared eaves/soffits exist',()=>{
    const r=buildRoofEnclosureV30E(input(L,{overhangMeters:0.6}));
    expect(r.ok).toBe(false);expect(r.code).toBe('EXTERIOR_EAVES_PENDING');
    expect(r.renderReady).toBe(false);
  });
  it('rejects upper-story intrusion instead of hiding it',()=>{
    const r=buildRoofEnclosureV30E(input(rect),{upperStoryFootprints:[pts([[1,1],[3,1],[3,3],[1,3]])]});
    expect(r.code).toBe('UPPER_STORY_PENDING');expect(r.ok).toBe(false);
  });
  it('rejects unsupported true courtyards',()=>{
    const r=buildRoofEnclosureV30E(input(rect,{holes:[pts([[1,1],[3,1],[3,3],[1,3]])]}));
    expect(r.ok).toBe(false);expect(r.renderReady).toBe(false);
  });
  it('rejects invalid user-supplied polygon geometry',()=>{
    const r=buildRoofEnclosureV30E(input([{x:Number.NaN,y:0},...rect]));
    expect(r.ok).toBe(false);
  });
  it('rejects invalid roof shell thickness',()=>{
    expect(buildRoofEnclosureV30E(input(rect),{thicknessMeters:0}).code).toBe('INVALID_THICKNESS');
    expect(buildRoofEnclosureV30E(input(rect),{thicknessMeters:10}).ok).toBe(false);
  });
  it('retains a flat underside below the minimum eave for attic shell staging',()=>{
    const r=closed(rect,96);
    expect(r.undersideElevation<3.6).toBe(true);
  });
  it('remains fail-closed for gable zone combinations not yet solved',()=>{
    const r=buildRoofEnclosureV30E(input(pts([[0,0],[4,0],[2,3]]),{style:'gable'}));
    expect(r.ok).toBe(false);expect(r.code).toBe('JOINED_SURFACE_UNSUPPORTED');
  });
});
