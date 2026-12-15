import { describe, expect, it } from "vitest";
import type { FloorPlan, ArchitecturalStaircase } from "../../types/architecture";
import { outsideAllStairClearances, pickWalkthroughSpawn } from "./walkthroughSpawn";

const rect = (a:number,b:number,c:number,d:number) =>
  [{x:a,y:b},{x:c,y:b},{x:c,y:d},{x:a,y:d}];
const stair = {
  id:"stairs", name:"Main Stair",type:"straight",position:{x:10,y:5},rotation:0,
  width:1.25,length:5.4,totalRise:3.85,stepCount:21,landingDepth:2.2,
  sourceLevelId:"a",destinationLevelId:"b",material:"oak",
  railingLeft:true,railingRight:true,visible:true,
} as ArchitecturalStaircase;
const plan = {
  id:"home",name:"Estate",units:"meters",createdAt:"",updatedAt:"",
  walls:[],openings:[],sceneObjects:[],activeLevelId:"a",
  levels:[{id:"a",name:"Ground",index:0,elevation:0,height:3.85,
    openings:[],sceneObjects:[],
    walls:[
      {id:"west",start:{x:0,y:0},end:{x:0,y:13},height:3.85,thickness:.2},
      {id:"east",start:{x:16,y:0},end:{x:16,y:13},height:3.85,thickness:.2},
      {id:"south",start:{x:0,y:0},end:{x:16,y:0},height:3.85,thickness:.2},
      {id:"north",start:{x:0,y:13},end:{x:16,y:13},height:3.85,thickness:.2},
    ],
    spaces:[
      {id:"foyer",name:"Grand Foyer",kind:"interior",boundary:rect(1,1,5,6),
        elevation:0,visible:true,floor:{materialId:"oak-natural",rotation:0,scale:1}},
      {id:"hall",name:"Main Public Circulation",kind:"interior",boundary:rect(5,1,15,12),
        elevation:0,visible:true,floor:{materialId:"oak-natural",rotation:0,scale:1}},
    ], staircases:[stair]
  }],
} as FloorPlan;

describe("entrance-based walkthrough spawn", () => {
  it("spawns in the foyer instead of center stair flight", () => {
    const spawn = pickWalkthroughSpawn(plan);
    expect(spawn?.roomId).toBe("foyer");
    expect(spawn && outsideAllStairClearances({x:spawn.x,y:spawn.z},[stair])).toBe(true);
  });
  it("rejects the stair footprint plus an entry safety margin", () => {
    expect(outsideAllStairClearances({x:10,y:5},[stair])).toBe(false);
    expect(outsideAllStairClearances({x:2,y:2},[stair])).toBe(true);
  });
  it("works if the floor plan has no named foyer", () => {
    const variant = structuredClone(plan);
    variant.levels![0].spaces![0].name="Living Zone";
    const spawn = pickWalkthroughSpawn(variant);
    expect(spawn).not.toBeNull();
    expect(spawn && outsideAllStairClearances({x:spawn.x,y:spawn.z},[stair])).toBe(true);
  });
  it("uses physical terrain if saved interior floors are absent", () => {
    const variant = structuredClone(plan);
    variant.levels![0].spaces = [];
    variant.spaces = [];
    const spawn = pickWalkthroughSpawn(variant);
    expect(spawn).toBeDefined();
    expect(outsideAllStairClearances({x:spawn.x,y:spawn.z}, [stair])).toBe(true);
  });
});

// V60: a partially drawn property must remain walkable on the physical
// terrain, not leave the camera at the default Three.js origin.
describe("universal Explore on custom designs V60", () => {
  const ground = (walls: FloorPlan["walls"], spaces: NonNullable<FloorPlan["spaces"]> = []): FloorPlan => ({
    id:"scratch",name:"Scratch",units:"meters",createdAt:"",updatedAt:"",
    walls, openings:[],sceneObjects:[],spaces,activeLevelId:"g",
    levels:[{id:"g",name:"Ground",index:0,elevation:0,height:2.8,
      walls,openings:[],sceneObjects:[],spaces}],
  });
  const wall = (id:string,x:number,z:number,ex:number,ez:number): FloorPlan["walls"][number] => ({
    id,start:{x,y:z},end:{x:ex,y:ez},height:2.8,thickness:0.15,
  });
  it("starts on physical exterior ground for a completely blank project", () => {
    const s = pickWalkthroughSpawn(ground([]));
    expect(s.roomId).toBe("exterior-ground");
    expect(s.elevation).toBeCloseTo(-0.08);
  });
  it("starts safely outside two connected but unclosed walls", () => {
    const s = pickWalkthroughSpawn(ground([
      wall("a",0,0,0,3),wall("b",0,0,3,0),
    ]));
    expect(s.roomId).toBe("exterior-ground");
    expect(s.nearestWallMeters).toBeGreaterThan(1);
  });
  it("starts inside a closed custom room without requiring a saved floor material", () => {
    const s = pickWalkthroughSpawn(ground([
      wall("a",0,0,3,0),wall("b",3,0,3,3),
      wall("c",3,3,0,3),wall("d",0,3,0,0),
    ]));
    expect(s.roomId).toBe("room-1");
    expect(s.elevation).toBe(0);
    expect(s.nearestWallMeters).toBeGreaterThanOrEqual(0.85);
  });
});
