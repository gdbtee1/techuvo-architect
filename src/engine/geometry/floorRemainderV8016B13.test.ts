import {describe,it,expect} from 'vitest';
import {floorRemainderV8016B13 as subtract} from './floorRemainderV8016B13';
import {resolveFloorRegionsV67B as resolve,polygonAreaV67B as area,approximateOverlapAreaV67B as overlap} from './floorRegionsV67B';
import type {ArchitecturalSpace,Point2D} from '../../types/architecture';
const rect=(x:number,y:number,w:number,h:number):Point2D[]=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const room=rect(0,0,4,4);
const check=(m:Point2D[][],expected:number)=>{const r=subtract(room,m);if(r.kind!=='polygon')throw Error(r.kind);expect(Math.abs(area(r.boundary)-expected)<1e-7).toBe(true);for(const p of m)expect(overlap(p,r.boundary)<1e-7).toBe(true);};
describe('guarded floor difference',()=>{
 it('retains edge residual',()=>check([rect(0,0,1,4)],12));
 it('handles overlapping masks',()=>check([rect(0,0,1,4),rect(.5,0,1,4)],10));
 it('rejects a hole in single-loop schema',()=>expect(subtract(room,[rect(1,1,2,2)]).kind).toBe('unverified'));
 it('rejects disconnected residual',()=>expect(subtract(room,[rect(1,0,2,4)]).kind).toBe('unverified'));
 it('recognizes complete coverage',()=>expect(subtract(room,[room]).kind).toBe('empty'));
 it('handles reversed mask winding',()=>check([rect(0,0,1,4).reverse()],12));
 it('retains authored owner and generates only residual',()=>{const boundary=rect(0,0,1,4);const s:ArchitecturalSpace={id:'platform',name:'platform',kind:'interior',visible:true,boundary,elevation:0,floor:{materialId:'oak-natural',rotation:0,scale:1},floorOwnershipV8016B7:'open-platform'};const r=resolve([{id:'r',points:room,area:16}],[s],0);expect(r.regions.length).toBe(2);expect(r.regions[0].area).toBe(4);expect(Math.abs(r.regions[1].area-12)<1e-7).toBe(true);});
 it('preserves hidden edge void',()=>{const boundary=rect(0,0,1,4);const s:ArchitecturalSpace={id:'void',name:'void',kind:'void',visible:false,boundary,elevation:0,floor:{materialId:'oak-natural',rotation:0,scale:1}};const r=resolve([{id:'r',points:room,area:16}],[s],0);expect(r.regions.length).toBe(1);expect(Math.abs(r.regions[0].area-12)<1e-7).toBe(true);});
});
