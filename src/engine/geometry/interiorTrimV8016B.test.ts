import {describe,it,expect} from 'vitest';
import {interiorTrimRunsV8016B} from './interiorTrimV8016B';
import type {Wall} from '../../types/architecture';
const wall:Wall={id:'w',start:{x:0,y:0},end:{x:10,y:0},thickness:.2,height:3,materialId:'plaster-white'};
const room=(id:string,x:number,y:number,w:number,h:number)=>({id,area:w*h,points:[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]});
describe('V80.16B interior trim',()=>{
 it('excludes exterior side',()=>{expect(interiorTrimRunsV8016B(wall,-1,[room('a',0,0,10,4)],[[0,10]])).toEqual([]);});
 it('retains interior and door gap',()=>{expect(interiorTrimRunsV8016B(wall,1,[room('a',0,0,10,4)],[[0,4],[5,10]])).toEqual([[0,4],[5,10]]);});
 it('clips partially enclosed wall',()=>{expect(interiorTrimRunsV8016B(wall,1,[room('a',2,0,5,4)],[[0,10]])).toEqual([[2,7]]);});
 it('retains both sides of partition',()=>{expect(interiorTrimRunsV8016B(wall,-1,[room('a',0,0,10,4),room('b',0,-4,10,4)],[[0,10]])).toEqual([[0,10]]);});
 it('omits unresolved walls',()=>{expect(interiorTrimRunsV8016B(wall,1,[],[[0,10]])).toEqual([]);});
 it('omits ambiguous overlaps',()=>{expect(interiorTrimRunsV8016B(wall,1,[room('a',0,0,10,4),room('b',0,0,10,4)],[[0,10]])).toEqual([]);});
});
