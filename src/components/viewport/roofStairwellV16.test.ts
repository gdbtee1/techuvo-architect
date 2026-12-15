import { describe, expect, it } from 'vitest';
import { buildRoofGeometryV10 } from './ReactiveBuildingRoofV10';
import type { FloorPlan } from '../../types/architecture';
import type * as THREE from 'three';
const rectangle=(x0:number,z0:number,x1:number,z1:number)=>
  [{x:x0,y:z0},{x:x1,y:z0},{x:x1,y:z1},{x:x0,y:z1}];
const space=(name:string,kind:string,visible:boolean,boundary:ReturnType<typeof rectangle>)=>
  ({id:name,name,kind,visible,boundary});

function fixture():FloorPlan {
  return {
    id:'v16-roof-void', name:'Stairwell test', activeLevelId:'ground', units:'meters',
    walls:[],openings:[],sceneObjects:[],createdAt:'',updatedAt:'',
    roof:{style:'flat',pitch:2,overhang:0.7,ridgeDirection:'auto',finish:'metal-black'},
    levels:[
      {id:'ground',name:'Ground',index:0,elevation:0,height:3.6,
       walls:[],openings:[],sceneObjects:[],stairs:[],spaces:[
         space('Grand Stair Gallery','interior',true,rectangle(0,0,10,12))
       ]},
      {id:'upper',name:'Upper',index:1,elevation:3.9,height:3.2,
       walls:[],openings:[],sceneObjects:[],stairs:[],spaces:[
         space('West Gallery','interior',true,rectangle(0,0,4.1,12)),
         space('East Gallery','interior',true,rectangle(5.9,0,10,12)),
         space('Arrival Bridge','interior',true,rectangle(4.1,0,5.9,2)),
         space('Top Landing','interior',true,rectangle(4.1,9,5.9,12)),
         space('Open Stairwell Void','void',false,rectangle(4.1,2,5.9,9)),
       ]}
    ]
  } as unknown as FloorPlan;
}
function triangleOver(geometry:THREE.BufferGeometry,x:number,z:number):number[]{
  const p=geometry.getAttribute('position'), hits:number[]=[];
  const cross=(ax:number,az:number,bx:number,bz:number,cx:number,cz:number)=>
    (bx-ax)*(cz-az)-(bz-az)*(cx-ax);
  for(let i=0;i+2<p.count;i+=3){
    const a=[p.getX(i),p.getZ(i)],b=[p.getX(i+1),p.getZ(i+1)],c=[p.getX(i+2),p.getZ(i+2)];
    const signed=cross(a[0],a[1],b[0],b[1],c[0],c[1]);
    if(Math.abs(signed)<1e-8)continue;
    const s1=cross(a[0],a[1],b[0],b[1],x,z)/signed;
    const s2=cross(b[0],b[1],c[0],c[1],x,z)/signed;
    const s3=cross(c[0],c[1],a[0],a[1],x,z)/signed;
    if(s1>=-1e-5&&s2>=-1e-5&&s3>=-1e-5)hits.push(p.getY(i));
  }
  return hits;
}
describe('V16 two-storey stairwell envelope',()=>{
  it('never lays the low first-floor roof over the open stair flight',()=>{
    const g=buildRoofGeometryV10(fixture())!;
    const heights=triangleOver(g,5,5);
    expect(heights.length).toBeGreaterThan(0);
    expect(heights.some(h=>h<4.5)).toBe(false);
    expect(heights.every(h=>h>7)).toBe(true);
    g.dispose();
  });
  it('still roofs the exposed one-storey side and the supported upper landing',()=>{
    const g=buildRoofGeometryV10(fixture())!;
    expect(triangleOver(g,2,3).some(h=>h>7)).toBe(true);
    expect(triangleOver(g,5,10).some(h=>h>7)).toBe(true);
    g.dispose();
  });
});
