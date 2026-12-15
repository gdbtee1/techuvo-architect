import { describe, it, expect } from 'vitest';
import {auditFacePairsV72B, type V72Face} from './runtimeMeshOwnershipV72';
const horizontal=(id:string,y=0, reverse=false,xa=0,xb=2):V72Face=>{
  const corners=[{x:xa,y,z:0},{x:xb,y,z:0},{x:xb,y,z:2},{x:xa,y,z:2}];
  return {meshId:id,owner:`test:${id}`,category:'slab',source:'test',
    surfaceRole:'top',materialSide:'front',depthWrite:true,corners:reverse?corners.reverse():corners};
};
describe('V72B grouped precision diagnostics',()=>{
  it('groups same-facing coplanar faces into one potential visible conflict',()=>{
    const found=auditFacePairsV72B([horizontal('a'),horizontal('b')]);
    expect(found.uniqueMeshPairs).toBe(1);
    expect(found.sameFacingPairs).toBe(1);
    expect(found.reportedPairs[0].classification).toBe('same-facing-overlap');
  });
  it('separates opposite-facing touching faces as contact candidates',()=>{
    const found=auditFacePairsV72B([horizontal('top'),horizontal('bottom',0,true)]);
    expect(found.opposedContactPairs).toBe(1);
    expect(found.sameFacingPairs).toBe(0);
  });
  it('excludes separated finished surfaces and shared edges',()=>{
    expect(auditFacePairsV72B([horizontal('a'),horizontal('b',.035)]).uniqueMeshPairs).toBe(0);
    expect(auditFacePairsV72B([horizontal('a'),horizontal('b',0,false,2,4)]).uniqueMeshPairs).toBe(0);
  });
  it('deduplicates multiple coplanar face comparisons for the same mesh pair',()=>{
    const a=horizontal('a'), b=horizontal('b');
    const results=auditFacePairsV72B([a,{...a,corners:a.corners.map(p=>({...p}))},b]);
    expect(results.coplanarFaceHits).toBe(2);
    expect(results.uniqueMeshPairs).toBe(1);
    expect(results.reportedPairs[0].faceHits).toBe(2);
  });
  it('distinguishes mixed face orientations within the same mesh pair',()=>{
    const a=horizontal('a'),b=horizontal('b');
    const mixed=auditFacePairsV72B([a,b,{...b,corners:[...b.corners].reverse()}]);
    expect(mixed.mixedOrientationPairs).toBe(1);
  });
  it('never calls every overlap a distinct defect and obeys caps',()=>{
    const faces=Array.from({length:50},(_,i)=>horizontal(String(i)));
    const found=auditFacePairsV72B(faces,{maxComparisons:12,maxReportedPairs:2});
    expect(found.truncated).toBe(true);
    expect(found.reportedPairs.length).toBeLessThanOrEqual(2);
  });
});
