import {resolvedSiteVisualsV75} from './siteVisualsV75';
/** Techuvo V74: persisted site model. Coordinates are meters; plan x/y maps to world x/z. */
export const SQ_METERS_PER_ACRE = 4046.8564224;
export type SitePresetV74 = 'pasture' | 'woodland' | 'farm' | 'suburban' | 'studio';
export type SiteEdgeV74 = 'north' | 'south' | 'east' | 'west';
export type PlanPointV74 = { x: number; y: number };
export type PlanWallV74 = { start: PlanPointV74; end: PlanPointV74 };
export type BuildingPlacementV74 = { x: number; z: number; rotationY: number };

/** Coordinates of site center are world-space, independent of the building transform. */
export type SiteConfigV74 = {
  schemaVersion: 1;
  preset: SitePresetV74;
  acreage: number;
  aspectRatio: number; // width / depth, preserves acreage
  center: { x: number; z: number };
  terrainY: number;
  building: BuildingPlacementV74;
  frontEdge: SiteEdgeV74;
  seed: number;
  boundaryVisible: boolean;
  sceneryQuality: 'low' | 'medium' | 'high';
  /** V75: optional backward-compatible visual settings, stored with the project. */
  visualsV75?: import('./siteVisualsV75').SiteVisualSettingsV75;
};

export type SiteDimensionsV74 = { width: number; depth: number; areaSqMeters: number };
const finite = (n: number): boolean => Number.isFinite(n);
export function siteDimensionsV74(acreage: number, aspectRatio = 1): SiteDimensionsV74 {
  if (!finite(acreage) || acreage <= 0 || !finite(aspectRatio) || aspectRatio <= 0) {
    throw new Error('Acreage and aspect ratio must be finite positive numbers.');
  }
  const areaSqMeters = acreage * SQ_METERS_PER_ACRE;
  return { width: Math.sqrt(areaSqMeters * aspectRatio), depth: Math.sqrt(areaSqMeters / aspectRatio), areaSqMeters };
}
export function defaultSiteV74(walls: PlanWallV74[] = []): SiteConfigV74 {
  const p = walls.flatMap(w => [w.start, w.end]).filter(v => finite(v.x) && finite(v.y));
  const xs = p.map(v => v.x), zs = p.map(v => v.y);
  const center = p.length ? { x: (Math.min(...xs)+Math.max(...xs))/2, z: (Math.min(...zs)+Math.max(...zs))/2 } : { x: 0, z: 0 };
  // Preserve a 1-acre minimum for residential drafts, but auto-fit larger existing
  // plans (e.g. industrial facilities) rather than silently placing them outside the lot.
  const minWidth = p.length ? Math.max(20, Math.max(...xs)-Math.min(...xs)+12) : 20;
  const minDepth = p.length ? Math.max(20, Math.max(...zs)-Math.min(...zs)+12) : 20;
  const aspectRatio = Math.max(0.1, Math.min(10, minWidth/minDepth));
  const acreage = Math.max(1, Math.ceil((minWidth*minDepth/SQ_METERS_PER_ACRE)*4)/4);
  return {
    schemaVersion: 1, preset: 'studio', acreage, aspectRatio, center,
    terrainY: -0.09, building: { x: 0, z: 0, rotationY: 0 }, frontEdge: 'south',
    seed: 14729, boundaryVisible: true, sceneryQuality: 'medium',
  };
}
export function rotateTranslateSitePointV74(p: PlanPointV74, placement: BuildingPlacementV74) {
  const c = Math.cos(placement.rotationY), s = Math.sin(placement.rotationY);
  return { x: p.x * c + p.y * s + placement.x, z: -p.x * s + p.y * c + placement.z };
}
export type PlacementReviewV74 = { valid: boolean; outsidePoints: number; marginMeters: number };
export function reviewSitePlacementV74(walls: PlanWallV74[], site: SiteConfigV74, marginMeters = 0): PlacementReviewV74 {
  const { width, depth } = siteDimensionsV74(site.acreage, site.aspectRatio);
  if (!finite(marginMeters) || marginMeters < 0) throw new Error('Invalid setback.');
  if (width <= marginMeters * 2 || depth <= marginMeters * 2) return { valid: false, outsidePoints: walls.length * 2, marginMeters };
  let outsidePoints = 0;
  for (const wall of walls) {
    for (const raw of [wall.start, wall.end]) {
      if (!finite(raw.x) || !finite(raw.y)) { outsidePoints++; continue; }
      const p = rotateTranslateSitePointV74(raw, site.building);
      if (Math.abs(p.x - site.center.x) > width / 2 - marginMeters + 1e-8 ||
          Math.abs(p.z - site.center.z) > depth / 2 - marginMeters + 1e-8) outsidePoints++;
    }
  }
  return { valid: outsidePoints === 0, outsidePoints, marginMeters };
}
export function clampSiteQualityV74(site: SiteConfigV74): SiteConfigV74 {
  const acreage = Math.min(1000, Math.max(0.01, Number.isFinite(site.acreage) ? site.acreage : 1));
  const aspectRatio = Math.min(10, Math.max(0.1, Number.isFinite(site.aspectRatio) ? site.aspectRatio : 1));
  const quality = site.sceneryQuality === 'high' || site.sceneryQuality === 'medium' ? site.sceneryQuality : 'low';
  return { ...site, acreage, aspectRatio, sceneryQuality: quality,
    visualsV75: site.visualsV75 ? resolvedSiteVisualsV75(site.visualsV75) : undefined };
}

