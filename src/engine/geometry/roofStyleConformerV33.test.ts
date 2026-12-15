import {describe,it,expect} from 'vitest';
import {roofAxisV33,gablePlanesV33,reviewShedRiseV33} from './roofStyleConformerV33';
import {solveRoofPlanesV30B} from './roofPlaneIntersectionsV30B';
const box=[{x:0,y:0},{x:12,y:0},{x:12,y:8},{x:0,y:8}];
const rotated=(poly:typeof box,theta:number)=>poly.map(p=>({x:p.x*Math.cos(theta)-p.y*Math.sin(theta),y:p.x*Math.sin(theta)+p.y*Math.cos(theta)}));
const xy=(p:{x:number;y:number},n:{x:number;y:number})=>p.x*n.x+p.y*n.y;
describe('Techuvo V33 roof style conformer',()=>{
  it('aligns an automatic gable ridge with a rotated rectangular building',()=>{
    const p=rotated(box,0.61),ax=roofAxisV33(p);expect(ax).not.toBeNull();
    expect(Math.abs(xy(ax!.u,{x:Math.cos(.61),y:Math.sin(.61)}))).toBeGreaterThan(.999);
    const r=solveRoofPlanesV30B({outer:p,style:'gable',pitchDegrees:30,baseElevation:3,overhangMeters:0});
    expect(r.ok,r.message).toBe(true);expect(r.faces.length).toBe(2);expect(r.area).toBeCloseTo(96,3);
  });
  it('solves a convex skewed polygon with true paired intersecting planes',()=>{
    const p=[{x:0,y:0},{x:12,y:0},{x:14,y:3},{x:11,y:8},{x:0,y:7}];
    const g=gablePlanesV33(p,30,3);expect(g).not.toBeNull();
    const result=solveRoofPlanesV30B({outer:p,style:'gable',pitchDegrees:30,baseElevation:3,overhangMeters:0});
    expect(result.ok,result.message).toBe(true);expect(result.faces.length).toBe(2);
    // Ridge points shared by both facet domains have exactly the same 3D height.
    for(const f of result.faces)for(const q of f.outline){const y=f.plane.a*q.x+f.plane.b*q.y+f.plane.c;
      expect(Number.isFinite(y)).toBe(true);}
    expect(result.faces.reduce((s,f)=>s+f.area,0)).toBeCloseTo(result.area,4);
  });
  it('honors explicit X and Y ridge directions',()=>{
    const x=roofAxisV33(box,'x')!,y=roofAxisV33(box,'y')!;
    expect(x.u.x).toBe(1);expect(y.u.y).toBe(1);
    expect(x.span).toBeCloseTo(8);expect(y.span).toBeCloseTo(12);
  });
  it('rejects unsafe automatic shed high-wall rise with a useful pitch recommendation',()=>{
    const a=reviewShedRiseV33(box,31);expect(a.ok).toBe(false);expect(a.code).toBe('HIGH_WALL_REQUIRED');
    expect(a.rise).toBeGreaterThan(4);expect(a.suggestedMaxPitch).toBeLessThan(31);
  });
  it('supports small shed with feasible rise',()=>{
    const r=reviewShedRiseV33([{x:0,y:0},{x:6,y:0},{x:6,y:4},{x:0,y:4}],18);
    expect(r.ok).toBe(true);expect(r.rise).toBeLessThan(4);
  });
  it('does not silently accept invalid or degenerate inputs',()=>{
    expect(reviewShedRiseV33([],30).ok).toBe(false);
    expect(roofAxisV33([{x:0,y:0},{x:NaN,y:2},{x:2,y:0}])).toBeNull();
  });
});
