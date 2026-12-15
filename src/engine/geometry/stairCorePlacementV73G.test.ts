import {describe,expect,it} from 'vitest';
import {convexFootprintsOverlapV73G,reviewStairCorePlacementV73G,snapStairCorePointV73G} from './stairCorePlacementV73G';
import type {FloorPlan} from '../../types/architecture';
import type {StairCoreConstructionV73E} from './stairCoreConstructionV73E';

const square=(x:number,y:number,w:number,h:number)=>[
  {x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h},
];
const groundId='ground',upperId='upper';
const plan=():FloorPlan=>({id:'v73g-test',name:'Scratch',units:'meters',activeLevelId:groundId,createdAt:'2026-11-15',updatedAt:'2026-11-15',
  walls:[],openings:[],spaces:[],sceneObjects:[],
  levels:[{id:groundId,name:'Ground',index:0,elevation:0,height:3.5,walls:[],openings:[],sceneObjects:[],spaces:[],staircases:[]},
    {id:upperId,name:'Upper',index:1,elevation:3.5,height:3.5,walls:[],openings:[],sceneObjects:[],spaces:[
      {id:'hall',name:'Hall',kind:'interior',visible:true,boundary:square(-5,-5,10,10),elevation:3.5,
      floor:{materialId:'oak-natural',rotation:0,scale:1}}],staircases:[]}],
} as FloorPlan);
const preview=():StairCoreConstructionV73E=>({version:'V73E',readonly:true,readyToApply:false,
  geometryValid:true,coreId:'test',issues:[],unresolvedGates:[],
  solids:[{id:'tread',connectionId:'link',levelId:groundId,kind:'tread',polygon:square(0,0,1,1),topElevation:1,thickness:0.08,colliderStatus:'preview-only'}],
  cuts:[{id:'ceiling',connectionId:'link',levelId:groundId,surface:'source-ceiling',planeElevation:3.5,
    undersideElevation:3.5,polygons:[],preserveLandingPolygon:null,sourcePrimitiveIds:[],status:'review-required'},
    {id:'slab',connectionId:'link',levelId:upperId,surface:'destination-slab',planeElevation:3.5,
      undersideElevation:3.26,polygons:[],preserveLandingPolygon:square(1,1,1,1),sourcePrimitiveIds:[],status:'review-required'}]});

describe('V73G non-destructive 3D stair placement',()=>{
  it('snaps X/Z and refuses nonfinite edits',()=>{
    expect(snapStairCorePointV73G({x:1.13,y:-.17},.25)).toEqual({x:1.25,y:-.25});
    expect(()=>snapStairCorePointV73G({x:Infinity,y:0},.25)).toThrow();
  });
  it('detects a genuine convex wall/flight overlap, not just an edge contact',()=>{
    expect(convexFootprintsOverlapV73G(square(0,0,1,1),square(.5,.5,1,1))).toBe(true);
    expect(convexFootprintsOverlapV73G(square(0,0,1,1),square(1,0,1,1))).toBe(false);
  });
  it('keeps structural commit locked even with a valid free-space preview',()=>{
    const result=reviewStairCorePlacementV73G(plan(),preview());
    expect(result.geometryAccepted).toBe(true);
    expect(result.structuralCommitAllowed).toBe(false);
    expect(result.checkedConnections).toBe(1);
  });
  it('rejects a real wall footprint intersecting a tread',()=>{
    const p=plan();p.levels![0].walls=[{id:'wall',start:{x:.5,y:-2},end:{x:.5,y:2},thickness:.2,height:3}];
    const result=reviewStairCorePlacementV73G(p,preview());
    expect(result.geometryAccepted).toBe(false);
    expect(result.issues.some(i=>i.code==='STEPS_INTERSECT_EXISTING_WALLS')).toBe(true);
  });
  it('protects the existing working staircase from being overwritten by a proposal',()=>{
    const p=plan();p.levels![0].staircases=[{
      id:'existing',name:'Existing',type:'straight',position:{x:.5,y:.5},rotation:0,
      sourceLevelId:groundId,destinationLevelId:upperId,width:1.1,length:3,
      totalRise:3.5,stepCount:20,landingDepth:1.2,material:'oak',visible:true,
      railingLeft:true,railingRight:true,
    }];
    const result=reviewStairCorePlacementV73G(p,preview());
    expect(result.issues.some(i=>i.code==='CORE_OVERLAPS_EXISTING_STAIRCASE')).toBe(true);
    expect(result.structuralCommitAllowed).toBe(false);
  });
  it('rejects an existing manual opening through the landing',()=>{
    const p=plan();p.levels![1].floorOpenings=[{id:'hole',staircaseId:'manual',sourceLevelId:groundId,destinationLevelId:upperId,
      kind:'stairwell',source:'manual',polygon:square(1.4,1.4,.4,.4),rotation:0,clearance:0,
      bounds:{minX:1.4,maxX:1.8,minZ:1.4,maxZ:1.8}}];
    expect(reviewStairCorePlacementV73G(p,preview()).issues.some(i=>i.code==='ARRIVAL_INTERSECTS_SAVED_VOID')).toBe(true);
  });
  it('treats open-to-above as a solid floor and does not require overhead ceilings',()=>{
    const p=plan();p.levels![1].spaces![0]={...p.levels![1].spaces![0],openToAbove:true};
    expect(reviewStairCorePlacementV73G(p,preview()).geometryAccepted).toBe(true);
  });
});