/** Footprint reference shared by the site renderer and validated store actions.
 * Canonical level geometry stays in local plan coordinates, never gets mutated here.
 */
export function sitePlanWallsV74(plan: {
  walls: PlanWallV74[];
  levels?: Array<{ walls: PlanWallV74[] }>;
  roof?: { footprint?: PlanPointV74[] };
}): PlanWallV74[] {
  const all = [...plan.walls, ...(plan.levels ?? []).flatMap(level => level.walls ?? [])];
  const roof = plan.roof?.footprint ?? [];
  if (roof.length >= 3) for (let i = 0; i < roof.length; i++) {
    all.push({ start: roof[i], end: roof[(i + 1) % roof.length] });
  }
  return all;
}
export type GroundExclusionV74 = {minX:number;maxX:number;minZ:number;maxZ:number};
/** Conservative foundation exclusion: no turf or terrain beneath authored ground/roof extents.
 * Building outline polygons and landscape inside courtyards are for a later topology phase.
 */
export function groundExclusionV74(walls: PlanWallV74[], placement: BuildingPlacementV74, margin=0.45): GroundExclusionV74 | null {
  const points = walls.flatMap(w => [w.start,w.end]).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y))
    .map(p => rotateTranslateSitePointV74(p,placement));
  if (!points.length) return null;
  return {minX:Math.min(...points.map(p=>p.x))-margin,maxX:Math.max(...points.map(p=>p.x))+margin,
    minZ:Math.min(...points.map(p=>p.z))-margin,maxZ:Math.max(...points.map(p=>p.z))+margin};
}

export type SiteGroundPatchV74 = {x:number;z:number;w:number;d:number};
/** Four non-overlapping strips. The same exclusion governs the visible pad
 * and the exterior Rapier surface, so the outside ground cannot fill stair holes.
 */
export function siteGroundPatchesV74(site:SiteConfigV74,walls:PlanWallV74[]):SiteGroundPatchV74[] {
  const {width,depth}=siteDimensionsV74(site.acreage,site.aspectRatio);
  const house=groundExclusionV74(walls,site.building);
  if(!house)return [{x:site.center.x,z:site.center.z,w:width,d:depth}];
  const L=site.center.x-width/2,R=site.center.x+width/2;
  const B=site.center.z-depth/2,T=site.center.z+depth/2;
  const x1=Math.max(L+0.10,Math.min(R-0.10,house.minX));
  const x2=Math.max(L+0.10,Math.min(R-0.10,house.maxX));
  const z1=Math.max(B+0.10,Math.min(T-0.10,house.minZ));
  const z2=Math.max(B+0.10,Math.min(T-0.10,house.maxZ));
  if(x1>=x2||z1>=z2)return [{x:site.center.x,z:site.center.z,w:width,d:depth}];
  const patches:SiteGroundPatchV74[]=[];
  const add=(l:number,r:number,b:number,t:number)=>{
    if(r-l>0.12&&t-b>0.12)patches.push({x:(l+r)/2,z:(b+t)/2,w:r-l,d:t-b});
  };
  add(L,x1,B,T);add(x2,R,B,T);
  add(x1,x2,B,z1);add(x1,x2,z2,T);
  return patches;
}
