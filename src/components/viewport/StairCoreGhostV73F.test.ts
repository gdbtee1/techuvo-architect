import {describe,it,expect} from 'vitest';
import {polygonToGhostGeometryV73F} from './StairCoreGhostGeometryV73F';

describe('V73F stair ghost geometry is world-space and non-destructive',()=>{
  it('places rectangular tread top at exact elevation with thickness below',()=>{
    const g=polygonToGhostGeometryV73F([{x:2,y:3},{x:4,y:3},{x:4,y:5},{x:2,y:5}],3.9,0.15);
    const b=g.boundingBox!;
    expect(b.min.x).toBeCloseTo(2,4);expect(b.max.x).toBeCloseTo(4,4);
    expect(b.min.z).toBeCloseTo(3,4);expect(b.max.z).toBeCloseTo(5,4);
    expect(b.min.y).toBeCloseTo(3.75,4);expect(b.max.y).toBeCloseTo(3.9,4);
    g.dispose();
  });
  it('rejects zero-thickness, nonfinite and malformed polygons rather than drawing ghost solids',()=>{
    expect(()=>polygonToGhostGeometryV73F([{x:0,y:0}],3,0.15)).toThrow('INVALID_GHOST_SOLID');
    expect(()=>polygonToGhostGeometryV73F([{x:0,y:0},{x:1,y:0},{x:0,y:1}],3,0)).toThrow();
    expect(()=>polygonToGhostGeometryV73F([{x:0,y:0},{x:Infinity,y:0},{x:0,y:1}],3,0.1)).toThrow();
  });
});
