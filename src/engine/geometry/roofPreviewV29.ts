// TECHUVO_V29_OPT_IN_ROOF_PREVIEW_ADAPTER
// Never replaces the production roof builder. Candidate for comparison only.
import * as THREE from "three";
import type { FloorPlan } from "../../types/architecture";
import { buildCandidateRoofV28, type PlanV28 } from "./roofPolygonAssemblyV28";

export function buildRoofPreviewV29(plan: FloorPlan): THREE.BufferGeometry | null {
  const levels:PlanV28["levels"]=(plan.levels??[]).map(l=>({
    elevation:l.elevation,
    height:l.height,
    walls:l.walls.map(w=>({height:w.height})),
    // Existing plans may have a level without saved room polygons.
    // Keep that level empty; the preview will fall back to V19/V18 if no roofable spaces remain.
    spaces:(l.spaces ?? []).map(s=>({
      name:s.name,kind:s.kind,visible:s.visible,
      boundary:s.boundary.map(p=>({x:p.x,y:p.y}))
    }))
  }));
  if(!levels.length)return null;
  const input:PlanV28={levels,roof:plan.roof?{
    style:plan.roof.style,pitch:plan.roof.pitch,overhang:plan.roof.overhang,
    ridgeDirection:plan.roof.ridgeDirection
  }:undefined};
  const result=buildCandidateRoofV28(input);
  const {stats,positions,uv}=result;
  if(!stats.levels||stats.nonManifoldEdges||stats.warnings.length||!Number.isFinite(stats.maxHeight)||
    positions.length===0||positions.length>1_800_000||positions.length%9!==0||
    uv.length!==positions.length/3*2||
    positions.some(x=>!Number.isFinite(x))||uv.some(x=>!Number.isFinite(x)))return null;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  geometry.userData={...geometry.userData,techuvoRoofPreviewV29:true,stats};
  return geometry;
}
