import {describe,it,expect} from 'vitest';
import {openingWithinWallV71,centeredOpeningOffsetV71} from './openingPlacementV71';
describe('V71 opening offset contract — center in metres along host wall',()=>{
  it('centers a door without moving its wall coordinates',()=>{
    const offset=centeredOpeningOffsetV71(6);
    expect(offset).toBe(3);
    expect(openingWithinWallV71(6,2.8,{offset,width:1.2,height:2.1,sillHeight:0})).toBe(true);
  });
  it('rejects openings whose left or right edge exits the wall',()=>{
    const o={width:1.2,height:2.1,sillHeight:0};
    expect(openingWithinWallV71(6,2.8,{...o,offset:0.4})).toBe(false);
    expect(openingWithinWallV71(6,2.8,{...o,offset:5.6})).toBe(false);
    expect(openingWithinWallV71(6,2.8,{...o,offset:0.6})).toBe(true);
  });
  it('rejects non-finite, oversized and too-high openings',()=>{
    expect(openingWithinWallV71(6,2.8,{offset:3,width:1.2,height:3,sillHeight:0})).toBe(false);
    expect(openingWithinWallV71(6,2.8,{offset:Number.NaN,width:1.2,height:2,sillHeight:0})).toBe(false);
    expect(openingWithinWallV71(6,2.8,{offset:3,width:0,height:2,sillHeight:0})).toBe(false);
  });
});
