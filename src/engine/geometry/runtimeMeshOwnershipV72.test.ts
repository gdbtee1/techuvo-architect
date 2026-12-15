import {describe,it,expect} from 'vitest';
import {auditCoplanarFacesV72,type V72Face} from './runtimeMeshOwnershipV72';
const rect=(meshId:string,x0:number,y:number,z0:number,x1:number,z1:number):V72Face=>({
 meshId,owner:meshId,category:'floor',source:'test',corners:[{x:x0,y,z:z0},{x:x1,y,z:z0},{x:x1,y,z:z1},{x:x0,y,z:z1}]});
describe('V72 runtime face diagnostic (read-only)',()=>{
 it('detects true coplanar overlapping faces',()=>{
  const r=auditCoplanarFacesV72([rect('a',0,0,0,2,2),rect('b',1,0,1,3,3)]);
  expect(r.overlapCount).toBe(1);expect(r.reportedConflicts[0].overlapSqMeters).toBeCloseTo(1,4);
 });
 it('does not confuse finished-floor gap with z-fighting',()=>{
  expect(auditCoplanarFacesV72([rect('finish',0,.035,0,2,2),rect('slab',0,0,0,2,2)]).overlapCount).toBe(0);
 });
 it('does not flag merely adjacent rooms',()=>{
  expect(auditCoplanarFacesV72([rect('a',0,0,0,2,2),rect('b',2,0,0,4,2)]).overlapCount).toBe(0);
 });
 it('recognizes reverse vertex ordering',()=>{
  const first=rect('a',0,0,0,2,2),second=rect('b',1,0,1,3,3);second.corners.reverse();
  expect(auditCoplanarFacesV72([first,second]).overlapCount).toBe(1);
 });
 it('does not consider wall/floor intersection as coplanar',()=>{
  const floor=rect('floor',0,0,0,2,2),wall:V72Face={meshId:'wall',owner:'wall',source:'test',category:'wall',
    corners:[{x:0,y:0,z:1},{x:2,y:0,z:1},{x:2,y:2,z:1},{x:0,y:2,z:1}]};
  expect(auditCoplanarFacesV72([floor,wall]).overlapCount).toBe(0);
 });
 it('detects overlapping rotated wall planes',()=>{
  const wall=(meshId:string,start:number,end:number):V72Face=>({
    meshId,owner:meshId,source:'test',category:'wall',corners:[
      {x:start,y:0,z:start},{x:end,y:0,z:end},{x:end,y:2,z:end},{x:start,y:2,z:start}
    ]});
  const r=auditCoplanarFacesV72([wall('a',0,2),wall('b',1,3)]);
  expect(r.overlapCount).toBe(1);
  expect(r.reportedConflicts[0].overlapSqMeters).toBeCloseTo(2*Math.SQRT2,4);
 });
 it('limits pair work on very large scenes',()=>{
  const faces=Array.from({length:150},(_,i)=>rect(String(i),0,0,0,1,1));
  const r=auditCoplanarFacesV72(faces,{maxPairs:10,maxResults:2});expect(r.truncated).toBe(true);
  expect(r.reportedConflicts.length).toBeLessThanOrEqual(2);
 });
});
