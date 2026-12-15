import {describe,it,expect} from 'vitest';
import {resolveFloorRegionsV67B as resolve,polygonAreaV67B as area} from './floorRegionsV67B';
import type {ArchitecturalSpace,Point2D} from '../../types/architecture';
const rect=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const room=(points:Point2D[])=>({id:'r',points,area:area(points)});
const saved=(boundary:Point2D[],kind:ArchitecturalSpace['kind']='interior',visible=true):ArchitecturalSpace=>({id:'s',name:'s',kind,visible,boundary,elevation:0,floor:{materialId:'oak-natural',rotation:0,scale:1},floorOwnershipV8016B7:'open-platform'});
describe('floor fallback integrity',()=>{
 it('repairs an exact dangling backtracking edge',()=>{const p=[{x:0,y:0},{x:2,y:0},{x:2,y:2},{x:2,y:0},{x:4,y:0},{x:4,y:4},{x:0,y:4}];const r=resolve([room(p)],[],0);expect(r.regions.length).toBe(1);expect(r.regions[0].area).toBe(16);});
 it('does not refill a hidden authored void',()=>{expect(resolve([room(rect(0,0,4,4))],[saved(rect(1,1,2,2),'void',false)],0).regions.length).toBe(0);});
 it('clips a small overlap with an authored platform',()=>{expect(resolve([room(rect(0,0,4,4))],[saved(rect(3.99,0,2,4))],0).regions.length).toBe(2);});
 it('still creates an independent floor',()=>{expect(resolve([room(rect(0,0,4,4))],[saved(rect(4,0,2,4))],0).regions.length).toBe(2);});
});
