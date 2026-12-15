import {describe,it,expect} from 'vitest';
import {subtractConvexFloorVoidsV24,floorTrianglesAreaV24,type TriangleV24} from './convexFloorVoidV24';
// Use proper 2-triangle quad.
const big:TriangleV24[]=[
 [{x:0,y:0},{x:10,y:0},{x:10,y:10}],
 [{x:0,y:0},{x:10,y:10},{x:0,y:10}],
];
const hole=[{x:4,y:4},{x:6,y:4},{x:6,y:7},{x:4,y:7}];
describe('convex polygon floor void subtraction',()=>{
 it('subtracts a rectangular opening from triangulated room',()=>{
  const out=subtractConvexFloorVoidsV24(big,[hole]);
  expect(floorTrianglesAreaV24(out)).toBeCloseTo(94,6);
 });
 it('subtracts a rotated hole and preserves surrounding floor',()=>{
  const rotated=[{x:4,y:3},{x:7,y:4},{x:6,y:7},{x:3,y:6}];
  const out=subtractConvexFloorVoidsV24(big,[rotated]);
  expect(floorTrianglesAreaV24(out)).toBeCloseTo(90,6);
 });
 it('rejects nonconvex holes until decomposed',()=>{
  const l=[{x:1,y:1},{x:4,y:1},{x:4,y:2},{x:2,y:2},{x:2,y:4},{x:1,y:4}];
  expect(()=>subtractConvexFloorVoidsV24(big,[l])).toThrow('NONCONVEX');
 });
 it('handles cutout intersecting outer boundary',()=>{
  const crossing=[{x:-2,y:2},{x:2,y:2},{x:2,y:5},{x:-2,y:5}];
  const out=subtractConvexFloorVoidsV24(big,[crossing]);
  expect(floorTrianglesAreaV24(out)).toBeCloseTo(94,6);
 });
});
