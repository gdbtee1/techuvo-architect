import {describe,it,expect} from 'vitest';
import {buildRoofSurfaceShell} from './roofSurfaceShell';
import {solveRectangularRoofSections, type Section, type Triangle} from './roofSectionSolver';
const main:Section={id:'main',levelId:'upper',rect:{x:0,y:0,width:10,depth:8},eave:6,pitchDeg:30,kind:'gable',materialId:'tile'};
describe('roof surface shell',()=>{
 it('creates a top, underside and exposed edge walls',()=>{
  const top=solveRectangularRoofSections([main]).triangles;
  const solid=buildRoofSurfaceShell(top,0.2);
  expect(solid.issues).toEqual([]);
  expect(solid.perimeterSegments).toBe(6);
  expect(solid.triangles.filter(t=>t.kind==='top')).toHaveLength(top.length);
  expect(solid.triangles.filter(t=>t.kind==='underside')).toHaveLength(top.length);
  expect(solid.triangles.filter(t=>t.kind==='edge')).toHaveLength(12);
  expect(solid.volumeEstimate).toBeCloseTo(16,5);
 });
 it('supports flat roofs and different eave elevations',()=>{
  for(const kind of ['flat','shed','hip'] as const){
   const top=solveRectangularRoofSections([{...main,kind}]).triangles;
   const solid=buildRoofSurfaceShell(top,0.12);
   expect(solid.issues).toEqual([]);
   expect(solid.triangles.length).toBeGreaterThan(top.length*2);
  }
 });
 it('does not produce geometry when thickness is invalid',()=>{
  expect(buildRoofSurfaceShell([],Number.NaN).issues[0].code).toBe('invalid-thickness');
  expect(buildRoofSurfaceShell([],0).triangles).toHaveLength(0);
 });
 it('detects non-manifold edges and T junctions without disguising them',()=>{
  const vertex=(x:number,y:number,z=1)=>({x,y,z});
  const mk=(p:[ReturnType<typeof vertex>,ReturnType<typeof vertex>,ReturnType<typeof vertex>]):Triangle=>({sectionId:'test',materialId:'roof',vertices:p});
  const t=[mk([vertex(0,0),vertex(4,0),vertex(0,3)]),mk([vertex(2,0),vertex(4,-2),vertex(0,-2)])];
  const r=buildRoofSurfaceShell(t);
  expect(r.issues.some(i=>i.code==='t-junction')).toBe(true);
  expect(r.triangles).toHaveLength(0);
 });
});
