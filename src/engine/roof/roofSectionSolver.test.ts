import {describe,it,expect} from 'vitest';
import {sectionFaces,sectionRidge,solveRectangularRoofSections,validateSections,type Section} from './roofSectionSolver';
const roof=(id:string,x:number,y:number,width:number,depth:number,kind:Section['kind']='gable',eave=3):Section=>({id,levelId:'level-1',rect:{x,y,width,depth},kind,eave,pitchDeg:30,materialId:'slate',ridgeAxis:'x'});
const surfaceAreaXY=(tris:ReturnType<typeof solveRectangularRoofSections>['triangles'])=>tris.reduce((sum,t)=>{const [a,b,c]=t.vertices;return sum+Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/2},0);
describe('Multi section roof solver',()=>{
 it('validates duplicate IDs, impossible roofs, and invalid levels',()=>{expect(validateSections([roof('a',0,0,4,4),roof('a',4,0,4,4)])).toContain('a: duplicate ID');expect(validateSections([roof('bad',0,0,-1,3)]).length).toBeGreaterThan(0)});
 it('generates pitched faces with an elevated ridge',()=>{const f=sectionFaces(roof('a',0,0,10,6));expect(f).toHaveLength(2);expect(f[0].b).toBeGreaterThan(0);const r=solveRectangularRoofSections([roof('a',0,0,10,6)]);expect(surfaceAreaXY(r.triangles)).toBeCloseTo(60,5)});
 it('exposes a true raised crest for symmetric and offset gables',()=>{
  const a=roof('main',0,0,10,6);const normal=sectionRidge(a);
  expect(normal?.start.z).toBeCloseTo(3+3*Math.tan(Math.PI/6),6);
  const offset=sectionRidge({...a,ridgeOffset:0.2});
  expect(offset?.start.y).toBeCloseTo(4.2,6);
  expect(offset?.start.z).toBeCloseTo(normal!.start.z,6);
  expect(solveRectangularRoofSections([a]).ridgeSegments).toHaveLength(1);
  expect(sectionRidge(roof('flat',0,0,10,6,'flat'))).toBeNull();
 });
 it('covers a two-wing L without the empty quadrant',()=>{const r=solveRectangularRoofSections([roof('main',0,0,10,4),roof('wing',0,4,4,6)]);expect(surfaceAreaXY(r.triangles)).toBeCloseTo(64,4)});
 it('trims overlaps without duplicate plan coverage',()=>{const r=solveRectangularRoofSections([roof('a',0,0,8,4),roof('b',3,2,4,7,'shed',3)]);expect(surfaceAreaXY(r.triangles)).toBeCloseTo(32+28-8,4)});
 it('respects different eave heights at overlapping sections',()=>{const r=solveRectangularRoofSections([roof('low',0,0,8,4,'flat',3),roof('high',2,1,4,2,'flat',5)]);expect(surfaceAreaXY(r.triangles)).toBeCloseTo(32,4);expect(r.triangles.some(t=>t.vertices[0].z===5)).toBe(true)});
 it('builds hip and offset ridge without invalid vertices',()=>{const s={...roof('hip',0,0,10,6,'hip'),ridgeOffset:0.1};const r=solveRectangularRoofSections([s]);expect(r.triangles.length).toBeGreaterThan(2);expect(r.triangles.every(t=>t.vertices.every(p=>Number.isFinite(p.z)))).toBe(true)});
});
