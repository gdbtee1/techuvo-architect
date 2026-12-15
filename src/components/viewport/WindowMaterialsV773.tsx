/**
 * V77.3 shared architectural glass and frame appearances.
 * Context tracks the existing V77 quality preset without changing plan data.
 * All window types (active/secondary/custom polygon) share these components.
 */
import { createContext, useContext, type ReactNode } from 'react';
import * as THREE from 'three';
import type { VisualProfileIdV77 } from '../../engine/lighting/visualQualityV77';
import {
  glassMaterialPolicyV773,frameMaterialPolicyV773,
  type GlazingV773,type WindowTrimV773,
} from '../../engine/lighting/windowMaterialsV773';

const GlassProfileContextV773=createContext<VisualProfileIdV77>('drafting');

export function GlassQualityProviderV773({profile,children}:{
  profile:VisualProfileIdV77;children:ReactNode;
}){
  return <GlassProfileContextV773.Provider value={profile}>{children}</GlassProfileContextV773.Provider>;
}

export function WindowGlassMaterialV773({glazing}:{glazing?:GlazingV773}){
  const profile=useContext(GlassProfileContextV773);
  const material=glassMaterialPolicyV773(glazing,profile);
  return <meshPhysicalMaterial
    color={material.color}
    roughness={material.roughness}
    metalness={material.metalness}
    transparent={material.transparent}
    opacity={material.opacity}
    transmission={material.transmission}
    thickness={material.thickness}
    ior={material.ior}
    envMapIntensity={material.envMapIntensity}
    depthWrite={material.depthWrite}
    side={THREE.DoubleSide}
  />;
}

export function WindowFrameMaterialV773({finish}:{finish?:WindowTrimV773}){
  const material=frameMaterialPolicyV773(finish);
  return <meshStandardMaterial
    color={material.color}
    roughness={material.roughness}
    metalness={material.metalness}
  />;
}
