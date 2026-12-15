import {describe,it,expect} from 'vitest';
import type {FloorPlan,Wall} from '../../types/architecture';
import {buildRoofFacadeConnectionV35} from './roofFacadeConnectionV35';
const walls=(w:number,d:number):Wall[]=>[
  {id:'a',start:{x:0,y:0},end:{x:w,y:0},thickness:.15,height:3},
  {id:'b',start:{x:w,y:0},end:{x:w,y:d},thickness:.15,height:3},
  {id:'c',start:{x:w,y:d},end:{x:0,y:d},thickness:.15,height:3},
  {id:'d',start:{x:0,y:d},end:{x:0,y:0},thickness:.15,height:3},
];
function plan(style:'gable'|'shed',w=8,d=6):FloorPlan{
  const ws=walls(w,d);return {id:'demo',name:'Custom drawn home',units:'meters',createdAt:'2026-11-13',updatedAt:'2026-11-13',walls:ws,
    openings:[],spaces:[],sceneObjects:[],activeLevelId:'ground',levels:[{
      id:'ground',name:'Ground Floor',index:0,elevation:0,height:3,walls:ws,openings:[],spaces:[],sceneObjects:[]}],
    roof:{style,pitch:20,overhang:.4,ridgeDirection:'auto',finish:'metal-black'}};
}
const tri=(out:number[],a:number[],b:number[],c:number[])=>out.push(...a,...b,...c);
// Two upward-facing gable top panels. Their shared ridge lies at x=4.
function gable(w=8,d=6):number[]{
  const p:number[]=[];const k=w/2;
  tri(p,[0,3,0],[k,5,d],[k,5,0]);tri(p,[0,3,0],[0,3,d],[k,5,d]);
  tri(p,[k,5,0],[w,3,d],[w,3,0]);tri(p,[k,5,0],[k,5,d],[w,3,d]);
  // Make sure the test has the expected upward normal by flipping if necessary.
  for(let i=0;i<p.length;i+=9){const ax=p[i+3]-p[i],az=p[i+5]-p[i+2],bx=p[i+6]-p[i],bz=p[i+8]-p[i+2];
    if(az*bx-ax*bz<0)for(let j=0;j<3;j++){const t=p[i+3+j];p[i+3+j]=p[i+6+j];p[i+6+j]=t;}}
  return p;
}
function shed():number[]{
  const p:number[]=[];tri(p,[0,3,0],[8,4.2,6],[8,4.2,0]);tri(p,[0,3,0],[0,3,6],[8,4.2,6]);
  for(let i=0;i<p.length;i+=9){const ax=p[i+3]-p[i],az=p[i+5]-p[i+2],bx=p[i+6]-p[i],bz=p[i+8]-p[i+2];
    if(az*bx-ax*bz<0)for(let j=0;j<3;j++){const t=p[i+3+j];p[i+3+j]=p[i+6+j];p[i+6+j]=t;}}
  return p;
}
describe('V35 fitted facade follows actual roof rather than isolated supports',()=>{
  it('fills the gable end walls from real roof triangles',()=>{
    const out=buildRoofFacadeConnectionV35(plan('gable'),{positions:gable()});
    expect(out.report.fittedSegments).toBeGreaterThan(0);
    expect(out.positions.length).toBeGreaterThan(0);
    expect(out.report.uncoveredSegments).toBe(0);
    expect(Math.max(...out.positions.filter((_,i)=>i%3===1))).toBeGreaterThan(4.8);
  });
  it('makes a tapered shed side wall and respects its high edge',()=>{
    const out=buildRoofFacadeConnectionV35(plan('shed'),{positions:shed()});
    expect(out.report.fittedSegments).toBeGreaterThan(0);
    expect(out.report.uncoveredSegments).toBe(0);
    expect(Math.max(...out.positions.filter((_,i)=>i%3===1))).toBeGreaterThan(4.1);
  });
  it('never invents a roof where nothing is rendered',()=>{
    const out=buildRoofFacadeConnectionV35(plan('shed'),{positions:[]});
    expect(out.positions).toHaveLength(0);expect(out.report.supported).toBe(false);
  });
  it('rejects a roof surface located 15m above a wall',()=>{
    const top=shed().map((v,i)=>i%3===1?v+15:v);
    const out=buildRoofFacadeConnectionV35(plan('shed'),{positions:top});
    expect(out.report.fittedSegments).toBe(0);
  });
});
