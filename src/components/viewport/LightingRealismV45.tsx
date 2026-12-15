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
  return <group name="Techuvo interior lights">
    {lights.map(light=><pointLight key={light.id}
      position={[light.x,light.y,light.z]} color="#ffedd5"
      intensity={light.intensity} distance={light.range} decay={2} castShadow={false}/>) }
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
  useEffect(()=>{
    if(!enabled) return;
    // Allocate render targets after commit, not during React render/StrictMode replay.
    const composer=new EffectComposer(gl);
    composer.addPass(new RenderPass(scene,camera));
    const ao=new SSAOPass(scene,camera,Math.max(1,size.width),Math.max(1,size.height));
    configureAoPassV775(ao,tierV77);
    composer.addPass(ao);
    composer.addPass(new OutputPass());
    composer.setPixelRatio(Math.min(tierV77==='preview'?1:1.25,gl.getPixelRatio()));
    composer.setSize(size.width,size.height);
    composerRef.current=composer;
    return ()=>{
      composerRef.current=null;
      ao.dispose();composer.dispose();
    };
  },[enabled,tierV77,gl,scene,camera,size.width,size.height]);
  // A positive render priority disables R3F's automatic render only when AO is enabled.
  useFrame((_state,delta)=>{
    if(!enabled)return;
    if(composerRef.current)composerRef.current.render(delta);
    else gl.render(scene,camera);
  },enabled?1:0);
  return null;
}
