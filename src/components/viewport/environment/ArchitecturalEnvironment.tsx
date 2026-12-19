import {resolveLightingStudioV45}
  from "../../../engine/lighting/lightingStudioV8016B45";
import {skyLightingV772, type SkyPresetV772} from '../../../engine/lighting/skyPolicyV772';
import type {SiteDisplayModeV75} from '../../../engine/site/siteVisualsV75';
// TECHUVO_INTERIOR_REALISM_V45
import { useMemo, useEffect, useRef } from "react";
import * as THREE from "three";
import { SoftShadows } from "@react-three/drei";
import type { FloorPlan } from "../../../types/architecture";
import {sunShadowFrustumV46} from "../../../engine/lighting/interiorFinishV46";

interface ArchitecturalEnvironmentProps {
  plan: FloorPlan;
  modeling?: boolean;
  realistic?: boolean;
  displayModeV75?: SiteDisplayModeV75;
  shadowMapSizeV77?: number;
  skyPresetV772?: SkyPresetV772;
}

export default function ArchitecturalEnvironment({
  plan,
  modeling = false,
  realistic = false,
  displayModeV75 = 'presentation',
  shadowMapSizeV77 = 2048,
  skyPresetV772 = 'partly-cloudy',
}: ArchitecturalEnvironmentProps) {
  const bounds = useMemo(() => {
    const points = plan.walls.flatMap(w => [w.start,w.end]);
    return { x: points.length ? (Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))/2 : 0,
      z: points.length ? (Math.min(...points.map(p=>p.y))+Math.max(...points.map(p=>p.y)))/2 : 0 };
  },[plan.walls]);

  const sunRig=useMemo(()=>sunShadowFrustumV46(plan),[plan]);
  const daylightV772=skyLightingV772(skyPresetV772);

    // TECHUVO_LIGHTING_STUDIO_V8016B45
    const lightingV45 = resolveLightingStudioV45(
      plan.siteV74?.visualsV75?.lightingStudioV45
    );

    const diffuseFillV22 = lightingV45.diffuseFill;
    const diffuseAuditV22 = diffuseFillV22 > 0;
    const neutralLightingAudit = lightingV45.neutral;

    const auditColor = (color: string): string =>
      neutralLightingAudit ? "#ffffff" : color;

  const sunLightRef=useRef<THREE.DirectionalLight>(null);
  useEffect(()=>{
    if(!realistic || !sunLightRef.current)return;
    sunLightRef.current.shadow.camera.updateProjectionMatrix();
    sunLightRef.current.shadow.needsUpdate=true;
  },[realistic,sunRig.extent,sunRig.far]);
  // The sun target must be in the Three scene to update its world matrix.
  const sunTarget=useMemo(()=>{
    const t=new THREE.Object3D();
    t.position.set(sunRig.centerX,sunRig.centerY,sunRig.centerZ);
    return t;
  },[sunRig.centerX,sunRig.centerY,sunRig.centerZ]);

  return (
    <>
      {/* V74 site context owns the only ground, background and fog.
          Keep the established V45 lighting rig and drafting grid unchanged. */}
      <SoftShadows size={18} samples={12} focus={0} />

      {diffuseAuditV22 && (
        <ambientLight
          color="#fffaf4"
          intensity={diffuseFillV22}
        />
      )}

      {modeling && displayModeV75 === 'drafting' && <gridHelper args={[400, 200, "#695959", "#515151"]} position={[bounds.x, -0.071, bounds.z]} />}

      {/* V45: less uniform bounce so corners and PBR normals retain depth.
          Keep legacy fill in the Modeling workspace to avoid altering CAD selection. */}
      <hemisphereLight args={realistic ? [auditColor(daylightV772.hemisphereSky), auditColor(daylightV772.hemisphereGround), daylightV772.hemisphereStrength] : [auditColor("#F2F6FF"), auditColor("#B9B6AA"), 1.9]} />
      <ambientLight color={auditColor(realistic ? daylightV772.hemisphereSky : "#EAF2FF")} intensity={realistic ? .055 : .23} />
      <directionalLight
        position={[-22, 28, 36]}
        intensity={realistic ? .25 : .52}
        color={auditColor("#DCE9FF")}
      />

      {realistic && <primitive object={sunTarget} />}
      <directionalLight
        ref={sunLightRef}
        target={realistic ? sunTarget : undefined}
        position={realistic ? [sunRig.centerX+daylightV772.sunX, sunRig.centerY+daylightV772.sunY, sunRig.centerZ+daylightV772.sunZ] : [35,55,-25]}
        intensity={realistic
          ? daylightV772.sunIntensity * lightingV45.sunPower
          : 2.1}
        color={auditColor(realistic ? daylightV772.sunColor : "#FFF4E6")}
        castShadow
        shadow-mapSize-width={shadowMapSizeV77}
        shadow-radius={3}
        shadow-mapSize-height={shadowMapSizeV77}
        shadow-camera-left={realistic ? -sunRig.extent : -45}
        shadow-camera-right={realistic ? sunRig.extent : 45}
        shadow-camera-top={realistic ? sunRig.extent : 45}
        shadow-camera-bottom={realistic ? -sunRig.extent : -45}
        shadow-camera-near={0.5}
        shadow-camera-far={realistic ? sunRig.far : 180}
        shadow-bias={-0.0003}
        shadow-normalBias={0.035}
      />


    </>
  );
}
