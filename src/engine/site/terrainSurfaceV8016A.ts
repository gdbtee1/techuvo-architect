/** V80.16A: one parcel surface for render and physics, using ground slab polygons.
 * Coordinates are absolute world x/z, no mirrored ShapeGeometry transform.
 * Ground-level openings stay excluded; this is not a basement excavation engine.
 */
import type {FloorPlan,Point2D} from '../../types/architecture';
import {floorLevelInputsV8016B8} from '../geometry/floorLevelInputsV8016B8';
import {triangulateFloorRegionV54} from '../geometry/stairConstructionV54';
import {subtractConvexFloorVoidsV24,floorTrianglesAreaV24,type TriangleV24} from '../geometry/convexFloorVoidV24';
import {slabBottomYV67} from '../geometry/verticalAssemblyV67';
import {siteDimensionsV74,clampSiteQualityV74,rotateTranslateSitePointV74,type SiteConfigV74} from './siteModelV74';

export type TerrainSurfaceV8016A={vertices:Float32Array;indices:Uint32Array;area:number;issues:string[]};
const bounds=(p:readonly Point2D[])=>({l:Math.min(...p.map(v=>v.x)),r:Math.max(...p.map(v=>v.x)),b:Math.min(...p.map(v=>v.y)),t:Math.max(...p.map(v=>v.y))});
const cross=(a:Point2D,b:Point2D,c:Point2D)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
export function terrainTrianglesV8016A(raw:SiteConfigV74,exclusions:readonly (readonly Point2D[])[]){
 const site=clampSiteQualityV74(raw),{width,depth}=siteDimensionsV74(site.acreage,site.aspectRatio);
 const l=site.center.x-width/2,r=site.center.x+width/2,b=site.center.z-depth/2,t=site.center.z+depth/2;
 const a={x:l,y:b},c={x:r,y:t};
 let triangles:TriangleV24[]=[[a,{x:r,y:b},c],[a,c,{x:l,y:t}]];
 const issues:string[]=[];
 for(const poly of exclusions){
  const local=triangulateFloorRegionV54(poly);
  if(!local){issues.push('INVALID_TERRAIN_EXCLUSION');continue;}
  for(const tri of local){
   const hole=tri.map(p=>{const w=rotateTranslateSitePointV74(p,site.building);return {x:w.x,y:w.z};});
   const h=bounds(hole);
   triangles=triangles.flatMap(triangle=>{
    const q=bounds(triangle);
    if(q.r<=h.l||q.l>=h.r||q.t<=h.b||q.b>=h.t)return [triangle];
    const pieces=subtractConvexFloorVoidsV24([triangle],[hole]);
    // Avoid needless subdivisions when the triangle and hole only touch or miss.
    return floorTrianglesAreaV24([triangle])-floorTrianglesAreaV24(pieces)>1e-8?pieces:[triangle];
   });
  }
 }
 return {triangles,issues};
}
export function compileTerrainSurfaceV8016A(site:SiteConfigV74,plan:FloorPlan):TerrainSurfaceV8016A{
 const levels=[...(plan.levels??[])].sort((a,b)=>a.elevation-b.elevation);
 const ground=levels.find(l=>l.elevation>=site.terrainY)??levels[0];
 const elevation=ground?.elevation??0;
 const resolved=floorLevelInputsV8016B8(plan,ground?.id??'legacy')!.resolved;
 // For raised buildings, leave the actual ground beneath the elevated slab.
 // For at-grade slabs, exclude the complete footprint including authored voids.
 const exclusions=site.terrainY>=slabBottomYV67(elevation)?resolved.regions.map(r=>r.boundary):[];
 const {triangles,issues}=terrainTrianglesV8016A(site,exclusions);
 if(levels.some(l=>l.elevation<site.terrainY))issues.push('BELOW_GRADE_EXCAVATION_UNVERIFIED');
 const vertices:number[]=[],indices:number[]=[];
 for(const triangle of triangles){
  const ordered=cross(...triangle)>0?[triangle[0],triangle[2],triangle[1]]:triangle;
  for(const p of ordered){indices.push(vertices.length/3);vertices.push(p.x,site.terrainY,p.y);}
 }
 return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),area:floorTrianglesAreaV24(triangles),issues:[...resolved.issues,...issues]};
}
