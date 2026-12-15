// TECHUVO_ENVELOPE_V32: validate roof mesh support BEFORE allowing an opt-in preview.
import type {FloorPlan} from '../../types/architecture';
import type * as THREE from 'three';
import {compileBuildingTopologyV30A} from './buildingTopologyV30A';
import {checkRoofFootprintV32,type RoofSupportV32} from './roofFootprintGuardV32';
export function inspectRoofPreviewV32(plan:FloorPlan,geometry:THREE.BufferGeometry):RoofSupportV32 {
  const topo=compileBuildingTopologyV30A(plan);
  const positions=geometry.getAttribute('position');
  const normals=geometry.getAttribute('normal');
  if(!positions||!normals||positions.count!==normals.count)
    return{ok:false,sampled:0,unsupported:0,issues:['ROOF_VERTEX_NORMAL_MISMATCH']};
  const outer=topo.levels.flatMap(level=>level.boundaries.filter(r=>r.kind==='outer').map(r=>r.points));
  const holes=topo.levels.flatMap(level=>level.boundaries.filter(r=>r.kind==='hole').map(r=>r.points));
  const a=positions.array,b=normals.array;
  return checkRoofFootprintV32({
    positions:Array.from(a),normals:Array.from(b),
    supportedOuters:outer,courtyardHoles:holes,
    overhangMeters:plan.roof?.overhang??0.5,
    style:plan.roof?.style??'hip',
    buildingMassCount:outer.length,
  });
}
