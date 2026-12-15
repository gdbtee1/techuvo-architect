/** V77.2: lightweight, deterministic sky policy.  No scene or BIM side effects. */
export type SkyPresetV772 = 'clear'|'partly-cloudy'|'golden-hour'|'overcast';
export type SkyAssetSourceV772 = 'bundled'|'hdri';
export type SiteBiomeV772 = 'pasture'|'woodland'|'farm'|'suburban'|'studio';
export type SkyLightingV772 = {
  sunX:number; sunY:number;sunZ:number;sunIntensity:number;sunColor:string;
  hemisphereSky:string;hemisphereGround:string;hemisphereStrength:number;
  horizonColor:string;
};
const SETTINGS:Record<SkyPresetV772,SkyLightingV772> = {
  clear: {sunX:35,sunY:55,sunZ:-25,sunIntensity:2.55,sunColor:'#ffefd6',
    hemisphereSky:'#c1d9fa',hemisphereGround:'#9a9184',hemisphereStrength:.75,horizonColor:'#c8dce8'},
  'partly-cloudy': {sunX:35,sunY:55,sunZ:-25,sunIntensity:2.25,sunColor:'#fff2de',
    hemisphereSky:'#d5e1ee',hemisphereGround:'#978e81',hemisphereStrength:.70,horizonColor:'#cbd8df'},
  'golden-hour': {sunX:50,sunY:20,sunZ:-25,sunIntensity:1.75,sunColor:'#ffbc83',
    hemisphereSky:'#e5c7b1',hemisphereGround:'#958475',hemisphereStrength:.62,horizonColor:'#e7bc99'},
  overcast: {sunX:25,sunY:55,sunZ:-25,sunIntensity:.60,sunColor:'#f3f5f6',
    hemisphereSky:'#dde1e7',hemisphereGround:'#b2aaa2',hemisphereStrength:1.05,horizonColor:'#ccd3d8'},
};
export function skyLightingV772(key:SkyPresetV772 = 'partly-cloudy'):SkyLightingV772 {
  return SETTINGS[key] ?? SETTINGS['partly-cloudy'];
}
export function fogDensityV772(biome:SiteBiomeV772,haze:number):number {
  if(biome==='studio') return 0;
  const normalized=Number.isFinite(haze)?Math.min(100,Math.max(0,haze)):20;
  const biomeFactor=biome==='woodland'?1.2:biome==='suburban'?0.65:biome==='farm'?0.7:1;
  return Math.min(.0025,.00042*biomeFactor*(0.25+normalized/55));
}
export function skyLocalAssetV772(preset:SkyPresetV772,source:SkyAssetSourceV772):string {
  const safe:SkyPresetV772 = Object.prototype.hasOwnProperty.call(SETTINGS,preset) ? preset:'partly-cloudy';
  return `assets/site/skies-v772/${safe}.${source==='hdri'?'hdr':'jpg'}`;
}
