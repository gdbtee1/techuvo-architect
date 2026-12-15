import {describe,it,expect} from 'vitest';
import {resolveDroneContextV73Q6 as resolve} from './droneLevelVisibilityV73Q6';
const levels=[
 {id:'third',name:'Third Floor',elevation:6.4,height:3.1},
 {id:'ground',name:'Ground Floor',elevation:0,height:3.2},
 {id:'second',name:'Second Floor',elevation:3.2,height:3.2},
];
describe('V73Q6 contextual drone visibility',()=>{
 it('uses actual nearest elevation rather than array ordering',()=>{
  const view=resolve(levels,'second','both')!;
  expect([view.belowId,view.aboveId]).toEqual(['ground','third']);
  expect(view.minY).toBeCloseTo(-.35);
  expect(view.maxY).toBeCloseTo(8.88);
  expect(view.hideSlabLevelId).toBe('second');
  expect(view.hideCeilingLevelId).toBe('ground');
 });
 it('reveals lower level visually but never modifies the plan',()=>{
  const original=JSON.stringify(levels);
  const view=resolve(levels,'third','below')!;
  expect(view.minY).toBeCloseTo(2.85);
  expect(view.maxY).toBeCloseTo(6.75);
  expect(view.hideSlabLevelId).toBe('third');
  expect(JSON.stringify(levels)).toBe(original);
 });
 it('shows actual above level or stays safe when top floor has no neighbor',()=>{
  const above=resolve(levels,'second','above')!;
  expect(above.aboveName).toBe('Third Floor');
  expect(above.hideSlabLevelId).toBeNull();
  const top=resolve(levels,'third','above')!;
  expect(top.aboveId).toBeNull();expect(top.hideSlabLevelId).toBeNull();
 });
 it('all-level view does not clip or peel any geometry',()=>{
  const view=resolve(levels,'ground','all')!;
  expect(view.minY).toBeNull();expect(view.maxY).toBeNull();
  expect(view.hideSlabLevelId).toBeNull();
 });
 it('rejects absent targets and ignores malformed neighboring elevations',()=>{
  expect(resolve(levels,'missing','target')).toBeNull();
  expect(resolve([...levels,{id:'bad',name:'Bad',elevation:NaN}],'second','above')?.aboveId).toBe('third');
 });
 it('ignores levels at indistinguishable elevation',()=>{
  const view=resolve([...levels,{id:'parallel',name:'Parallel',elevation:3.24}], 'second','above');
  expect(view?.aboveId).toBe('third');
 });
});
