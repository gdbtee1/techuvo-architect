import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as THREE from 'three';
import type {FloorPlan,Wall} from '../../types/architecture';
import {buildEnvelopeV36,roofInputPlanV36,roofCoverageV36} from './roofEnvelopeV36';
const customer=JSON.parse(readFileSync(join(process.cwd(),'src','engine','geometry','__fixtures__','customer-50-wall.json'),'utf8')) as FloorPlan;
const make=(vertices:[number,number][],style:'gable'|'shed'|'flat'|'hip'='gable',pitch=20):FloorPlan=>{
 const walls:Wall[]=vertices.map(([x,y],i)=>{
   const [X,Y]=vertices[(i+1)%vertices.length];
   return{id:`w${i}`,start:{x,y},end:{x:X,y:Y},thickness:.15,height:2.7};
 });
 return{id:'custom',name:'Customer-drawn blank canvas',units:'meters',walls,openings:[],sceneObjects:[],
   spaces:[],createdAt:'2026-01-01',updatedAt:'2026-01-01',roof:{style,pitch,overhang:.3,ridgeDirection:'auto',finish:'shingle-charcoal'}};
};
const rectangle=()=>make([[0,0],[8,0],[8,6],[0,6]]);

describe('V36 universal envelope: exposed failure is better than wrong geometry',()=>{
 it('50-wall real edit leaves original 48 active roofable walls, keeps both sketch walls in source',()=>{
   const c=roofInputPlanV36(customer);
   expect(customer.walls).toHaveLength(50);
   expect(c.plan.walls).toHaveLength(48);
   expect(c.ignoredWallIds).toContain('109dee75-c2e2-4a58-9816-58af8a3e1f20');
   expect(c.ignoredWallIds).toContain('af6703fd-46fa-48c5-931c-0d6cbd2ed640');
   expect(c.plan.levels?.[0].walls).toHaveLength(48);
 });
 it('real 50-wall globally oversteep shed is explicitly rejected, never substitutes an older roof',()=>{
   const a=buildEnvelopeV36(customer);
   expect(a.report.accepted).toBe(false);
   expect(a.roof).toBeNull();
   expect(a.report.issues.some(i=>i.code==='ROOF_GEOMETRY_REJECTED'&&i.message.includes('SHED_HIGH_WALL_REQUIRED'))).toBe(true);
 });
 it('real 50-wall gable reports unbuilt wall junctions; no false green release',()=>{
   const p={...customer,roof:{...customer.roof!,style:'gable' as const}};
   const a=buildEnvelopeV36(p);
   expect(a.report.accepted).toBe(false);
   expect(a.roof).toBeNull();
   expect(a.report.issues.some(i=>i.code==='UNSUPPORTED_WALL_JUNCTIONS')).toBe(true);
 });
 it('simple new custom gable constructs both roof and integrated infill',()=>{
   const a=buildEnvelopeV36(rectangle());
   expect(a.report.accepted).toBe(true);
   expect(a.report.uncoveredSampleCount).toBe(0);
   expect(a.report.unsupportedWallSegments).toBe(0);
   expect(a.roof).not.toBeNull();
   a.roof?.dispose();a.wallInfill?.dispose();
 });
 it('small-pitch shed is possible, oversized shed must be rejected with a height explanation',()=>{
   const p=rectangle();p.roof={...p.roof!,style:'shed',pitch:9};
   const good=buildEnvelopeV36(p);expect(good.report.accepted).toBe(true);
   good.roof?.dispose();good.wallInfill?.dispose();
   p.roof.pitch=50;
   const bad=buildEnvelopeV36(p);expect(bad.report.accepted).toBe(false);
   expect(bad.report.issues.some(i=>i.message.includes('SHED_HIGH_WALL_REQUIRED'))).toBe(true);
 });
 it('custom blank, wall tail and detached sketch never become fake roof masses',()=>{
   const p=rectangle();p.walls.push({id:'free',start:{x:100,y:100},end:{x:101,y:101},height:2.7,thickness:.15});
   const a=buildEnvelopeV36(p);
   expect(a.report.accepted).toBe(true);
   expect(a.report.ignoredWallIds).toContain('free');
   a.roof?.dispose();a.wallInfill?.dispose();
   const empty=make([[0,0],[2,0],[2,2],[0,2]]);empty.walls.pop();
   expect(buildEnvelopeV36(empty).report.issues.some(i=>i.code==='NO_ENCLOSED_MASS')).toBe(true);
 });
 it('supports rotated original walls without template/category branching',()=>{
   const p=make([[0,0],[6,2],[4,8],[-2,6]]);
   const a=buildEnvelopeV36(p);
   expect(a.report.sourceWalls).toBe(4);
   expect(a.report.roofableWalls).toBe(4);
   expect(a.report.issues.some(i=>i.code==='NO_ENCLOSED_MASS')).toBe(false);
   a.roof?.dispose();a.wallInfill?.dispose();
 });
 it('exposed-ceiling area receives coverage probes instead of trusting manifold only',()=>{
   const p=rectangle();
   const roof=new THREE.BufferGeometry();
   roof.setAttribute('position',new THREE.Float32BufferAttribute([
      0,4,0,0,4,6,8,4,0, 8,4,0,0,4,6,8,4,6
   ],3));
   const c=roofCoverageV36(p,roof);
   expect(c.sampled).toBeGreaterThan(0);
   expect(c.uncovered).toBe(0);
   roof.dispose();
 });
 it('moving an exterior wall rebuilds supported roof geometry from edited coordinates',()=>{
   const old=rectangle(),newPlan=make([[0,0],[11,0],[11,6],[0,6]]);
   const a=buildEnvelopeV36(old),b=buildEnvelopeV36(newPlan);
   expect(a.report.accepted).toBe(true);expect(b.report.accepted).toBe(true);
   const xmin=(g:THREE.BufferGeometry)=>{
     const p=g.getAttribute('position');let m=Infinity;for(let i=0;i<p.count;i++)m=Math.min(m,p.getX(i));return m;
   };
   const xmax=(g:THREE.BufferGeometry)=>{
     const p=g.getAttribute('position');let m=-Infinity;for(let i=0;i<p.count;i++)m=Math.max(m,p.getX(i));return m;
   };
   expect(xmax(b.roof!)-xmin(b.roof!)).toBeGreaterThan(xmax(a.roof!)-xmin(a.roof!)+2.5);
   a.roof?.dispose();b.roof?.dispose();a.wallInfill?.dispose();b.wallInfill?.dispose();
 });
 it('L and U custom shapes can be diagnosed without forcing a fake success',()=>{
   for(const pts of [
     [[0,0],[10,0],[10,3],[3,3],[3,10],[0,10]],
     [[0,0],[10,0],[10,2],[2,2],[2,8],[10,8],[10,10],[0,10]]
   ] as [number,number][][]){
     const p=make(pts);
     const a=buildEnvelopeV36(p);
     expect(a.report.roofableWalls).toBe(pts.length);
     expect(a.report.issues.some(i=>i.code==='NO_ENCLOSED_MASS')).toBe(false);
     if(!a.report.accepted)expect(a.report.issues.some(i=>i.severity==='error')).toBe(true);
     a.roof?.dispose();a.wallInfill?.dispose();
   }
 });
 it('unsupported legacy roof sculpt configuration fails clearly, not silently ignored',()=>{
   const p=rectangle();p.roof!.sculptSections={main:{ridgeOffset:1}};
   const a=buildEnvelopeV36(p);
   expect(a.report.accepted).toBe(false);
   expect(a.report.issues.some(i=>i.code==='ROOF_CONTROL_UNSUPPORTED')).toBe(true);
 });
});
