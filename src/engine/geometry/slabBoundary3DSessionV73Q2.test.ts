import {describe,it,expect} from 'vitest';
import type {FloorPlan} from '../../types/architecture';
import {sameSlabBoundaryV73Q2,snapSlabDragPointV73Q2,
  startSlabDraft3DV73Q2,staleSlabDraft3DV73Q2} from './slabBoundary3DSessionV73Q2';
const points=[{x:0,y:0},{x:5,y:0},{x:5,y:4},{x:0,y:4}];
const plan={id:'plan-a',activeLevelId:'L1',spaces:[{id:'manual-slab-a',name:'Floor A',source:'manual',boundary:points}]} as unknown as FloorPlan;
describe('V73Q2 draft-only 3D slab editing',()=>{
  it('only begins editing authored manual floor polygons',()=>{
    const draft=startSlabDraft3DV73Q2(plan,'manual-slab-a');
    expect(draft?.points).toEqual(points);
    expect(draft?.points).not.toBe(points);
    expect(draft?.points[0]).not.toBe(points[0]);
    expect(startSlabDraft3DV73Q2(plan,'room-a')).toBeNull();
  });
  it('guards both the plan and owning building level',()=>{
    const draft=startSlabDraft3DV73Q2(plan,'manual-slab-a')!;
    expect(staleSlabDraft3DV73Q2(plan,draft.id,draft)).toBeNull();
    expect(staleSlabDraft3DV73Q2({...plan,activeLevelId:'L2'},draft.id,draft)).toMatch(/level/i);
    expect(staleSlabDraft3DV73Q2({...plan,id:'elsewhere'},draft.id,draft)).toMatch(/project/i);
  });
  it('protects against changed selection or concurrent slab edits',()=>{
    const draft=startSlabDraft3DV73Q2(plan,'manual-slab-a')!;
    expect(staleSlabDraft3DV73Q2(plan,null,draft)).toMatch(/select/i);
    const changed={...plan,spaces:[{...plan.spaces![0],boundary:[{x:1,y:1},...points.slice(1)]}]};
    expect(staleSlabDraft3DV73Q2(changed,draft.id,draft)).toMatch(/changed/i);
  });
  it('snaps 3D drag points to centimeter-based grid',()=>{
    expect(snapSlabDragPointV73Q2({x:1.126,y:-0.074})).toEqual({x:1.15,y:-0.05});
    expect(snapSlabDragPointV73Q2({x:-1.126,y:0.074})).toEqual({x:-1.15,y:0.05});
    expect(snapSlabDragPointV73Q2({x:2.74,y:-1.26},0.1)).toEqual({x:2.7,y:-1.3});
    expect(snapSlabDragPointV73Q2({x:1.15,y:-0.05})).toEqual({x:1.15,y:-0.05});
    expect(sameSlabBoundaryV73Q2(points,points.map(p=>({...p})))).toBe(true);
    expect(sameSlabBoundaryV73Q2(points,[...points,{x:0,y:0}])).toBe(false);
  });
});
