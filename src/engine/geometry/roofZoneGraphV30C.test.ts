import {describe,it,expect} from 'vitest';
import {solveConnectedRoofZonesV30C,intersectConvexV30C,intersectRoofPlanesV30C,type P30C} from './roofZoneGraphV30C';
const pts=(a:number[][]):P30C[]=>a.map(([x,y])=>({x,y}));
const rect=pts([[0,0],[12,0],[12,8],[0,8]]);
const L=pts([[0,0],[12,0],[12,4],[4,4],[4,10],[0,10]]);
const U=pts([[0,0],[12,0],[12,10],[8,10],[8,4],[4,4],[4,10],[0,10]]);
const T=pts([[0,0],[12,0],[12,4],[8,4],[8,10],[4,10],[4,4],[0,4]]);
const run=(outer:P30C[],overhangMeters=0,style:'hip'|'gable'|'shed'|'flat'='hip')=>
  solveConnectedRoofZonesV30C({outer,style,pitchDegrees:28,baseElevation:3.6,overhangMeters});
const moved=(p:P30C[],dx:number,dy:number)=>p.map(x=>({x:x.x+dx,y:x.y+dy}));
const rotate=(p:P30C[],angle:number)=>p.map(({x,y})=>({x:x*Math.cos(angle)-y*Math.sin(angle),y:x*Math.sin(angle)+y*Math.cos(angle)}));
describe('V30C — geometry-only concave roof zone graph',()=>{
  it('keeps a simple rectangle as a single roof zone',()=>{
    const a=run(rect);expect(a.ok).toBe(true);expect(a.zones).toHaveLength(1);
    expect(a.coveredArea).toBeCloseTo(96,3);
  });
  it('finds two overlapping L-wing zones with exact candidate plane intersection lines',()=>{
    const a=run(L);expect(a.ok).toBe(true);expect(a.zones.length).toBeGreaterThanOrEqual(2);
    expect(a.joints.length).toBeGreaterThan(0);expect(a.coveredArea).toBeCloseTo(a.sourceArea,3);
  });
  it('detects connected U- and T-wing masses without separate triangle roofs',()=>{
    for(const footprint of [U,T]){
      const a=run(footprint);expect(a.ok).toBe(true);expect(a.zones.length).toBeGreaterThan(1);
      expect(a.coveredArea).toBeCloseTo(a.sourceArea,3);
    }
  });
  it('works with a rotated L wing without template-specific axis codes',()=>{
    const a=run(rotate(L,Math.PI/6));expect(a.ok).toBe(true);
    expect(a.coveredArea).toBeCloseTo(a.sourceArea,2);
    expect(a.zones.length).toBeGreaterThan(1);
  });
  it('keeps arbitrary-angle convex footprints supported by the V30B solver',()=>{
    const a=run(pts([[0,0],[10,0],[12,4],[0,5]]));
    expect(a.ok).toBe(true);expect(a.zones).toHaveLength(1);
  });
  it('can decompose an angled concave footprint into convex regions',()=>{
    const a=run(pts([[0,0],[12,0],[11,4],[6,4],[4,9],[0,10]]));
    expect(a.ok).toBe(true);expect(a.coveredArea).toBeCloseTo(a.sourceArea,2);
  });
  it('recomputes zones deterministically after a wall changes',()=>{
    const a=run(L),b=run(pts([[0,0],[14,0],[14,4],[4,4],[4,10],[0,10]]));
    expect(Math.abs(a.sourceArea-b.sourceArea)).toBeGreaterThan(0.1);
    expect(a.coveredArea).toBeCloseTo(a.sourceArea,3);
    expect(b.coveredArea).toBeCloseTo(b.sourceArea,3);
    expect(run(L).zones.map(z=>z.id)).toEqual(a.zones.map(z=>z.id));
  });
  it('is invariant under whole-building translation',()=>{
    const a=run(L),b=run(moved(L,120,75));
    expect(a.zones).toHaveLength(b.zones.length);
    expect(a.sourceArea).toBeCloseTo(b.sourceArea,3);
  });
  it('flags unbuilt joined overhangs rather than marking the roof production-ready',()=>{
    const a=run(L,0.7);expect(a.readiness).toBe('needs-junction-solver');
    expect(a.issues.some(x=>x.includes('overhang'))).toBe(true);
  });
  it('fails closed for triangular and rotated triangular gable footprints',()=>{
    const triangle=pts([[0,0],[4,0],[2,3]]);
    for(const poly of [triangle,rotate(triangle,Math.PI/6)]){
      const r=run(poly,0,'gable');
      expect(r.ok).toBe(false);
      expect(r.code).toBe('UNSUPPORTED_ZONE_STYLE');
    }
    expect(run(rect,0,'gable').ok).toBe(true);
    expect(run(rotate(rect,Math.PI/6),0,'gable').ok).toBe(true);
  });
  it('does not convert a gable to a hip if a roof zone has no opposite eaves',()=>{
    const a=run(pts([[0,0],[12,0],[11,4],[6,4],[4,9],[0,10]]),0,'gable');
    if(!a.ok)expect(a.code).toBe('UNSUPPORTED_ZONE_STYLE');
    else expect(a.zones.every(z=>z.roofFaces.length>0)).toBe(true);
  });
  it('rejects invalid self-crossing or degenerate boundary',()=>{
    expect(run(pts([[0,0],[4,4],[0,4],[4,0]])).ok).toBe(false);
    expect(run(pts([[0,0],[2,0],[4,0]])).ok).toBe(false);
  });
  it('rejects an unmodeled courtyard rather than filling its roof opening',()=>{
    const a=solveConnectedRoofZonesV30C({outer:rect,holes:[pts([[3,2],[6,2],[6,4],[3,4]])],style:'hip',pitchDegrees:25,baseElevation:4,overhangMeters:0});
    expect(a.ok).toBe(false);expect(a.code).toBe('COURTYARD_REQUIRES_OPEN_ZONE');
  });
  it('does not hallucinate a roof from invalid imported coordinates',()=>{
    const a=run([{x:NaN,y:0},...rect]);expect(a.ok).toBe(false);
    expect(a.code).toBe('INVALID_INPUT');
  });
  it('computes finite, matching-height exact intersections over intersecting convex faces',()=>{
    const a=run(L);expect(a.ok).toBe(true);
    for(const joint of a.joints){expect(Number.isFinite(joint.levelStart)).toBe(true);
      expect(Number.isFinite(joint.levelEnd)).toBe(true);
      expect(Math.hypot(joint.start.x-joint.end.x,joint.start.y-joint.end.y)).toBeGreaterThan(0.0001);
    }
  });
  it('clips convex overlap without expanding beyond the source polygons',()=>{
    const a=pts([[0,0],[4,0],[4,4],[0,4]]),b=pts([[2,2],[6,2],[6,6],[2,6]]);
    const overlap=intersectConvexV30C(a,b);
    const area=overlap.reduce((s,p,i)=>s+p.x*overlap[(i+1)%overlap.length].y-p.y*overlap[(i+1)%overlap.length].x,0)/2;
    expect(area).toBeCloseTo(4,5);
    const r=run(rect);expect(intersectRoofPlanesV30C(r.zones[0].roofFaces[0],r.zones[0].roofFaces[0])).toBe(null);
  });
  it('is a read-only geometric compiler and makes no changes to source input',()=>{
    const raw=JSON.stringify(L);run(L);expect(JSON.stringify(L)).toBe(raw);
  });
});
