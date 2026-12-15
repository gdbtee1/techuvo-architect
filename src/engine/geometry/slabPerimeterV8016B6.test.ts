import {describe,it,expect} from 'vitest';
import {singleEdgeRetreatV8016B6 as retreat,outsideRoomUnionV8016B6 as outside} from './slabPerimeterV8016B6';
import {resolveFloorRegionsV67B as resolve,polygonAreaV67B as area} from './floorRegionsV67B';
import type {ArchitecturalSpace,Point2D} from '../../types/architecture';
const rect=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const room=(id:string,points:Point2D[])=>({id,points,area:area(points)});
const old=rect(0,0,8,4),a=rect(0,0,4,3.8),b=rect(4,0,4,3.8);
const space=(id:string,boundary:Point2D[],kind:ArchitecturalSpace['kind']='interior'):ArchitecturalSpace=>({id,name:id,boundary,kind,source:'manual',visible:true,elevation:0,floor:{materialId:'oak-natural',rotation:0,scale:1}});
describe('V80.16B6 guarded slab perimeter',()=>{
 it('recognizes a narrow single-edge retreat',()=>expect(retreat(old,[a,b])).toBe(true));
 it('rejects an internal missing strip',()=>expect(retreat(old,[rect(0,0,3.9,4),rect(4.1,0,3.9,4)])).toBe(false));
 it('rejects a broad missing room',()=>expect(retreat(old,[rect(0,0,4,3),rect(4,0,4,3)])).toBe(false));
 it('reconstructs the shared resolver boundary',()=>{const r=resolve([room('a',a),room('b',b)],[space('old',old)],3.9);expect(r.regions.length).toBe(2);expect(r.regions.reduce((s,v)=>s+v.area,0)).toBeCloseTo(30.4,6);expect(r.regions.every(v=>v.elevation===3.9)).toBe(true);expect(r.issues.some(i=>i.includes('SLAB_EDGE_RETREAT_RECONSTRUCTED'))).toBe(true);});
 it('preserves manually drawn slab intent',()=>{const r=resolve([room('a',a),room('b',b)],[space('manual-slab-a',old)],0);expect(r.regions[0].boundary).toEqual(old);});
 it('blocks repair over an authored void',()=>{const r=resolve([room('a',a),room('b',b)],[space('old',old),space('hole',rect(1,1,1,1),'void')],0);expect(r.regions[0].boundary).toEqual(old);});
 it('measures uncovered area without counting overlapping rooms twice',()=>expect(outside(old,[a,b,a])).toBeCloseTo(1.6,6));
 it('measures an intentionally unenclosed gallery without deleting it',()=>{const gallery=space('gallery',rect(0,0,2,4));const r=resolve([room('far',rect(4,0,4,4))],[gallery],3.9);expect(r.regions.find(v=>v.id==='gallery')?.boundary).toEqual(gallery.boundary);expect(r.issues.some(i=>i.includes('SLAB_OUTSIDE_DETECTED_ROOMS_M2=8.000000'))).toBe(true);});
});
