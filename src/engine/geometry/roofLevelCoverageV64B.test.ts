import {describe, expect, it} from "vitest";
import {readFileSync, readdirSync} from "node:fs";
import {resolve} from "node:path";
import type {BuildingLevel, FloorPlan, Wall} from "../../types/architecture";
import {prepareRoofInputV64B} from "./roofLevelCoverageV64B";
import {roofV19Status, buildRoofEnvelopeV19} from "./roofOrthogonalV19";

const W = (id:string,ax:number,ay:number,bx:number,by:number):Wall =>
  ({id,start:{x:ax,y:ay},end:{x:bx,y:by},height:2.8,thickness:.15});
const box = (id:string,x0:number,y0:number,x1:number,y1:number):Wall[] => [
  W(`${id}:1`,x0,y0,x1,y0), W(`${id}:2`,x1,y0,x1,y1),
  W(`${id}:3`,x1,y1,x0,y1), W(`${id}:4`,x0,y1,x0,y0),
];
const space = (name:string,x0:number,y0:number,x1:number,y1:number) => ({
  id:name,name,kind:"interior" as const,visible:true,elevation:0,
  boundary:[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}],
  floor:{materialId:"oak-natural" as const,rotation:0,scale:1},
});
const level = (id:string,index:number,elevation:number,walls:Wall[],
  spaces:BuildingLevel["spaces"]=[]):BuildingLevel => ({
  id,index,name:id,elevation,height:3,walls,spaces,openings:[],sceneObjects:[],
});
const make = (upper:Wall[]):FloorPlan => {
  const ground=level("ground",0,0,box("base",0,0,12,12),[space("original",0,0,12,12)]);
  const top=level("top",1,3,upper,[]);
  return {id:"test",name:"Test",units:"meters",createdAt:"",updatedAt:"",
    walls:top.walls,openings:[],sceneObjects:[],spaces:top.spaces,
    levels:[ground,top],activeLevelId:top.id,
    roof:{style:"flat",pitch:0,overhang:0,ridgeDirection:"auto",finish:"metal-black"}};
};
describe("V64B roof-only level coverage",()=>{
  it("derives roof coverage for a fully closed hand-drawn upper level without modifying the saved plan",()=>{
    const plan=make(box("upper",1,1,6,6));
    const before=JSON.stringify(plan);
    const result=prepareRoofInputV64B(plan);
    expect(JSON.stringify(plan)).toBe(before);
    expect(result.report.generated).toEqual([{levelId:"top",count:1}]);
    expect(result.plan.levels![1].spaces).toHaveLength(1);
    expect(roofV19Status(result.plan).levels).toBe(2);
    expect(plan.levels![1].spaces).toHaveLength(0);
    const geometry=buildRoofEnvelopeV19(result.plan);
    expect(geometry).not.toBeNull();
    const positions=geometry!.getAttribute("position");
    let highest=-Infinity;
    for(let i=0;i<positions.count;i++)highest=Math.max(highest,positions.getY(i));
    expect(highest).toBeGreaterThan(5.75);
    geometry!.dispose();
  });
  it("does not invent roof rooms above disconnected unfinished upper walls",()=>{
    const plan=make(box("upper",1,1,6,6).slice(0,3));
    const result=prepareRoofInputV64B(plan);
    expect(result.report.generated).toEqual([]);
    expect(result.plan).toBe(plan);
  });
  it("preserves explicitly saved room and roof coverage instead of duplicating rooms",()=>{
    const plan=make(box("upper",1,1,6,6));
    plan.spaces=[space("Existing Master",1,1,6,6)];
    plan.levels![1].spaces=plan.spaces;
    const result=prepareRoofInputV64B(plan);
    expect(result.report.generated).toHaveLength(0);
    expect(result.plan.levels![1].spaces).toHaveLength(1);
    expect(roofV19Status(result.plan).levels).toBe(2);
    expect(result.plan.levels![1].spaces![0].name).toBe("Existing Master");
  });
  it("rejects invalid geometry instead of guessing a roof footprint",()=>{
    const plan=make([W("broken",Infinity,0,10,10),...box("upper",1,1,6,6)]);
    const result=prepareRoofInputV64B(plan);
    expect(result.report.generated).toHaveLength(0);
    expect(result.report.levels[1].reason).toBe("invalid-geometry");
  });
  it("retains every original curated roof/material and source plan unchanged",()=>{
    const root=resolve(process.cwd(),"public/templates");
    const names=readdirSync(root).filter(n=>/^(res_|farm_|commercial_|industrial_).+\.json$/.test(n));
    expect(names.length).toBeGreaterThanOrEqual(32);
    for(const name of names){
      const p=JSON.parse(readFileSync(resolve(root,name),"utf8")) as FloorPlan;
      const before=JSON.stringify(p);
      const result=prepareRoofInputV64B(p);
      expect(JSON.stringify(p),name).toBe(before);
      expect(JSON.stringify(result.plan.roof),name).toBe(JSON.stringify(p.roof));
      expect(result.plan.levels?.length,name).toBe(p.levels?.length);
    }
  });
});
