import {describe,it,expect} from 'vitest';
import type {StairCoreConstructionV73E,StairCutIntentV73E} from './stairCoreConstructionV73E';
import type {CoreSpecV73D} from './stairCorePlannerV73D';
import {compileStairCutTilesV73J} from './stairCoreCutTilesV73J';
const spec=():CoreSpecV73D=>({id:'core1',levelIds:['a','b'],origin:{x:4,y:7},
  rotationDegrees:0,flightWidth:1,flightGap:.3,runLength:5,turnLandingDepth:1.2,frontLandingDepth:1.2});
const rect=(x0:number,y0:number,x1:number,y1:number)=>[
  {x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1},
];
const cut=(polygons:{x:number;y:number}[][],protectedLanding:{x:number;y:number}[]|null=null):StairCutIntentV73E=>({
  id:'cut1',connectionId:'link',levelId:'b',surface:'destination-slab',
  planeElevation:3.5,undersideElevation:3.26,polygons,
  preserveLandingPolygon:protectedLanding,sourcePrimitiveIds:[],status:'review-required',
});
const preview=(cuts:StairCutIntentV73E[]):StairCoreConstructionV73E=>({
  version:'V73E',readonly:true,geometryValid:true,readyToApply:false,
  coreId:'core1',solids:[],cuts,issues:[],unresolvedGates:[],
});
const area=(p:{x:number;y:number}[])=>(Math.abs(p.reduce((v,a,i)=>{
  const b=p[(i+1)%p.length];return v+a.x*b.y-b.x*a.y;
},0))/2);

describe('V73J deterministic nonoverlapping cut-tile preparation',()=>{
  it('partitions overlapping rectangular flight candidates into non-overlapping tiles with exact union area',()=>{
    const result=compileStairCutTilesV73J(spec(),preview([cut([rect(4,7,6,9),rect(5,8,7,10)])]));
    expect(result.issues).toHaveLength(0);
    expect(result.tilesByCut[0].unionAreaM2).toBe(7);
    expect(result.tiles.reduce((s,t)=>s+area(t.polygon),0)).toBeCloseTo(7,5);
    expect(result.readyForStructuralCommit).toBe(false);
  });
  it('fails closed when a proposed cut erases part of a protected landing',()=>{
    const result=compileStairCutTilesV73J(spec(),preview([cut([rect(4,7,6,9)],rect(5,8,7,10))]));
    expect(result.tiles).toHaveLength(0);
    expect(result.issues.join(' ')).toContain('CUT_INTRUDES_PROTECTED_LANDING');
  });
  it('preserves separated ceiling and slab cut ownership',()=>{
    const first=cut([rect(4,7,5,8)]);
    const result=compileStairCutTilesV73J(spec(),preview([first,{...first,id:'ceiling',levelId:'a',surface:'source-ceiling'}]));
    expect(result.issues).toHaveLength(0);
    expect(result.tiles).toHaveLength(2);
    expect(result.tiles.map(t=>t.levelId)).toEqual(['b','a']);
  });
  it('rejects non-orthogonal shapes without overcutting them with bounding boxes',()=>{
    const points=[{x:4,y:7},{x:6,y:7},{x:6,y:9},{x:5,y:10}];
    const result=compileStairCutTilesV73J(spec(),preview([cut([points])]));
    expect(result.tiles).toHaveLength(0);
    expect(result.issues.join(' ')).toContain('CUT_POLYGON_NOT_CORE_ALIGNED');
  });
  it('never authorizes structural commit even after successful tile preparation',()=>{
    const result=compileStairCutTilesV73J(spec(),preview([cut([rect(4,7,5,8)])]));
    expect(result.status).toBe('review-only');
    expect(result.readyForStructuralCommit).toBe(false);
  });
});
