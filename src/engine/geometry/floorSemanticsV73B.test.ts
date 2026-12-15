import {describe,it,expect} from 'vitest';
import {explicitVerticalVoidV53,isFloorVoidV73B,compileLevelCutoutsV53} from './levelCutoutParityV53';
import {resolveFloorRegionsV67B} from './floorRegionsV67B';
import {uncoveredWalkableRoomsV60} from './walkableFloorCoverageV60';
import type {ArchitecturalSpace,FloorPlan,Point2D} from '../../types/architecture';

const rect=(x:number,z:number,w:number,d:number):Point2D[]=>[
  {x,y:z},{x:x+w,y:z},{x:x+w,y:z+d},{x,y:z+d},
];
const hall=(overrides:Partial<ArchitecturalSpace>={}):ArchitecturalSpace=>({
  id:'stair-hall',name:'Gallery Stair Hall',kind:'interior',visible:true,
  elevation:0,boundary:rect(11,0,4,11.4),
  floor:{materialId:'stone-travertine',rotation:0,scale:1},
  openToAbove:true,...overrides,
});
const room={id:'room-hall',points:rect(11,0,4,11.4),area:45.6};

describe('V73B slab-floor vs ceiling-opening separation',()=>{
  it('preserves a ground floor under a room explicitly open to above',()=>{
    const s=hall();
    expect(explicitVerticalVoidV53(s)).toBe(true); // ceiling still open
    expect(isFloorVoidV73B(s)).toBe(false); // ground floor must remain
    const resolved=resolveFloorRegionsV67B([room],[s],0);
    expect(resolved.regions).toHaveLength(1);
    expect(resolved.regions[0].source).toBe('saved');
    expect(resolved.regions[0].space.floor.materialId).toBe('stone-travertine');
    expect(resolved.regions[0].area).toBeCloseTo(45.6,4);
    expect(uncoveredWalkableRoomsV60([room],[s])).toHaveLength(0);
  });
  it('does not refill explicitly missing upper slab geometry',()=>{
    const s=hall({id:'hole',name:'Open Stairwell Void',kind:'void',openToAbove:false,elevation:3.9});
    expect(isFloorVoidV73B(s)).toBe(true);
    expect(resolveFloorRegionsV67B([room],[s],3.9).regions).toHaveLength(0);
    expect(uncoveredWalkableRoomsV60([room],[s])).toHaveLength(0);
  });
  it('does not confuse an open-to-above atrium with removal of its ground floor',()=>{
    const s=hall({name:'Atrium',openToAbove:true});
    expect(explicitVerticalVoidV53(s)).toBe(true);
    expect(isFloorVoidV73B(s)).toBe(false);
    expect(resolveFloorRegionsV67B([], [s],0).regions).toHaveLength(1);
  });
  it('cuts the destination slab only for a connected stair',()=>{
    const first='ground',second='upper';
    const staircase={id:'stairs',name:'Test',type:'straight',position:{x:12.5,y:5.2},
      rotation:0,sourceLevelId:first,destinationLevelId:second,width:1.35,length:6.4,
      totalRise:3.9,stepCount:23,landingDepth:2.2,material:'oak',visible:true,
      railingLeft:true,railingRight:true};
    const plan={activeLevelId:first,levels:[
      {id:first,name:'Ground Floor',index:0,elevation:0,height:3.6,spaces:[hall()],walls:[],openings:[],staircases:[staircase]},
      {id:second,name:'Second Floor',index:1,elevation:3.9,height:3.2,
       spaces:[hall({id:'upper-void',kind:'void',name:'Open Stairwell Void',elevation:3.9,openToAbove:false})],
       walls:[],openings:[],staircases:[]},
    ]} as unknown as FloorPlan;
    expect(compileLevelCutoutsV53(plan,first).legacy).toHaveLength(0);
    expect(compileLevelCutoutsV53(plan,second).legacy).toHaveLength(1);
  });
});
