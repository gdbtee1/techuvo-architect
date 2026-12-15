/** Targeted visual tuning; preserves physical UV size for masonry, wood and untagged scans. */
export function decorativeDetailRepeatV46(finish: string): number {
  const key = finish.trim().toLowerCase();
  if (key === 'concrete') return 1.65; // sampled decorative concrete is too coarse on large walls
  if (/(?:wallpaper|pattern|carpet|rug|textile|woven|tapestry|fabric)/.test(key)) return 1.8;
  if (/(?:brick[-_ ]?floor)/.test(key)) return 1.35;
  return 1;
}
/** Weaken high-contrast micro-normal relief on strongly patterned finishes. */
export function normalReliefFactorV46(finish: string): number {
  return decorativeDetailRepeatV46(finish) > 1 ? 0.72 : 1;
}
export type WallSegmentV46 = { start: { x:number; y:number }; end: { x:number; y:number } };
export type RoofShadowPlanV46 = {
  walls?: WallSegmentV46[];
  levels?: Array<{ walls:WallSegmentV46[]; elevation:number; height:number }>;
};
export type SunFrustumV46 = {
  centerX:number; centerY:number; centerZ:number;
  extent:number; far:number; wallCount:number;
};
/**
 * Position the outdoor sun relative to all levels, not terrain's fixed 1200m extent.
 * A real directional light shadow map only covers geometry within its shadow camera.
 */
export function sunShadowFrustumV46(plan:RoofShadowPlanV46): SunFrustumV46 {
  const levels=plan.levels?.length ? plan.levels : [];
  const walls=levels.length ? [...(plan.walls??[]),...levels.flatMap(l=>l.walls)] : (plan.walls??[]);
  const coords=walls.flatMap(w=>[w.start,w.end])
    .filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  const xs=coords.map(p=>p.x),zs=coords.map(p=>p.y);
  const minX=xs.length?Math.min(...xs): -8, maxX=xs.length?Math.max(...xs):8;
  const minZ=zs.length?Math.min(...zs): -8, maxZ=zs.length?Math.max(...zs):8;
  const width=Math.max(1,maxX-minX),depth=Math.max(1,maxZ-minZ);
  const top=levels.length?Math.max(...levels.map(l=>l.elevation+l.height)):2.7;
  const ground=levels.length?Math.min(...levels.map(l=>l.elevation)):0;
  // Diagonal half-span plus margin: retains full walls after arbitrary rotation.
  const extent=Math.max(18,Math.hypot(width,depth)*.5+12);
  return { centerX:(minX+maxX)*.5,centerY:(ground+top)*.5,centerZ:(minZ+maxZ)*.5,
    extent,far:Math.max(180,Math.min(1000,extent*4)),wallCount:walls.length };
}
