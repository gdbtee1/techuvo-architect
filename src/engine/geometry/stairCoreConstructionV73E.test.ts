import {describe,it,expect} from 'vitest';
import type {FloorPlan} from '../../types/architecture';
import type {CoreSpecV73D} from './stairCorePlannerV73D';
import {compileStairCoreConstructionV73E} from './stairCoreConstructionV73E';

const rect=(xmin:number,ymin:number,xmax:number,ymax:number)=>[
  {x:xmin,y:ymin},{x:xmax,y:ymin},{x:xmax,y:ymax},{x:xmin,y:ymax},
];
const basePlan=():FloorPlan=>({
  id:'core-fixture',name:'Universal multistory fixture',units:'meters',createdAt:'2026-01-01',updatedAt:'2026-01-01',
  walls:[],openings:[],sceneObjects:[],spaces:[],
  levels:[0,3.5,7,10.5].map((e,i)=>({
    id:`level-${i}`,index:i,name:`Level ${i}`,elevation:e,height:3.1,
    walls:[],openings:[],sceneObjects:[],staircases:[],floorOpenings:[],
    spaces:[{id:`space-${i}`,name:`Level ${i} Hall`,kind:'interior' as const,
      boundary:rect(-20,-20,20,20),elevation:e,visible:true,
      floor:{materialId:'oak-natural' as const,rotation:0,scale:1}}],
  })),
}) as FloorPlan;
const coreSpec=():CoreSpecV73D=>({id:'core',levelIds:['level-0','level-1','level-2','level-3'],
  origin:{x:3,y:5},rotationDegrees:0,
  flightWidth:1.1,flightGap:0.25,runLength:5.5,
  turnLandingDepth:1.15,frontLandingDepth:1.4,
});

describe('V73E staircase geometry contract',()=>{
  it('compiles each riser to independent world-space tread, and intermediate landing',()=>{
    const p=basePlan(),result=compileStairCoreConstructionV73E(p,coreSpec());
    expect(result.geometryValid).toBe(true);
    expect(result.readyToApply).toBe(false);
    expect(result.solids.filter(s=>s.kind==='turn-landing')).toHaveLength(3);
    expect(result.solids.filter(s=>s.kind==='tread').length).toBeGreaterThan(50);
    for(const step of result.solids){
      expect(step.polygon).toHaveLength(4);
      expect(step.polygon.flatMap(v=>[v.x,v.y]).every(Number.isFinite)).toBe(true);
      expect(step.colliderStatus).toBe('preview-only');
    }
  });
  it('keeps source ceiling and destination slab separate, and the destination landing protected',()=>{
    const out=compileStairCoreConstructionV73E(basePlan(),coreSpec());
    expect(out.cuts).toHaveLength(6);
    for(const cut of out.cuts){
      expect(cut.status).toBe('review-required');
      expect(cut.polygons.length).toBeGreaterThan(0);
      if(cut.surface==='destination-slab'){
        expect(cut.preserveLandingPolygon).toHaveLength(4);
        expect(out.issues.some(i=>i.code==='CUT_INTRUDES_ARRIVAL_LANDING')).toBe(false);
      } else expect(cut.preserveLandingPolygon).toBeNull();
    }
    const first=out.cuts.slice(0,2);
    expect(first[0].planeElevation).not.toBe(first[1].planeElevation);
  });
  it('alternates departure bays and keeps next link touching previous arrival',()=>{
    const out=compileStairCoreConstructionV73E(basePlan(),coreSpec());
    expect(out.geometryValid).toBe(true);
    const first=out.solids.filter(s=>s.id.includes('level-0:level-1:flight:0:tread:0'))[0];
    const next=out.solids.filter(s=>s.id.includes('level-1:level-2:flight:0:tread:0'))[0];
    expect(first).toBeTruthy();expect(next).toBeTruthy();
    const x1=first.polygon.reduce((s,p)=>s+p.x,0)/4;
    const x2=next.polygon.reduce((s,p)=>s+p.x,0)/4;
    expect(Math.abs(x1-x2)).toBeGreaterThan(1);
  });
  it('transforms geometry when the entire stair core is rotated',()=>{
    const a=compileStairCoreConstructionV73E(basePlan(),coreSpec());
    const spec=coreSpec();spec.rotationDegrees=57;
    const b=compileStairCoreConstructionV73E(basePlan(),spec);
    expect(a.geometryValid&&b.geometryValid).toBe(true);
    expect(a.solids[0].polygon).not.toEqual(b.solids[0].polygon);
    expect(a.solids[0].topElevation).toEqual(b.solids[0].topElevation);
  });
  it('does not write to saved plans, stairs or levels',()=>{
    const plan=basePlan(),spec=coreSpec();
    const before=JSON.stringify({plan,spec});
    compileStairCoreConstructionV73E(plan,spec);
    expect(JSON.stringify({plan,spec})).toBe(before);
  });
  it('reports conflicting saved openings for polygon union review',()=>{
    const p=basePlan();
    p.levels![1].floorOpenings=[{
      id:'manual',staircaseId:'',kind:'stairwell',source:'manual',sourceLevelId:'level-0',destinationLevelId:'level-1',rotation:0,clearance:0,
      polygon:rect(2,7,4,9),bounds:{minX:2,minZ:7,maxX:4,maxZ:9},
    }];
    const out=compileStairCoreConstructionV73E(p,coreSpec());
    expect(out.issues.some(i=>i.code==='OPENING_UNION_REVIEW_REQUIRED')).toBe(true);
    expect(out.readyToApply).toBe(false);
  });
  it('warns without manufacturing a floating landing when saved floor polygons are absent',()=>{
    const p=basePlan();p.levels![1].spaces=[];
    const out=compileStairCoreConstructionV73E(p,coreSpec());
    expect(out.issues.some(i=>i.code==='DESTINATION_FLOOR_COVERAGE_UNVERIFIED'&&i.levelId==='level-1')).toBe(true);
    expect(out.readyToApply).toBe(false);
  });
  it('fails closed for illegal construction profiles and invalid core geometry',()=>{
    const p=basePlan();
    const malformed=compileStairCoreConstructionV73E(p,coreSpec(),{structuralSlabDepth:-0.2});
    expect(malformed.geometryValid).toBe(false);
    expect(malformed.solids).toHaveLength(0);
    const bad=coreSpec();bad.runLength=0.3;
    const invalid=compileStairCoreConstructionV73E(p,bad);
    expect(invalid.geometryValid).toBe(false);
    expect(invalid.cuts).toHaveLength(0);
  });
  it('compiles a non-ground-starting core without creating stairs below its source level',()=>{
    const p=basePlan(),spec=coreSpec();spec.levelIds=['level-1','level-2','level-3'];
    const out=compileStairCoreConstructionV73E(p,spec);
    expect(out.geometryValid).toBe(true);
    expect(out.cuts).toHaveLength(4);
    expect(out.cuts.some(c=>c.levelId==='level-0')).toBe(false);
  });
});
