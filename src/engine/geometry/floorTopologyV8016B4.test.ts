import {describe,it,expect} from 'vitest';
import {resolveFloorRegionsV67B as resolve,polygonAreaV67B as area,approximateOverlapAreaV67B as overlap} from './floorRegionsV67B';
import type {ArchitecturalSpace,Point2D} from '../../types/architecture';
const rect=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const room=(id:string,points:Point2D[])=>({id,points,area:area(points)});
const space=(id:string,boundary:Point2D[],materialId:ArchitecturalSpace['floor']['materialId']='oak-natural',kind:ArchitecturalSpace['kind']='interior'):ArchitecturalSpace=>({id,name:id,boundary,kind,visible:true,elevation:0,source:'manual',floor:{materialId,rotation:0,scale:1}});
const a=rect(0,0,4,4),b=rect(4,0,4,4),whole=rect(0,0,8,4);
describe('V80.16B4 floor topology',()=>{
 it('splits a fully covered room without overlap or metadata mutation',()=>{const old=space('old',whole);const r=resolve([room('a',a),room('b',b)],[old],3.6);expect(r.regions.length).toBe(2);expect(r.regions.reduce((s,x)=>s+x.area,0)).toBe(32);expect(overlap(r.regions[0].boundary,r.regions[1].boundary)).toBe(0);expect(r.regions.every(x=>x.elevation===3.6&&x.space.floor.materialId==='oak-natural')).toBe(true);expect(old.boundary).toEqual(whole);});
 it('merges two same-finish rooms',()=>{const r=resolve([room('m',whole)],[space('a',a),space('b',b)],0);expect(r.regions.length).toBe(1);expect(r.regions[0].boundary).toEqual(whole);expect(r.issues.length).toBe(0);});
 it('preserves different finishes and reports ambiguity',()=>{const r=resolve([room('m',whole)],[space('a',a),space('b',b,'ceramic-tile')],0);expect(r.regions.length).toBe(2);expect(r.issues.length>0).toBe(true);});
 it('does not infer a split from incomplete coverage',()=>{const r=resolve([room('a',rect(0,0,3,4)),room('b',b)],[space('s',whole)],0);expect(r.regions[0].boundary).toEqual(whole);expect(r.issues.length>0).toBe(true);});
 it('preserves an intentional void and blocks automatic split',()=>{const r=resolve([room('a',a),room('b',b)],[space('s',whole),space('void',rect(1,1,2,2),'oak-natural','void')],0);expect(r.regions[0].boundary).toEqual(whole);expect(r.issues.length>0).toBe(true);});
 it('blocks merge across a manual slab',()=>{const r=resolve([room('m',whole)],[space('a',a),space('b',b),space('manual-slab-x',rect(1,1,2,2))],0);expect(r.regions.some(x=>x.id==='manual-slab-x')).toBe(true);expect(r.issues.length>0).toBe(true);});
 it('is deterministic when detected room order changes',()=>{const s=[space('s',whole)];expect(resolve([room('a',a),room('b',b)],s,0)).toEqual(resolve([room('b',b),room('a',a)],s,0));});
 it('supports a diagonal partition',()=>{const p=[{x:0,y:0},{x:8,y:0},{x:0,y:4}],q=[{x:8,y:0},{x:8,y:4},{x:0,y:4}];const r=resolve([room('a',p),room('b',q)],[space('s',whole)],0);expect(r.regions.length).toBe(2);expect(r.issues.length).toBe(0);});
});
