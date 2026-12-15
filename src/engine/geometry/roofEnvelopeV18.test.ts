import {describe,it,expect} from "vitest";
import {buildRoofEnvelopeV18} from "./roofEnvelopeV18";
import type {FloorPlan} from "../../types/architecture";
const rect=(a:number,b:number,c:number,d:number)=>[
  {x:a,y:b},{x:c,y:b},{x:c,y:d},{x:a,y:d}
];
const space=(id:string,boundary:ReturnType<typeof rect>,kind="interior",visible=true)=>({
  id,name:id,kind,visible,boundary,elevation:0,
  floor:{materialId:"oak-natural",rotation:0,scale:1}
});
const level=(id:string,elevation:number,height:number,spaces:ReturnType<typeof space>[])=>({
  id,name:id,elevation,height,index:elevation>0?1:0,
  walls:[],openings:[],sceneObjects:[],spaces,staircases:[]
});
function plan(style:"flat"|"shed"|"gable"|"hip"="gable"):FloorPlan {
  return {
    id:"test",name:"Test",units:"meters",walls:[],openings:[],sceneObjects:[],
    createdAt:"",updatedAt:"",activeLevelId:"lower",roof:{style,finish:"metal-black",pitch:28,overhang:0.7,ridgeDirection:"auto"},
    levels:[
      level("lower",0,3.6,[space("Entry and living",rect(0,0,10,12))]),
      level("upper",3.9,3.2,[
        space("West gallery",rect(0,0,4.1,12)),space("East gallery",rect(5.9,0,10,12)),
        space("Arrival bridge",rect(4.1,0,5.9,2)),space("Top landing",rect(4.1,9,5.9,12)),
        space("Open Stairwell Void",rect(4.1,2,5.9,9),"void",false),
      ])
    ]
  } as unknown as FloorPlan;
}
function hitsAt(g:NonNullable<ReturnType<typeof buildRoofEnvelopeV18>>,x:number,z:number){
  const p=g.getAttribute("position"), hits:number[]=[];
  function area(a:number,b:number,c:number,d:number,e:number,f:number){return (c-a)*(f-b)-(d-b)*(e-a)}
  for(let i=0;i+2<p.count;i+=3){
    const a=[p.getX(i),p.getZ(i)],b=[p.getX(i+1),p.getZ(i+1)],c=[p.getX(i+2),p.getZ(i+2)];
    const s=area(a[0],a[1],b[0],b[1],c[0],c[1]);
    if(Math.abs(s)<1e-8)continue;
    const w1=area(a[0],a[1],b[0],b[1],x,z)/s,w2=area(b[0],b[1],c[0],c[1],x,z)/s,w3=area(c[0],c[1],a[0],a[1],x,z)/s;
    if(w1>=-1e-5&&w2>=-1e-5&&w3>=-1e-5)hits.push((p.getY(i)+p.getY(i+1)+p.getY(i+2))/3);
  }
  return hits;
}
describe("V18 roof envelope",()=>{
  it("covers the stairwell at the UPPER elevation and never at lower roof elevation",()=>{
    for(const style of ["flat","shed","gable","hip"] as const){
      const g=buildRoofEnvelopeV18(plan(style));expect(g).not.toBeNull();
      const heights=hitsAt(g!,5,5);
      expect(heights.length).toBeGreaterThan(0);
      expect(heights.every(y=>y>6.6)).toBe(true);
      g!.dispose();
    }
  });
  it("includes an actual underside and vertical fascia for a one-story roof",()=>{
    const p=plan("flat");p.levels=p.levels!.slice(0,1);
    const g=buildRoofEnvelopeV18(p)!;
    const pos=g.getAttribute("position");
    expect(pos.count).toBeGreaterThan(18);
    const yy=Array.from({length:pos.count},(_,i)=>pos.getY(i));
    expect(Math.max(...yy)-Math.min(...yy)).toBeGreaterThanOrEqual(0.17);
    expect(yy.every(Number.isFinite)).toBe(true);
    g.dispose();
  });
  it("does not roof the empty corner of an L-shaped property",()=>{
    const p=plan("flat");p.levels=[level("lower",0,3.6,[
      space("wide",rect(0,0,10,3)),space("wing",rect(0,3,3,10))
    ])] as unknown as FloorPlan["levels"];
    const g=buildRoofEnvelopeV18(p)!;
    expect(hitsAt(g,7,7)).toHaveLength(0);
    expect(hitsAt(g,2,2).length).toBeGreaterThan(0);
    g.dispose();
  });
  it("responds to an expanded room footprint instead of a stale cached roof",()=>{
    const p=plan("flat");p.levels=[level("lower",0,3.6,[space("A",rect(0,0,5,5))])] as unknown as FloorPlan["levels"];
    const before=buildRoofEnvelopeV18(p)!;
    expect(hitsAt(before,7,2)).toHaveLength(0);
    p.levels![0].spaces!.push(space("B",rect(5,0,10,5)) as never);
    const after=buildRoofEnvelopeV18(p)!;
    expect(hitsAt(after,7,2).length).toBeGreaterThan(0);
    before.dispose();after.dispose();
  });
});
