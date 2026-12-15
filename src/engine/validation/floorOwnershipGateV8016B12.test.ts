import {describe,it,expect} from 'vitest';
import {auditFloorOwnershipV8016B12 as audit,floorConflictNotWorseV8016B12 as notWorse} from './floorOwnershipGateV8016B12';
import type {FloorRegionV67B} from '../geometry/floorRegionsV67B';
const region=(id:string,x:number,w=4):FloorRegionV67B=>{const boundary=[{x,y:0},{x:x+w,y:0},{x:x+w,y:4},{x,y:4}];return {id,source:'saved',boundary,elevation:0,area:w*4,space:{id,name:id,kind:'interior',visible:true,boundary,elevation:0,floor:{materialId:'oak-natural',rotation:0,scale:1}}};};
describe('floor ownership enforcement',()=>{
 it('allows adjacent owners',()=>expect(audit('L',[region('a',0),region('b',4)])).toEqual([]));
 it('measures competing owners',()=>expect(audit('L',[region('a',0),region('b',2)])[0].overlapM2).toBe(8));
 it('blocks a new conflict',()=>expect(notWorse([],audit('L',[region('a',0),region('b',2)])[0])).toBe(false));
 it('allows an existing conflict to shrink',()=>expect(notWorse(audit('L',[region('a',0),region('b',2)]),audit('L',[region('b',3),region('a',0)])[0])).toBe(true));
 it('rejects a worsening conflict',()=>expect(notWorse(audit('L',[region('a',0),region('b',3)]),audit('L',[region('a',0),region('b',2)])[0])).toBe(false));
 it('isolates level identities',()=>expect(notWorse(audit('L',[region('a',0),region('b',2)]),audit('U',[region('a',0),region('b',2)])[0])).toBe(false));
 it('flags invalid geometry',()=>expect(audit('L',[{...region('a',0),boundary:[{x:0,y:0},{x:1,y:1},{x:0,y:1},{x:1,y:0}]}])[0].code).toBe('FLOOR_OWNERSHIP_UNVERIFIED'));
});
