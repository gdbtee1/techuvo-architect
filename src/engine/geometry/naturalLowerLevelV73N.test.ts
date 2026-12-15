import {describe,expect,it} from 'vitest';
import {nearestLowerLevelV73N} from './naturalLowerLevelV73N';
const levels=[{id:'L1',elevation:0,index:0,name:'Ground'},
  {id:'L4',elevation:9.5,index:3,name:'Fourth'},
  {id:'L2',elevation:3.1,index:1,name:'Second'},
  {id:'L3',elevation:6.2,index:2,name:'Third'}];
describe('V73N full-color lower-floor inspection',()=>{
  it('selects the closest LOWER level by elevation not array order',()=>{
    expect(nearestLowerLevelV73N(levels,'L4')?.id).toBe('L3');
    expect(nearestLowerLevelV73N(levels,'L3')?.id).toBe('L2');
  });
  it('leaves lowest level and unknown levels untouched',()=>{
    expect(nearestLowerLevelV73N(levels,'L1')).toBeNull();
    expect(nearestLowerLevelV73N(levels,'missing')).toBeNull();
    expect(nearestLowerLevelV73N([],null)).toBeNull();
  });
  it('does not mutate the supplied source array or properties',()=>{
    const before=JSON.stringify(levels);
    nearestLowerLevelV73N(levels,'L4');
    expect(JSON.stringify(levels)).toBe(before);
  });
  it('does not select same-elevation duplicates',()=>{
    expect(nearestLowerLevelV73N([{id:'a',elevation:4},{id:'b',elevation:4}], 'a')).toBeNull();
  });
});
