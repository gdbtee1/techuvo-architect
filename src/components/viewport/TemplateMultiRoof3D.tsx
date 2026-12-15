// TECHUVO_MULTIZONE_REAL_ROOF_V6
// Renders real per-wing roof surfaces at each level's supported eave elevation.
// Only enabled for generated plans with roofSystemVersion === 6.
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { FloorPlan } from "../../types/architecture";

type RoofZone = {
  id: string;
  levelId: string;
  bounds: [[number, number], [number, number]];
  eaveElevation: number;
  style: "flat" | "gable" | "hip" | "shed";
  pitchDegrees: number;
  eaveOverhangMeters: number;
  material: string;
};
type RoofPlan = FloorPlan & {
  roofSystemVersion?: number;
  roofZones?: RoofZone[];
};

const FINISHES: Record<string, string> = {
  "metal-bronze": "#5f5851", "metal-black": "#30383c",
  "slate-gray": "#555d64", "shingle-weathered": "#686a66",
};
type V = [number, number, number];
function surfaceGeometry(zone: RoofZone) {
  const [[xa, za], [xb, zb]] = zone.bounds;
  const pad = Math.min(0.18, Math.max(0, zone.eaveOverhangMeters || 0));
  const x0 = xa - pad, x1 = xb + pad, z0 = za - pad, z1 = zb + pad;
  const y = zone.eaveElevation;
  const dx = x1 - x0, dz = z1 - z0;
  if (![x0,x1,z0,z1,y,dx,dz].every(Number.isFinite) || dx < 0.2 || dz < 0.2) return null;
  const pitch = THREE.MathUtils.degToRad(Math.min(45, Math.max(0, zone.pitchDegrees || 0)));
  const h = Math.tan(pitch) * Math.min(dx,dz) / 2;
  const a: V = [x0,y,z0], b: V = [x1,y,z0], c: V = [x1,y,z1], d: V = [x0,y,z1];
  const triangles: V[][] = [];
  function quad(A: V,B: V,C: V,D: V) { triangles.push([A,B,C],[A,C,D]); }
  const alongZ = dz >= dx;
  if (zone.style === "flat") quad(a,b,c,d);
  else if (zone.style === "shed") {
    const high = Math.tan(pitch) * Math.min(dx,dz);
    if (alongZ) quad(a,[x1,y+high,z0],[x1,y+high,z1],d);
    else quad(a,b,[x1,y+high,z1],[x0,y+high,z1]);
  } else if (zone.style === "gable") {
    if (alongZ) {
      const r0: V = [(x0+x1)/2,y+h,z0], r1: V=[(x0+x1)/2,y+h,z1];
      quad(a,r0,r1,d); quad(r0,b,c,r1);
    } else {
      const r0: V=[x0,y+h,(z0+z1)/2], r1: V=[x1,y+h,(z0+z1)/2];
      quad(a,b,r1,r0); quad(r0,r1,c,d);
    }
  } else {
    if (alongZ) {
      const ridge = Math.max(0,(dz-dx)/2);
      const r0: V=[(x0+x1)/2,y+h,(z0+z1)/2-ridge];
      const r1: V=[(x0+x1)/2,y+h,(z0+z1)/2+ridge];
      triangles.push([a,b,r0],[c,d,r1]);
      quad(b,c,r1,r0); quad(d,a,r0,r1);
    } else {
      const ridge=Math.max(0,(dx-dz)/2);
      const r0: V=[(x0+x1)/2-ridge,y+h,(z0+z1)/2];
      const r1: V=[(x0+x1)/2+ridge,y+h,(z0+z1)/2];
      triangles.push([d,a,r0],[b,c,r1]);
      quad(a,b,r1,r0); quad(c,d,r0,r1);
    }
  }
  const vertices:number[]=[];
  for(const tri of triangles) for(const p of tri) vertices.push(...p);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  return geometry;
}
function RoofSection({zone}: {zone:RoofZone}) {
  const geometry=useMemo(()=>surfaceGeometry(zone),[zone]);
  useEffect(()=>()=>geometry?.dispose(),[geometry]);
  if (!geometry) return null;
  const material=FINISHES[zone.material] || "#585b60";
  return <mesh geometry={geometry} castShadow receiveShadow>
    <meshStandardMaterial side={THREE.DoubleSide} color={material} metalness={zone.material.startsWith("metal")?.38:0} roughness={0.72} />
  </mesh>;
}
export function isMultiRoofPlan(plan: FloorPlan): boolean {
  const p=plan as RoofPlan;
  return p.roofSystemVersion===6 && Array.isArray(p.roofZones) && p.roofZones.length>0;
}
export default function TemplateMultiRoof3D({plan,visible=true}: {plan:FloorPlan; visible?:boolean}) {
  if (!visible || !isMultiRoofPlan(plan)) return null;
  const zones=(plan as RoofPlan).roofZones || [];
  return <group name="techuvo-per-wing-roofs">{zones.map(zone=><RoofSection key={zone.id} zone={zone}/>)}</group>;
}
