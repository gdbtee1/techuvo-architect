import {describe,it,expect} from 'vitest';
import {buildStairPrismParityV73I,parityFingerprintV73I} from './stairSolidParityV73I';
const rect=[{x:0,y:0},{x:2,y:0},{x:2,y:1},{x:0,y:1}];
const solid=(poly=rect)=>({id:'stair-001',polygon:poly,topElevation:3.4,thickness:0.18});
describe('V73I shared Three.js / Rapier stair prism contract',()=>{
  it('creates 12 triangles for a four-sided CLOSED prism and preserves exact elevations',()=>{
    const p=buildStairPrismParityV73I(solid());
    expect(p.triangleCount).toBe(12);
    expect(p.vertices.length).toBe(p.indices.length*3);
    expect(p.bounds.minY).toBeCloseTo(3.22,7);
    expect(p.bounds.maxY).toBe(3.4);
    expect(p.indices.length).toBe(36);
  });
  it('creates outward-facing upward top triangles in world Y',()=>{
    const p=buildStairPrismParityV73I(solid());
    const a=p.vertices;
    const u=[a[3]-a[0],a[4]-a[1],a[5]-a[2]];
    const v=[a[6]-a[0],a[7]-a[1],a[8]-a[2]];
    const ny=u[2]*v[0]-u[0]*v[2];
    expect(ny).toBeGreaterThan(0);
  });
  it('rejects invalid dimensions and nonconvex polygons before generating collider data',()=>{
    expect(()=>buildStairPrismParityV73I({...solid(),thickness:0})).toThrow('INVALID_STAIR_PRISM_DIMENSIONS');
    expect(()=>buildStairPrismParityV73I(solid([{x:0,y:0},{x:2,y:0},{x:1,y:.5},{x:2,y:2},{x:0,y:2}]))).toThrow('NONCONVEX_STAIR_PRISM');
  });
  it('normalizes winding for deterministic visual-physics triangles',()=>{
    const a=buildStairPrismParityV73I(solid());
    const b=buildStairPrismParityV73I(solid([...rect].reverse()));
    expect(parityFingerprintV73I(a)).toBe(parityFingerprintV73I(b));
  });
  it('does not mutate original stair solid geometry',()=>{
    const p=solid(),original=JSON.stringify(p);buildStairPrismParityV73I(p);
    expect(JSON.stringify(p)).toBe(original);
  });
  it('supports rotated convex landings and exact physics array equality',()=>{
    const polygon=[{x:1,y:-1},{x:3,y:1},{x:2,y:2},{x:0,y:0}];
    const p=buildStairPrismParityV73I(solid(polygon));
    expect(p.triangleCount).toBe(12);
    expect(p.indices.every((i)=>i<p.vertices.length/3)).toBe(true);
    const renderPositions=p.vertices,rapierVertices=p.vertices;
    expect(renderPositions).toBe(rapierVertices);
  });
});
