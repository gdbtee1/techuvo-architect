/** Replaceable commercial-safe asset slots. V75 does NOT bundle third-party models.
 * Users can supply vetted, licensed GLBs at these paths under /public.
 * Coordinates are meters; tree base should be at ground level after normalization.
 */
export type TreeAssetV75 = { id: string; label: string; relativeUrl: string; heightMeters: number; species: 'pine'|'oak'|'birch' };
export const TREE_ASSETS_V75: readonly TreeAssetV75[] = [
  {id:'pine-v75',label:'Tall pine',relativeUrl:'assets/site/trees/pine.glb',heightMeters:11,species:'pine'},
  {id:'oak-v75',label:'Mature oak',relativeUrl:'assets/site/trees/oak.glb',heightMeters:12,species:'oak'},
  {id:'birch-v75',label:'Silver birch',relativeUrl:'assets/site/trees/birch.glb',heightMeters:10,species:'birch'},
] as const;
export type GroundTextureSetV75 = {id:string;color:string;normal?:string;roughness?:string;tileMeters:number};
/** Grass paths are already used by Techuvo's earlier scanned-PBR engine.
 * Other slots intentionally require a real license-checked texture set to be placed on disk.
 */
export const GROUND_TEXTURES_V75: Record<'grass'|'soil'|'forest-floor',GroundTextureSetV75> = {
  grass: {id:'grass',color:'materials/scanned/grass/color.jpg',normal:'materials/scanned/grass/normal.jpg',roughness:'materials/scanned/grass/roughness.jpg',tileMeters:3},
  soil: {id:'soil',color:'assets/site/materials/soil/color.jpg',normal:'assets/site/materials/soil/normal.jpg',roughness:'assets/site/materials/soil/roughness.jpg',tileMeters:3},
  'forest-floor': {id:'forest-floor',color:'assets/site/materials/forest-floor/color.jpg',normal:'assets/site/materials/forest-floor/normal.jpg',roughness:'assets/site/materials/forest-floor/roughness.jpg',tileMeters:3},
};
export function siteAssetUrlV75(relativeUrl:string,baseUrl:string):string {
  if (!/^[a-zA-Z0-9_./-]+$/.test(relativeUrl)||relativeUrl.startsWith('/')||relativeUrl.split('/').includes('..')) throw new Error('Invalid site asset path');
  return `${baseUrl.replace(/\/?$/,'/')}${relativeUrl}`;
}
