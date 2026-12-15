/**
 * V77.1: One viewport-quality policy used across Modeling, Render and Explore.
 * Geometry, construction physics, site ownership and project history are unchanged.
 */
import type { SiteDisplayModeV75 } from '../site/siteVisualsV75';

export type VisualProfileIdV77 = 'drafting' | 'presentation' | 'render' | 'explore-balanced' | 'explore-cinematic';
export type AoTierV77 = 'preview' | 'final';
export interface VisualQualityV77 {
  id: VisualProfileIdV77;
  realistic: boolean;
  interiorLights: boolean;
  reflections: boolean;
  ambientOcclusion: boolean;
  aoTier: AoTierV77;
  exposure: number;
  shadowMapSize: number;
}

const PROFILES: Readonly<Record<VisualProfileIdV77, Readonly<VisualQualityV77>>> = {
  drafting: {id:'drafting', realistic:false, interiorLights:false, reflections:false,
    ambientOcclusion:false, aoTier:'preview', exposure:1.0, shadowMapSize:1024},
  presentation: {id:'presentation', realistic:true, interiorLights:false, reflections:true,
    ambientOcclusion:true, aoTier:'preview', exposure:1.05, shadowMapSize:2048},
  render: {id:'render', realistic:true, interiorLights:false, reflections:true,
    ambientOcclusion:true, aoTier:'final', exposure:1.1, shadowMapSize:2048},
  'explore-balanced': {id:'explore-balanced', realistic:true, interiorLights:true, reflections:true,
    ambientOcclusion:false, aoTier:'preview', exposure:1.1, shadowMapSize:2048},
  'explore-cinematic': {id:'explore-cinematic', realistic:true, interiorLights:true, reflections:true,
    ambientOcclusion:true, aoTier:'final', exposure:1.1, shadowMapSize:2048},
};

export function resolveVisualQualityV77(
  explore:boolean, displayMode:SiteDisplayModeV75, exploreLighting:'balanced'|'cinematic'
): Readonly<VisualQualityV77> {
  if (explore) return PROFILES[exploreLighting === 'cinematic' ? 'explore-cinematic' : 'explore-balanced'];
  if (displayMode === 'render') return PROFILES.render;
  if (displayMode === 'drafting') return PROFILES.drafting;
  return PROFILES.presentation;
}
