import {describe,it,expect} from 'vitest';
import {roofEaveBandsV22,type EaveEdgeV22} from './roofEaveGeometryV22';
import {buildRoofEnvelopeV18} from './roofEnvelopeV18';
import type {FloorPlan} from '../../types/architecture';
const edge=(a:[number,number],b:[number,number]):EaveEdgeV22=>[{x:a[0],z:a[1]},{x:b[0],z:b[1]}];
const polygon=(pts:[number,number][]):EaveEdgeV22[]=>pts.map((p,i)=>edge(p,pts[(i+1)%pts.length]));
function plan(overhang:number):FloorPlan{
  return {id:'v22',name:'Angled roof test',units:'meters',activeLevelId:'g',walls:[],openings:[],sceneObjects:[],createdAt:'',updatedAt:'',
    roof:{style:'shed',pitch:11,overhang,finish:'metal-black',ridgeDirection:'x'},
    levels:[{id:'g',name:'ground',index:0,elevation:0,height:3.6,walls:[],openings:[],sceneObjects:[],staircases:[],spaces:[
      {id:'entry',name:'Angled entry',kind:'interior',visible:true,boundary:[
        {x:0,y:0},{x:10,y:0},{x:12,y:7},{x:9,y:10},{x:0,y:10}
      ]}
    ]}]
  } as unknown as FloorPlan;
}
function bounds(g:NonNullable<ReturnType<typeof buildRoofEnvelopeV18>>){
  const attr=g.getAttribute('position');let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<attr.count;i++){
    minX=Math.min(minX,attr.getX(i));maxX=Math.max(maxX,attr.getX(i));
    minZ=Math.min(minZ,attr.getZ(i));maxZ=Math.max(maxZ,attr.getZ(i));
  }return [minX,maxX,minZ,maxZ];
}
describe('Techuvo V22 angled eave geometry',()=>{
  it('extends the exterior of a clockwise rectangle and preserves joined corners',()=>{
    const es=polygon([[0,0],[0,8],[12,8],[12,0]]),bands=roofEaveBandsV22(es,[],.7);
    const pts=bands.flatMap(e=>[e.outA,e.outB]);
    expect(Math.min(...pts.map(p=>p.x))).toBeCloseTo(-.7,4);
    expect(Math.max(...pts.map(p=>p.x))).toBeCloseTo(12.7,4);
    expect(Math.min(...pts.map(p=>p.z))).toBeCloseTo(-.7,4);
    expect(Math.max(...pts.map(p=>p.z))).toBeCloseTo(8.7,4);
    for(let i=0;i<bands.length;i++){
      const a=bands[i],b=bands[(i+1)%bands.length];
      expect(a.outB.x).toBeCloseTo(b.outA.x,5);
      expect(a.outB.z).toBeCloseTo(b.outA.z,5);
    }
  });
  it('preserves 45-degree exterior corners',()=>{
    const bands=roofEaveBandsV22(polygon([[0,0],[0,8],[7,8],[10,5],[10,0]]),[],.8);
    expect(bands.some(b=>b.extended)).toBe(true);
    expect(bands.flatMap(b=>[b.outA,b.outB]).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z))).toBe(true);
  });
  it('never extends an edge into an upper floor',()=>{
    const es=polygon([[0,0],[0,8],[12,8],[12,0]]);
    const above=[[{x:12,y:0},{x:16,y:0},{x:16,y:8},{x:12,y:8}]];
    const bands=roofEaveBandsV22(es,above,.6);
    expect(bands.find(b=>b.a.x===12&&b.b.x===12)?.extended).toBe(false);
  });
  it('fails closed for invalid overhang rather than crashing the viewport',()=>{
    const es=polygon([[0,0],[0,8],[12,8],[12,0]]);
    expect(roofEaveBandsV22(es,[],-.5).every(b=>!b.extended)).toBe(true);
    expect(roofEaveBandsV22(es,[],Number.NaN).every(b=>!b.extended)).toBe(true);
  });
  it('changes generated angled-roof geometry when overhang changes',()=>{
    const a=buildRoofEnvelopeV18(plan(.2)),b=buildRoofEnvelopeV18(plan(1.2));
    expect(a).not.toBeNull();expect(b).not.toBeNull();
    const A=bounds(a!),B=bounds(b!);
    expect(B[0]).toBeLessThan(A[0]-.1);
    expect(B[1]).toBeGreaterThan(A[1]+.1);
    a!.dispose();b!.dispose();
  });
});
