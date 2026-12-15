import {describe,expect,it} from "vitest";
import type {FloorPlan} from "../../types/architecture";
import {auditRoofMeshV19,buildRoofEnvelopeV19,roofV19Status} from "./roofOrthogonalV19";
const R=(x0:number,y0:number,x1:number,y1:number)=>[
  {x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}
];
const S=(name:string,boundary:ReturnType<typeof R>,kind="interior",visible=true)=>
  ({id:name,name,kind,visible,boundary,elevation:0,floor:{materialId:"oak-natural",rotation:0,scale:1}});
const L=(id:string,elevation:number,height:number,spaces:ReturnType<typeof S>[])=>
  ({id,name:id,elevation,height,index:elevation>0?1:0,walls:[],openings:[],sceneObjects:[],staircases:[],spaces});
function P(spaces:ReturnType<typeof S>[],style:"flat"|"gable"|"hip"|"shed"="hip",overhang=.7):FloorPlan{
  return {id:"v19",name:"QA",units:"meters",createdAt:"",updatedAt:"",activeLevelId:"ground",
    walls:[],openings:[],sceneObjects:[],roof:{style,finish:"metal-black",pitch:25,
      ridgeDirection:"auto",overhang},levels:[L("ground",0,3.3,spaces)]} as unknown as FloorPlan;
}
function spanX(g:NonNullable<ReturnType<typeof buildRoofEnvelopeV19>>){
  const p=g.getAttribute("position"),xs=Array.from({length:p.count},(_,i)=>p.getX(i));
  return [Math.min(...xs),Math.max(...xs)];
}
function topAt(g:NonNullable<ReturnType<typeof buildRoofEnvelopeV19>>,x:number,y:number){
  const p=g.getAttribute("position"),hits:number[]=[];
  const cross=(a:number,b:number,c:number,d:number,e:number,f:number)=>(c-a)*(f-b)-(d-b)*(e-a);
  for(let i=0;i+2<p.count;i+=3){
    const a=[p.getX(i),p.getZ(i)],b=[p.getX(i+1),p.getZ(i+1)],c=[p.getX(i+2),p.getZ(i+2)];
    const area=cross(a[0],a[1],b[0],b[1],c[0],c[1]);
    if(Math.abs(area)<1e-8)continue;
    const u=cross(a[0],a[1],b[0],b[1],x,y)/area;
    const v=cross(b[0],b[1],c[0],c[1],x,y)/area;
    const w=cross(c[0],c[1],a[0],a[1],x,y)/area;
    if(u>=-1e-6&&v>=-1e-6&&w>=-1e-6)hits.push((p.getY(i)+p.getY(i+1)+p.getY(i+2))/3);
  }
  return hits;
}
describe("V19 joined orthogonal roof meshes",()=>{
  const shapes:[string,ReturnType<typeof S>[]][]=[
    ["single",[S("living",R(0,0,10,10))]],
    ["two connected rooms",[S("room1",R(0,0,5,10)),S("room2",R(5,0,10,10))]],
    ["L",[S("a",R(0,0,10,4)),S("b",R(0,4,4,10))]],
    ["U",[S("a",R(0,0,16,4)),S("b",R(0,4,4,16)),S("c",R(12,4,16,16))]],
    ["H",[S("a",R(0,0,4,16)),S("b",R(12,0,16,16)),S("c",R(4,6,12,10))]]
  ];
  for(const [name,spaces] of shapes){
    it(`builds a closed, correctly oriented ${name} roof without interior fascia`,()=>{
      const plan=P(spaces),status=roofV19Status(plan);
      expect(status.supported).toBe(true);
      const geometry=buildRoofEnvelopeV19(plan)!;
      expect(auditRoofMeshV19(geometry)).toMatchObject({valid:true,openEdges:0,
        nonManifoldEdges:0,windingErrors:0,degenerateTriangles:0});
      geometry.dispose();
    });
  }
  it("keeps courtyards uncovered and honors the existing roof overhang setting",()=>{
    const p=P([S("a",R(0,0,16,4)),S("b",R(0,4,4,16)),S("c",R(12,4,16,16))],"hip",.7);
    const geometry=buildRoofEnvelopeV19(p)!;
    expect(topAt(geometry,8,12)).toHaveLength(0);
    const extent=spanX(geometry);
    expect(extent[0]).toBeCloseTo(-.7,4);
    expect(extent[1]).toBeCloseTo(16.7,4);
    geometry.dispose();
  });
  it("regenerates roof after a room is extended",()=>{
    const p=P([S("a",R(0,0,5,5))],"flat",0);
    const before=buildRoofEnvelopeV19(p)!;
    expect(topAt(before,8,2)).toHaveLength(0);
    p.levels![0].spaces!.push(S("added",R(5,0,10,5)) as never);
    const after=buildRoofEnvelopeV19(p)!;
    expect(topAt(after,8,2).length).toBeGreaterThan(0);
    expect(auditRoofMeshV19(after).valid).toBe(true);
    before.dispose();after.dispose();
  });
  it("covers the non-walkable upper stair void only at upper-roof elevation",()=>{
    const p=P([S("lower",R(0,0,16,16))]);
    p.levels!.push(L("upper",3.6,3.2,[S("west",R(0,0,7,16)),S("east",R(9,0,16,16)),
      S("bridge",R(7,0,9,4)),S("landing",R(7,13,9,16)),S("Upper Stairwell Void",R(7,4,9,13),"void",false)]) as never);
    const geometry=buildRoofEnvelopeV19(p)!;
    const heights=topAt(geometry,8,8);
    expect(heights.length).toBeGreaterThan(0);
    expect(heights.every(h=>h>6.6)).toBe(true);
    expect(auditRoofMeshV19(geometry).valid).toBe(true);
    geometry.dispose();
  });
  it("rejects angled footprints instead of replacing them with rectangular roofs",()=>{
    const p=P([S("angled",[{x:0,y:0},{x:8,y:0},{x:10,y:5},{x:0,y:5}])]);
    expect(roofV19Status(p)).toMatchObject({supported:false,reason:"non-orthogonal room footprint"});
  });
  it("keeps the stored roof finish and PBR asset IDs unchanged",()=>{
    const p=P([S("a",R(0,0,10,10))]);
    (p.roof as {pbrMaterialId?:string}).pbrMaterialId="techuvo-existing-pbr";
    const saved=JSON.stringify(p.roof);
    buildRoofEnvelopeV19(p)?.dispose();
    expect(JSON.stringify(p.roof)).toBe(saved);
  });
});
