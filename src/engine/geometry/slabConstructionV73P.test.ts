import {describe,it,expect} from 'vitest';
import type {FloorPlan,ArchitecturalSpace,BuildingLevel,ArchitecturalStaircase} from '../../types/architecture';
import {compileLevelSlabAssemblyV73P} from './slabConstructionV73P';
const rect=(x:number,y:number,w:number,h:number)=>[
  {x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h},
];
const room=(id:string,x:number,w=4):ArchitecturalSpace=>({
  id,name:id,kind:'interior',visible:true,elevation:0,
  boundary:rect(x,0,w,4),floor:{materialId:'oak-natural',rotation:0,scale:1},
});
const level=(id:string,elevation:number,spaces:ArchitecturalSpace[]):BuildingLevel=>({
  id,name:id,index:elevation===0?0:1,elevation,height:3,walls:[],openings:[],sceneObjects:[],spaces,staircases:[],
});
const makePlan=():FloorPlan=>({
  id:'custom',name:'Custom property',units:'meters',createdAt:'',updatedAt:'',
  walls:[],openings:[],sceneObjects:[],spaces:[room('live-ground',0)],activeLevelId:'ground',
  levels:[level('ground',0,[room('stale-ground',12)]),level('upper',3.4,[room('saved-upper',6)])],
});
describe('V73P shared level-slab intent compiler',()=>{
  it('uses the live editor floor instead of a stale saved level snapshot',()=>{
    const plan=makePlan();const result=compileLevelSlabAssemblyV73P(plan,'ground');
    expect(result.source).toBe('live');
    expect(result.regions.map(r=>r.id)).toEqual(['live-ground']);
    expect(result.slabTopY).toBe(0);
  });
  it('keeps inactive upper floors anchored to their own saved data and elevations',()=>{
    const plan=makePlan();const result=compileLevelSlabAssemblyV73P(plan,'upper');
    expect(result.source).toBe('snapshot');
    expect(result.regions.map(r=>r.id)).toEqual(['saved-upper']);
    expect(result.slabTopY).toBe(3.4);
    expect(result.slabBottomY).toBeLessThan(result.slabTopY);
    expect(result.finishedFloorY).toBeGreaterThan(result.slabTopY);
  });
  it('returns the same structural inputs to render and collider owners',()=>{
    const plan=makePlan();
    const render=compileLevelSlabAssemblyV73P(plan,'upper');
    const physics=compileLevelSlabAssemblyV73P(plan,'upper');
    expect(render.regions.map(r=>r.boundary)).toEqual(physics.regions.map(r=>r.boundary));
    expect(render.cutouts).toEqual(physics.cutouts);
  });
  it('does not create a physical slab from an explicit void',()=>{
    const plan=makePlan();plan.levels![1].spaces=[{...room('shaft',0),kind:'void'}];
    expect(compileLevelSlabAssemblyV73P(plan,'upper').regions).toHaveLength(0);
  });
  it('rejects an unknown floor instead of borrowing another floor geometry',()=>{
    const r=compileLevelSlabAssemblyV73P(makePlan(),'missing');
    expect(r.source).toBe('missing');expect(r.regions).toHaveLength(0);
    expect(r.issues).toContain('LEVEL_NOT_FOUND:missing');
  });
  it('keeps legacy one-level plans rendering their saved spaces',()=>{
    const plan=makePlan();plan.levels=[];plan.activeLevelId=undefined;
    const r=compileLevelSlabAssemblyV73P(plan,'legacy');
    expect(r.source).toBe('legacy');expect(r.regions.map(x=>x.id)).toEqual(['live-ground']);
  });
  it('automatically recomputes geometry intent when a customer moves their floor',()=>{
    const plan=makePlan();const before=compileLevelSlabAssemblyV73P(plan,'ground');
    const updated={...plan,spaces:[room('moved',5)]};
    const after=compileLevelSlabAssemblyV73P(updated,'ground');
    expect(after.regions[0].boundary).not.toEqual(before.regions[0].boundary);
    expect(after.regions.map(x=>x.id)).toEqual(['moved']);
  });
  it('shares cutouts for an actual stair destination with no template-specific geometry',()=>{
    const plan=makePlan();
    const stair:ArchitecturalStaircase={id:'stairs',name:'Stairs',type:'straight',
      position:{x:3,y:3},rotation:0,sourceLevelId:'ground',destinationLevelId:'upper',
      width:1.2,length:5,totalRise:3.4,stepCount:19,landingDepth:1.2,
      material:'oak',railingLeft:true,railingRight:true,visible:true};
    plan.levels![0].staircases=[stair];
    const r=compileLevelSlabAssemblyV73P(plan,'upper');
    expect(r.cutouts.legacy).toHaveLength(1);
    expect(r.cutouts.legacy[0].maxX).toBeGreaterThan(r.cutouts.legacy[0].minX);
    expect(r.regions.map(x=>x.id)).toEqual(['saved-upper']);
  });
});
