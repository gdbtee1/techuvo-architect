import {describe,it,expect} from 'vitest';
import {terrainTrianglesV8016A,compileTerrainSurfaceV8016A} from './terrainSurfaceV8016A';
import {defaultSiteV74,SQ_METERS_PER_ACRE} from './siteModelV74';
import {floorTrianglesAreaV24} from '../geometry/convexFloorVoidV24';
import type {FloorPlan} from '../../types/architecture';
const rect=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const site=defaultSiteV74();
const area=(holes:ReturnType<typeof rect>[],s=site)=>floorTrianglesAreaV24(terrainTrianglesV8016A(s,holes).triangles);
describe('V80.16A parcel polygon surface',()=>{
 it('retains the entire parcel for an empty project',()=>expect(area([])).toBeCloseTo(SQ_METERS_PER_ACRE,6));
 it('subtracts a floor rather than its expanded bounding box',()=>expect(area([rect(0,0,10,10)])).toBeCloseTo(SQ_METERS_PER_ACRE-100,6));
 it('does not double subtract overlapping floor polygons',()=>expect(area([rect(0,0,10,10),rect(5,0,10,10)])).toBeCloseTo(SQ_METERS_PER_ACRE-150,6));
 it('retains the outdoor recess of an L shaped footprint',()=>expect(area([rect(0,0,10,3),rect(0,3,3,7)])).toBeCloseTo(SQ_METERS_PER_ACRE-51,6));
 it('handles a concave polygon',()=>expect(area([[{x:0,y:0},{x:10,y:0},{x:10,y:3},{x:3,y:3},{x:3,y:10},{x:0,y:10}]])).toBeCloseTo(SQ_METERS_PER_ACRE-51,6));
 it('preserves excluded area under rotation and translation',()=>expect(area([rect(0,0,10,10)],{...site,building:{x:3,z:-2,rotationY:Math.PI/5}})).toBeCloseTo(SQ_METERS_PER_ACRE-100,6));
 it('clips a floor crossing the parcel edge',()=>{const edge=Math.sqrt(SQ_METERS_PER_ACRE)/2;expect(area([rect(edge-2,0,4,5)])).toBeCloseTo(SQ_METERS_PER_ACRE-10,6);});
 it('produces upward facing world-space triangles at the terrain elevation',()=>{
  const mesh=compileTerrainSurfaceV8016A(site,{walls:[],spaces:[]} as unknown as FloorPlan);
  expect(mesh.indices.length).toBe(6);
  for(let i=0;i<mesh.vertices.length;i+=9){const v=mesh.vertices;expect(v[i+1]).toBeCloseTo(site.terrainY,6);expect((v[i+5]-v[i+2])*(v[i+6]-v[i])-(v[i+3]-v[i])*(v[i+8]-v[i+2])).toBeGreaterThan(0);}
 });
});
