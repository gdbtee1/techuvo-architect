import {describe,it,expect} from 'vitest';
import {approximateOverlapAreaV67B as overlap} from './floorRegionsV67B';
const rect=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const l=[{x:0,y:0},{x:4,y:0},{x:4,y:1},{x:1,y:1},{x:1,y:4},{x:0,y:4}];
describe('V80.16B2 polygon intersection',()=>{
 it('concave overlap',()=>expect(overlap(l,rect(0,0,2,2))).toBeCloseTo(3,8));
 it('concave missing corner',()=>expect(overlap(l,rect(2,2,1,1))).toBe(0));
 it('diagonal crossing',()=>expect(overlap([{x:0,y:0},{x:4,y:0},{x:0,y:4}],rect(0,0,2,2))).toBeCloseTo(4,8));
 it('narrow intersection',()=>expect(overlap(rect(0,0,4,4),rect(3.9995,0,1,4))).toBeCloseTo(.002,8));
 it('reversed winding',()=>expect(overlap([...l].reverse(),l)).toBeCloseTo(7,8));
 it('touching edge',()=>expect(overlap(rect(0,0,4,4),rect(4,0,1,4))).toBe(0));
 it('symmetry',()=>expect(overlap(l,rect(.5,.5,3,3))).toBeCloseTo(overlap(rect(.5,.5,3,3),l),8));
});
