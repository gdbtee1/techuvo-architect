import {describe,it,expect} from 'vitest';
import {resolveFloorRegionsV67B as resolve,polygonAreaV67B as area} from './floorRegionsV67B';
import type {ArchitecturalSpace,Point2D} from '../../types/architecture';
const rect=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const room=(id:string,points:Point2D[])=>({id,points,area:area(points)});
const space=(id:string,boundary:Point2D[],kind:ArchitecturalSpace['kind']='interior'):ArchitecturalSpace=>({id,name:id,boundary,kind,visible:true,elevation:0,source:'manual',floor:{materialId:'ceramic-tile',rotation:0,scale:1}});
describe('V80.16B3 room authority',()=>{
 it('shrinks stale floor to edited wall boundary',()=>{const old=space('old',rect(0,0,8,4));const p=rect(0,0,4,4);const r=resolve([room('r',p)],[old],0);expect(r.regions[0].boundary).toEqual(p);expect(r.regions[0].space.floor.materialId).toBe('ceramic-tile');expect(old.boundary).toEqual(rect(0,0,8,4));});
 it('extends uniquely matched floor',()=>{const p=rect(0,0,8,4);expect(resolve([room('r',p)],[space('s',rect(0,0,4,4))],0).regions[0].boundary).toEqual(p);});
 it('follows diagonal wall',()=>{const p=[{x:0,y:0},{x:4,y:0},{x:3,y:4},{x:0,y:4}];expect(resolve([room('r',p)],[space('s',rect(0,0,4,4))],0).regions[0].boundary).toEqual(p);});
 it('reconstructs fully covered split',()=>{const p=rect(0,0,8,4);const r=resolve([room('a',rect(0,0,4,4)),room('b',rect(4,0,4,4))],[space('s',p)],0);expect(r.regions.length).toBe(2);expect(r.issues.length).toBe(0);});
 it('preserves explicitly drawn slab',()=>{const p=rect(0,0,3,3);expect(resolve([room('r',rect(0,0,4,4))],[space('manual-slab-1',p)],0).regions[0].boundary).toEqual(p);});
 it('does not expand across authored patio',()=>{const p=rect(0,0,4,4);expect(resolve([room('r',rect(0,0,8,4))],[space('s',p),space('patio',rect(4,0,4,4),'patio')],0).regions[0].boundary).toEqual(p);});
 it('preserves level elevation',()=>expect(resolve([room('r',rect(0,0,4,4))],[space('s',rect(0,0,8,4))],7.4).regions[0].elevation).toBe(7.4));
});
