import {describe,it,expect} from 'vitest';
import {nearestUpperLevelV73O} from './adjacentRealLevelsV73O';
const levels=[{id:'third',elevation:6,index:2},{id:'ground',elevation:0,index:0},{id:'fourth',elevation:9,index:3},{id:'second',elevation:3,index:1}];
describe('V73O real-color upper story selection',()=>{
 it('chooses next upper by elevation even with unsorted templates',()=>{expect(nearestUpperLevelV73O(levels,'ground')?.id).toBe('second');expect(nearestUpperLevelV73O(levels,'second')?.id).toBe('third');});
 it('does not choose level when already highest or absent',()=>{expect(nearestUpperLevelV73O(levels,'fourth')).toBeNull();expect(nearestUpperLevelV73O(levels,'absent')).toBeNull();});
 it('does not choose co-planar or invalid upper heights',()=>{expect(nearestUpperLevelV73O([{id:'a',elevation:0},{id:'b',elevation:0},{id:'c',elevation:NaN}],'a')).toBeNull();});
});
