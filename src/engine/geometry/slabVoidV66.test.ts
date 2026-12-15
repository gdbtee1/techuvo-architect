import { describe, expect, it } from "vitest";
import type { FloorPlan } from "../../types/architecture";
import { compileBimSlabVoidsV66, validateSlabVoidPolygonV66 } from "./slabVoidV66";
import { compileLevelCutoutsV53 } from "./levelCutoutParityV53";
import { reconcileSlabCutoutsV25, createLinkedStairSlabV25 } from "./stairSlabParityV25";
import { createStairFloorFinishV26 } from "./stairFloorFinishV26";
import { slabColliderData } from "./architecturalSlabSolid";

const rect=(x0:number,y0:number,x1:number,y1:number)=>[
  {x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}
];
const makePlan=():FloorPlan=>({
  id:'test',name:'Test',units:'meters',createdAt:'2026-11-14',updatedAt:'2026-11-14',
  walls:[],openings:[],sceneObjects:[],spaces:[],activeLevelId:'ground',
  levels:[
    {id:'ground',name:'Ground',index:0,elevation:0,height:3,walls:[],openings:[],sceneObjects:[],spaces:[]},
    {id:'two',name:'Two',index:1,elevation:3,height:3,walls:[],openings:[],sceneObjects:[],spaces:[]},
    {id:'three',name:'Three',index:2,elevation:6,height:3,walls:[],openings:[],sceneObjects:[],spaces:[]},
  ],
  bimV65:{schemaVersion:1,
    shafts:[{id:'rise',fromLevelId:'ground',toLevelId:'three',purpose:'mep',mepChase:true,
      requestedSlabVoid:true,footprint:rect(4,4,5,5)},
      {id:'reserved',fromLevelId:'ground',toLevelId:'three',purpose:'mep',mepChase:true,
        requestedSlabVoid:false,footprint:rect(6,6,7,7)}],
    manualSlabVoidsV66:[{id:'atrium',targetLevelId:'two',purpose:'atrium',footprint:rect(1,1,2,2)}],
  }
});
describe('V66 canonical slab and void kernel',()=>{
  it('cuts only floors above shaft start and through shaft destination',()=>{
    const plan=makePlan();
    expect(compileBimSlabVoidsV66(plan,'ground').cuts).toHaveLength(0);
    expect(compileBimSlabVoidsV66(plan,'two').cuts).toHaveLength(2);
    expect(compileBimSlabVoidsV66(plan,'three').cuts).toHaveLength(1);
  });
  it('does not cut an unrequested MEP chase',()=>{
    const plan=makePlan();
    expect(compileBimSlabVoidsV66(plan,'three').cuts.map(h=>h.id).join(' ')).not.toContain('reserved');
  });
  it('rejects concavity, duplicate edges, and invalid level spans',()=>{
    expect(validateSlabVoidPolygonV66([{x:0,y:0},{x:3,y:0},{x:1,y:1},{x:3,y:3},{x:0,y:3}])).toBe('NONCONVEX_POLYGON');
    expect(validateSlabVoidPolygonV66([{x:0,y:0},{x:0,y:0},{x:1,y:1}])).toBe('SHORT_OR_DUPLICATE_EDGE');
    const plan=makePlan(); plan.bimV65!.shafts![0].toLevelId='nonexistent';
    expect(compileBimSlabVoidsV66(plan,'two').issues).toContain('shaft:rise:INVALID_LEVEL_RANGE');
  });
  it('reflects manual changes without persisted duplicate holes',()=>{
    const plan=makePlan();
    const a=compileLevelCutoutsV53(plan,'two');
    expect(a.linked).toHaveLength(2);
    plan.bimV65!.manualSlabVoidsV66![0].footprint=rect(2,2,3,3);
    const b=compileLevelCutoutsV53(plan,'two');
    expect(b.linked).toHaveLength(2);
    expect(b.linked.find(x=>x.id==='manual-v66:atrium')?.bounds.minX).toBe(2);
    plan.bimV65!.manualSlabVoidsV66=[];
    expect(compileLevelCutoutsV53(plan,'two').linked).toHaveLength(1);
  });
  it('produces one matching opening in slab, finish and collider',()=>{
    const plan=makePlan();
    const c=compileLevelCutoutsV53(plan,'two');
    const decision=reconcileSlabCutoutsV25(c.legacy,c.linked);
    expect(decision.blocked).toHaveLength(0);
    expect(decision.linked).toHaveLength(2);
    const slab=createLinkedStairSlabV25(rect(0,0,10,10),c.legacy,c.linked);
    const finish=createStairFloorFinishV26(rect(0,0,10,10),c.legacy,c.linked);
    const [verts,inds]=slabColliderData(slab);
    expect(verts.length).toBeGreaterThan(0);expect(inds.length).toBeGreaterThan(0);
    const attr=finish.getAttribute('position');
    let area=0;
    for(let i=0;i+2<attr.count;i+=3){
      const ax=attr.getX(i),az=attr.getZ(i),bx=attr.getX(i+1),bz=attr.getZ(i+1),cx=attr.getX(i+2),cz=attr.getZ(i+2);
      area+=Math.abs((bx-ax)*(cz-az)-(bz-az)*(cx-ax))/2;
    }
    expect(area).toBeCloseTo(98,3);
    finish.dispose();slab.dispose();
  });
  it('ignores BIM extension when absent and preserves legacy plan',()=>{
    const plan=makePlan();delete plan.bimV65;
    expect(compileBimSlabVoidsV66(plan,'two').cuts).toHaveLength(0);
    expect(compileLevelCutoutsV53(plan,'two').linked).toHaveLength(0);
  });
});
