import {describe,expect,it} from 'vitest';
import {solveRectangularRoofSections, type Section} from './roofSectionSolver';
const section=(id:string,kind:Section['kind'],axis:'x'|'y',eave=3):Section=>({id,levelId:'first',rect:{x:0,y:0,width:10,depth:10},kind,eave,pitchDeg:30,materialId:'tile',ridgeAxis:axis});
describe('roof junction topology',()=>{
 it('finds a real 3D valley where two orthogonal shed planes intersect',()=>{
  const result=solveRectangularRoofSections([section('a','shed','x'),section('b','shed','y')]);
  const junctions=result.junctionSegments??[];
  expect(junctions).toHaveLength(1);
  expect(junctions[0].kind).toBe('valley');
  expect(junctions[0].sectionIds).toEqual(['a','b']);
  expect(junctions[0].start.x).toBeCloseTo(junctions[0].start.y,5);
  expect(junctions[0].end.x).toBeCloseTo(junctions[0].end.y,5);
  expect(junctions[0].start.z).toBeGreaterThan(junctions[0].end.z);
 });
 it('does not invent junctions for one roof or differently elevated flat roofs',()=>{
  expect(solveRectangularRoofSections([section('single','gable','x')]).junctionSegments).toEqual([]);
  expect(solveRectangularRoofSections([section('low','flat','x',3),section('high','flat','y',5)]).junctionSegments).toEqual([]);
 });
 it('keeps all computed junction endpoints finite',()=>{
  const result=solveRectangularRoofSections([section('x','shed','x'),section('y','shed','y')]);
  expect((result.junctionSegments??[]).every(j=>[...Object.values(j.start),...Object.values(j.end)].every(Number.isFinite))).toBe(true);
 });
});
