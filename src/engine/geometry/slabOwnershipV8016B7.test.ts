import {describe,it,expect} from 'vitest';
import {slabOwnershipV8016B7 as ownership} from './slabOwnershipV8016B7';
import {resolveFloorRegionsV67B as resolve} from './floorRegionsV67B';
import type {ArchitecturalSpace} from '../../types/architecture';
const rect=(x:number,w:number)=>[{x,y:0},{x:x+w,y:0},{x:x+w,y:4},{x,y:4}];
const space=(id:string,intent?:ArchitecturalSpace['floorOwnershipV8016B7']):ArchitecturalSpace=>({id,name:'Gallery',kind:'interior',boundary:rect(0,4),source:'manual',visible:true,elevation:3.9,floor:{materialId:'oak-natural',rotation:0,scale:1},floorOwnershipV8016B7:intent});
const room={id:'room',points:rect(0,3),area:12};
describe('B7 slab ownership',()=>{
 it('does not infer ownership from gallery name',()=>expect(ownership(space('a'))).toBe('unclassified'));
 it('preserves explicit open platform against nearby walls',()=>{const a=space('a','open-platform');const r=resolve([room],[a],3.9);expect(r.regions[0].boundary).toEqual(a.boundary);expect(r.issues.some(i=>i.includes('OPEN_PLATFORM_SUPPORT_UNVERIFIED'))).toBe(true);});
 it('preserves explicit manual slab',()=>{const a=space('a','manual-slab');expect(resolve([room],[a],3.9).regions[0].boundary).toEqual(a.boundary);});
 it('allows wall-derived reconstruction',()=>expect(resolve([room],[space('a','wall-room')],3.9).regions[0].boundary).toEqual(room.points));
 it('preserves legacy manual slab convention',()=>expect(ownership(space('manual-slab-a'))).toBe('manual-slab'));
 it('recognizes exterior platform kind',()=>expect(ownership({...space('a'),kind:'balcony'})).toBe('exterior-platform'));
 it('flags overlap between distinct authored owners',()=>{const a=space('a','open-platform'),b={...space('b','manual-slab'),boundary:rect(2,4)};const r=resolve([],[a,b],3.9);expect(r.regions.length).toBe(2);expect(r.issues.some(i=>i.includes('SLAB_OWNER_OVERLAP:b:M2=8.000000'))).toBe(true);});
});
