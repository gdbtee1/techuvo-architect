import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { FloorPlan } from "../../types/architecture";
import { buildRoofEnvelopeV19, auditRoofMeshV19 } from "./roofOrthogonalV19";
import { buildRoofWallClosureV20 } from "./roofWallClosureV20";
const rect=(a:number,b:number,c:number,d:number)=>[
  {x:a,y:b},{x:c,y:b},{x:c,y:d},{x:a,y:d}
];
const space=(id:string,boundary:ReturnType<typeof rect>,kind="interior",visible=true)=>({
  id,name:id,kind,visible,boundary,elevation:0,
  floor:{materialId:"oak-natural",rotation:0,scale:1}
});
const level=(id:string,elevation:number,height:number,spaces:ReturnType<typeof space>[])=>({
  id,name:id,index:elevation===0?0:1,elevation,height,walls:[],openings:[],sceneObjects:[],staircases:[],spaces
});
const plan=(spaces:ReturnType<typeof space>[],style="gable",pitch=28)=>({
  id:"test",name:"V20",units:"meters",createdAt:"",updatedAt:"",activeLevelId:"ground",
  walls:[],openings:[],sceneObjects:[],levels:[level("ground",0,3.4,spaces)],
  roof:{style,pitch,overhang:.45,finish:"slate-gray",ridgeDirection:"x"}
} as unknown as FloorPlan);
const build=(p:FloorPlan)=>{
  const roof=buildRoofEnvelopeV19(p)!;
  const closure=buildRoofWallClosureV20(p,roof);
  return {roof,...closure};
};
describe("V20 exterior wall / roof underside construction",()=>{
  it("fills visible sloped gable gaps above true outer walls",()=>{
    const result=build(plan([space("living",rect(0,0,12,8))]));
    expect(result.report.unsupportedGeometry).toBe(false);
    expect(result.report.facadeSegments).toBe(4);
    expect(result.report.closurePanels).toBeGreaterThan(0);
    const a=result.geometry.getAttribute("position");
    expect(a.count).toBeGreaterThan(0);
    for(let i=0;i<a.count;i++){
      expect(Number.isFinite(a.getY(i))).toBe(true);
      expect(a.getY(i)).toBeGreaterThan(3.3);
    }
    result.roof.dispose();result.geometry.dispose();
  });
  it("does not place facade infill across a deleted/open dividing wall",()=>{
    const together=build(plan([space("one",rect(0,0,5,8)),space("two",rect(5,0,12,8))]));
    const open=build(plan([space("one continuous room",rect(0,0,12,8))]));
    expect(together.report.facadeSegments).toBe(6);
    expect(open.report.facadeSegments).toBe(4);
    expect(together.report.skippedInteriorEdges).toBeGreaterThan(0);
    together.roof.dispose();together.geometry.dispose();open.roof.dispose();open.geometry.dispose();
  });
  it("does not enclose an open courtyard as interior facade",()=>{
    const p=plan([space("base",rect(0,0,16,4)),space("west",rect(0,4,4,16)),space("east",rect(12,4,16,16))]);
    const result=build(p);
    expect(auditRoofMeshV19(result.roof).valid).toBe(true);
    expect(result.report.unsupportedGeometry).toBe(false);
    expect(result.report.facadeSegments).toBeGreaterThan(4);
    result.roof.dispose();result.geometry.dispose();
  });
  it("upper stairwell remains an upper-roof volume, never a lower-story infill",()=>{
    const p=plan([space("lower",rect(0,0,12,12))]);
    p.levels!.push(level("second",3.8,3.3,[
      space("left",rect(0,0,5,12)),space("right",rect(7,0,12,12)),
      space("landing",rect(5,9,7,12)),space("upper stairwell",rect(5,0,7,9),"void",false)
    ]) as never);
    const result=build(p);
    expect(result.report.unsupportedGeometry).toBe(false);
    // Upper-floor closing infill is above the second-story wall, never above the
    // ground-wall height straight through the upper stairwell opening.
    const a=result.geometry.getAttribute("position");
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),z=a.getZ(i),y=a.getY(i);
      if(x>5.05&&x<6.95&&z>0.05&&z<8.95)expect(y).toBeGreaterThan(7);
    }
    result.roof.dispose();result.geometry.dispose();
  });
  it("is fail-closed when roof geometry is unavailable",()=>{
    const p=plan([space("living",rect(0,0,10,8))]);
    const {geometry,report}=buildRoofWallClosureV20(p,new THREE.BufferGeometry());
    expect(report.unsupportedGeometry).toBe(true);
    expect(geometry.getAttribute("position")).toBeUndefined();
    geometry.dispose();
  });
});
