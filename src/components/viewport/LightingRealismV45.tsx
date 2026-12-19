import {resolveLightingStudioV45}
  from "../../engine/lighting/lightingStudioV8016B45";
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { FloorPlan } from '../../types/architecture';
import { buildRoomLightingV45 } from '../../engine/lighting/roomLightingV45';
import {configureAoPassV775} from '../../engine/lighting/aoPolicyV775';

export type LightingQualityV45 = 'balanced' | 'cinematic';

export function RoomLightingV45({plan, enabled}:{plan:FloorPlan;enabled:boolean}) {
  const lights=useMemo(()=>enabled?buildRoomLightingV45(plan,14):[],[enabled,plan]);

  // TECHUVO_LIGHTING_STUDIO_V8016B45
  const lightingV45 = resolveLightingStudioV45(
    plan.siteV74?.visualsV75?.lightingStudioV45
  );

  const roomPowerV23 = lightingV45.roomPower;
  const balanceAuditV23 = lightingV45.balancedRoomColor;

  return <group name="Techuvo interior lights">
    {lights.map(light=><pointLight key={light.id}
      position={[light.x,light.y,light.z]} color={balanceAuditV23 ? "#fff7ed" : "#ffedd5"}
      intensity={light.intensity * roomPowerV23} distance={light.range} decay={2} castShadow={false}/>) }
  </group>;
}

/** Subtle studio reflections on PBR materials. No external network HDRI needed. */
export function PbrReflectionProbeV45({enabled}:{enabled:boolean}) {
  const {gl,scene}=useThree();
  useEffect(()=>{
    if(!enabled) return;
    const env=new RoomEnvironment();
    const generator=new THREE.PMREMGenerator(gl);
    const target=generator.fromScene(env,0.04);
    const previous=scene.environment;
    const previousIntensity=scene.environmentIntensity;
    scene.environment=target.texture;
    scene.environmentIntensity=.32;
    return ()=>{
      scene.environment=previous;
      scene.environmentIntensity=previousIntensity;
      target.dispose();generator.dispose();env.dispose();
    };
  },[enabled,gl,scene]);
  return null;
}

/** Cinema option: scene depth/contact shadows, owned by R3F's render loop. */
export function AmbientOcclusionV45({enabled,tierV77='final'}:{enabled:boolean;tierV77?:'preview'|'final'}) {
  const {gl,scene,camera,size}=useThree();
  const composerRef=useRef<EffectComposer|null>(null);

  // TECHUVO_AO_RESOLUTION_SYNC_V8016B32
  const aoResolutionRefV32 = useRef(-1);

  useEffect(()=>{
    if(!enabled) return;
    // Allocate render targets after commit, not during React render/StrictMode replay.
    const composer=new EffectComposer(gl);
    composer.addPass(new RenderPass(scene,camera));
    const ao=new SSAOPass(scene,camera,Math.max(1,size.width),Math.max(1,size.height));
    configureAoPassV775(ao,tierV77);

    // TECHUVO_CONTACT_OCCLUSION_V8016B28
    const contactParams = new URLSearchParams(
      window.location.search
    );

    const contactMode =
      contactParams.get("contactAudit") === "precision";

    if (contactMode) {
      const radius = Number(
        contactParams.get("contactRadius") ?? "1.2"
      );

      ao.kernelRadius = Number.isFinite(radius)
        ? Math.max(0.2, Math.min(5, radius))
        : 1.2;

      ao.minDistance = 0.0005;
      ao.maxDistance = 0.025;

      if (contactParams.get("contactView") === "ao") {
        ao.output = SSAOPass.OUTPUT.Blur;
      }
    }
    composer.addPass(ao);
    composer.addPass(new OutputPass());
    composer.setPixelRatio(
      contactMode
        ? Math.min(2, gl.getPixelRatio())
        : Math.min(
            tierV77==='preview' ? 1 : 1.25,
            gl.getPixelRatio()
          )
    );
    composer.setSize(size.width,size.height);
    composerRef.current=composer;
    aoResolutionRefV32.current = -1;
    return ()=>{
      composerRef.current=null;
      ao.dispose();composer.dispose();
    };
  },[enabled,tierV77,gl,scene,camera,size.width,size.height]);
  // A positive render priority disables R3F's automatic render only when AO is enabled.
  useFrame((_state,delta)=>{
    if(!enabled)return;
    if(composerRef.current) {
      const composer = composerRef.current;

      const precision =
        new URLSearchParams(window.location.search)
          .get("contactAudit") === "precision";

      const cap = precision
        ? 2
        : tierV77 === "preview" ? 1 : 1.25;

      const ratio = Math.min(cap, gl.getPixelRatio());

      if (
        Math.abs(aoResolutionRefV32.current-ratio) > 0.001
      ) {
        composer.setPixelRatio(ratio);
        aoResolutionRefV32.current = ratio;
      }

      composer.render(delta);
    }
    else gl.render(scene,camera);
  },enabled?1:0);
  return null;
}
