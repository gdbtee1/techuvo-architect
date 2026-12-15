import {describe,it,expect} from 'vitest';
import {assessStairCoreCommitGateV73H,type LevelEvidenceV73H} from './stairCoreCommitGateV73H';
import type {StairCoreConstructionV73E} from './stairCoreConstructionV73E';
import type {PlacementResultV73G} from './stairCorePlacementV73G';
const box=(x0:number,y0:number,x1:number,y1:number)=>[
  {x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
const base=():StairCoreConstructionV73E=>({
  version:'V73E',readonly:true,geometryValid:true,readyToApply:false,coreId:'core',solids:[],
  issues:[],unresolvedGates:[],cuts:[
    {id:'c1',connectionId:'link',levelId:'one',surface:'source-ceiling',planeElevation:3.5,
      undersideElevation:3.5,polygons:[box(2,2,3,3)],preserveLandingPolygon:null,sourcePrimitiveIds:[],status:'review-required'},
    {id:'c2',connectionId:'link',levelId:'two',surface:'destination-slab',planeElevation:3.5,
      undersideElevation:3.26,polygons:[box(2,2,3,3)],preserveLandingPolygon:box(0,0,1,1),sourcePrimitiveIds:[],status:'review-required'},
  ]});
const placement:PlacementResultV73G={geometryAccepted:true,structuralCommitAllowed:false,issues:[],checkedConnections:1,checkedStructuralWalls:0};
const evidence=():LevelEvidenceV73H[]=>[{levelId:'two',floorRegions:[{id:'floor',polygon:box(-2,-2,8,8)}],linkedCuts:[],legacyCuts:[],floorResolutionIssues:[],ignoredCuts:[]}];
describe('V73H construction readiness gate',()=>{
  it('checks accepted regions but never authorizes structural commit',()=>{
    const report=assessStairCoreCommitGateV73H(base(),placement,evidence());
    expect(report.landings[0].coverageStatus).toBe('supported-in-model');
    expect(report.structuralCommitAllowed).toBe(false);
    expect(report.issues.some(i=>i.code==='BOOLEAN_CUT_PARITY_NOT_IMPLEMENTED')).toBe(true);
  });
  it('rejects a landing that extends beyond the actual accepted floor',()=>{
    const E=evidence();E[0].floorRegions=[{id:'small',polygon:box(0,0,.45,.45)}];
    expect(assessStairCoreCommitGateV73H(base(),placement,E).issues.some(i=>i.code==='ARRIVAL_FLOOR_COVERAGE_GAP')).toBe(true);
  });
  it('rejects saved holes that remove the landing',()=>{
    const E=evidence();E[0].linkedCuts=[{id:'opening',polygon:box(.2,.2,.8,.8)}];
    expect(assessStairCoreCommitGateV73H(base(),placement,E).issues.some(i=>i.code==='ARRIVAL_INTERSECTS_EXISTING_OPENING')).toBe(true);
  });
  it('rejects missing level evidence and missing valid landing',()=>{
    const preview=base();preview.cuts[1].preserveLandingPolygon=null;
    const result=assessStairCoreCommitGateV73H(preview,placement,[]);
    expect(result.issues.some(i=>i.code==='LEVEL_EVIDENCE_MISSING')).toBe(true);
    expect(result.issues.some(i=>i.code==='INVALID_LANDING_POLYGON')).toBe(true);
  });
  it('surfaces ignored cutout diagnostics rather than claiming parity',()=>{
    const E=evidence();E[0].ignoredCuts=['orphan:INVALID_OPENING'];
    const report=assessStairCoreCommitGateV73H(base(),placement,E);
    expect(report.issues.some(i=>i.code==='SHARED_CUT_REJECTED')).toBe(true);
  });
  it('rejects invalid candidate geometry and incomplete paired cuts',()=>{
    const P=base();P.cuts=P.cuts.filter(c=>c.surface==='destination-slab');P.cuts[0].polygons=[[{x:0,y:0}]];
    const report=assessStairCoreCommitGateV73H(P,placement,evidence());
    expect(report.issues.some(i=>i.code==='INCOMPLETE_CORE_CONNECTIONS')).toBe(true);
    expect(report.issues.some(i=>i.code==='INVALID_CUT_POLYGON')).toBe(true);
  });
});
