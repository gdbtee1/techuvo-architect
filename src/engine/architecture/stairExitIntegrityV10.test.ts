import {describe,expect,it} from "vitest";
import {inspectStairExitV10} from "./stairExitIntegrityV10";
import type {BuildingLevel,ArchitecturalStaircase} from "../../types/architecture";
const outline=[{x:0,y:0},{x:12,y:0},{x:12,y:12},{x:0,y:12}];
const level=(id:string,elevation:number):BuildingLevel=>({id,name:id,index:elevation?1:0,elevation,height:3.6,walls:[],openings:[],sceneObjects:[],spaces:[{id:id+"-hall",name:"Stair Hall",kind:"interior",boundary:outline,visible:true,elevation, floor:{materialId:"oak-natural",rotation:0,scale:1}}]});
const stair:ArchitecturalStaircase={id:"s",name:"Main",type:"straight",position:{x:6,y:4},rotation:0,sourceLevelId:"ground",destinationLevelId:"upper",width:1.2,length:5.5,totalRise:3.6,stepCount:20,landingDepth:1.6,material:"oak",railingLeft:true,railingRight:true,visible:true};
describe("stair landing rejection",()=>{
  it("rejects an upper wall directly across the exit",()=>{
    const high=level("upper",3.6);high.walls=[{id:"w",start:{x:4,y:7.2},end:{x:8,y:7.2},height:3,thickness:0.15}];
    expect(inspectStairExitV10(stair,level("ground",0),high).some(x=>x.code==="UPPER_WALL_BLOCKS_EXIT")).toBe(true);
  });
  it("rejects missing upper landing circulation",()=>{
    const high=level("upper",3.6);high.spaces=[];
    expect(inspectStairExitV10(stair,level("ground",0),high).some(x=>x.code==="MISSING_UPPER_LANDING")).toBe(true);
  });
  it("reports incorrect rise",()=>{
    expect(inspectStairExitV10({...stair,totalRise:3.0},level("ground",0),level("upper",3.6)).some(x=>x.code==="STAIR_RISE_MISMATCH")).toBe(true);
  });
});
