import {
  normalizeLightingStudioV45,
  type LightingStudioV45
} from "../lighting/lightingStudioV8016B45";
/** V75 presentation settings live inside siteV74; older projects remain readable. */
export type SiteDisplayModeV75 = 'drafting' | 'presentation' | 'render';
export type SiteTreeCollectionV75 = 'mixed' | 'evergreen' | 'deciduous';
export type SiteTreeAssetSourceV75 = 'procedural' | 'glb';
export type SiteGroundFinishV75 = 'auto' | 'grass' | 'soil' | 'forest-floor';
import type {SkyPresetV772,SkyAssetSourceV772} from '../lighting/skyPolicyV772';
export type SitePadTransitionV752 = 'auto' | 'none' | 'grass' | 'gravel' | 'soil' | 'concrete';
export type SiteVisualSettingsV75 = {
  treeCollection: SiteTreeCollectionV75;
  treeDensity: number; // 0...100; 0=no trees; 100=full preset density
  treeAssetSource: SiteTreeAssetSourceV75;
  groundFinish: SiteGroundFinishV75;
  scannedPbr: boolean;
  boundaryInPresentation: boolean;
  /** V75.2 site-only apron and large-lot scale options; never modify BIM slabs. */
  padTransitionV752?: SitePadTransitionV752;
  padTransitionWidthV752?: number;
  perimeterScaleTreesV752?: boolean;
  cornerMarkersV752?: boolean;
  /** V77.2: saved sky and atmosphere controls; no BIM schema change. */
  skyPresetV772?: SkyPresetV772;
  skyAssetSourceV772?: SkyAssetSourceV772;
  skyHazeV772?: number;
  lightingStudioV45?: LightingStudioV45;
};
export const DEFAULT_SITE_VISUALS_V75: Readonly<SiteVisualSettingsV75> = Object.freeze({
  treeCollection: 'mixed', treeDensity: 65, treeAssetSource: 'procedural',
  groundFinish: 'auto', scannedPbr: true, boundaryInPresentation: true,
  padTransitionV752: 'auto', padTransitionWidthV752: 2.4, perimeterScaleTreesV752: true, cornerMarkersV752: true,
  skyPresetV772:'partly-cloudy', skyAssetSourceV772:'bundled', skyHazeV772:20,
});
export function resolvedSiteVisualsV75(input?: Partial<SiteVisualSettingsV75> | null): SiteVisualSettingsV75 {
  const value=input ?? {};
  return {
    lightingStudioV45:normalizeLightingStudioV45(value.lightingStudioV45),
    treeCollection: value.treeCollection === 'evergreen' || value.treeCollection === 'deciduous' ? value.treeCollection : 'mixed',
    treeDensity: Number.isFinite(value.treeDensity) ? Math.round(Math.max(0,Math.min(100,value.treeDensity!))) : DEFAULT_SITE_VISUALS_V75.treeDensity,
    treeAssetSource: value.treeAssetSource === 'glb' ? 'glb' : 'procedural',
    groundFinish: value.groundFinish === 'grass' || value.groundFinish === 'soil' || value.groundFinish === 'forest-floor' ? value.groundFinish : 'auto',
    scannedPbr: value.scannedPbr !== false,
    boundaryInPresentation: value.boundaryInPresentation !== false,
    padTransitionV752: value.padTransitionV752==='none'||value.padTransitionV752==='grass'||value.padTransitionV752==='gravel'||value.padTransitionV752==='soil'||value.padTransitionV752==='concrete'?value.padTransitionV752:'auto',
    padTransitionWidthV752: Number.isFinite(value.padTransitionWidthV752) ? Math.max(0.5,Math.min(8,value.padTransitionWidthV752!)) : 2.4,
    perimeterScaleTreesV752: value.perimeterScaleTreesV752 !== false,
    cornerMarkersV752: value.cornerMarkersV752 !== false,
    skyPresetV772: value.skyPresetV772==='clear'||value.skyPresetV772==='golden-hour'||value.skyPresetV772==='overcast'?value.skyPresetV772:'partly-cloudy',
    skyAssetSourceV772: value.skyAssetSourceV772==='hdri'?'hdri':'bundled',
    skyHazeV772: Number.isFinite(value.skyHazeV772)?Math.min(100,Math.max(0,value.skyHazeV772!)):20,
  };
}
/** A presentation mode alters only visibility, never project geometry or Rapier physics. */
export function siteDisplayFlagsV75(mode: SiteDisplayModeV75, boundaryEnabled: boolean, boundaryInPresentation = true) {
  return {
    grid: mode === 'drafting',
    boundary: boundaryEnabled && (mode === 'drafting' || (mode === 'presentation' && boundaryInPresentation)),
    helpers: mode === 'drafting',
  };
}
