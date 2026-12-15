/**
 * V77.3 architectural glazing policy. All active, inactive and shaped windows
 * use these same finish definitions; never duplicate material constants.
 *
 * Rendering policy only: opening topology, wall cutouts, colliders, trim and
 * project data remain owned by their existing construction systems.
 */
import type { Opening } from '../../types/architecture';
import type { VisualProfileIdV77 } from './visualQualityV77';

export type GlazingV773 = NonNullable<Opening['glazing']>;
export type WindowTrimV773 = NonNullable<Opening['trimFinish']>;

export type GlassMaterialPolicyV773 = Readonly<{
  color: string;
  roughness: number;
  metalness: 0;
  transparent: boolean;
  opacity: number;
  transmission: number;
  thickness: number;
  ior: number;
  envMapIntensity: number;
  depthWrite: boolean;
}>;
export type FrameMaterialPolicyV773 = Readonly<{
  color: string;
  roughness: number;
  metalness: number;
}>;

const GLASS_COLORS: Record<GlazingV773, string> = {
  clear: '#d8e8ee',
  smoked: '#53646c',
  frosted: '#d4e2e5',
};
const TRIM: Record<WindowTrimV773, FrameMaterialPolicyV773> = {
  white: {color:'#e5e7e8',roughness:0.56,metalness:0.06},
  oak: {color:'#b38b5a',roughness:0.66,metalness:0},
  charcoal: {color:'#29353d',roughness:0.37,metalness:0.46},
  bronze: {color:'#82684b',roughness:0.35,metalness:0.55},
};

export function frameMaterialPolicyV773(trim:WindowTrimV773='white'): FrameMaterialPolicyV773 {
  return TRIM[trim] ?? TRIM.white;
}

/**
 * Transmission uses an additional refraction pass. Restrict it to Render and
 * Cinematic Explore; regular Presentation uses cheaper environment reflections.
 * Frosted always stays diffuse rather than becoming clear in final renders.
 */
export function glassMaterialPolicyV773(
  glazing:GlazingV773='clear',
  profile:VisualProfileIdV77='drafting'
): GlassMaterialPolicyV773 {
  const kind=Object.prototype.hasOwnProperty.call(GLASS_COLORS,glazing)?glazing:'clear';
  const cinematic=profile==='render'||profile==='explore-cinematic';
  const realistic=profile!=='drafting';
  if(kind==='frosted')return {
    color:GLASS_COLORS.frosted, roughness:0.78,metalness:0,
    transparent:true,opacity:0.88,transmission:0,thickness:0,ior:1.5,
    envMapIntensity:realistic?0.6:0.2,depthWrite:false,
  };
  if(!realistic)return {
    color:GLASS_COLORS[kind], roughness:kind==='smoked'?0.2:0.15,metalness:0,
    transparent:true,opacity:kind==='smoked'?0.72:0.4,transmission:0,
    thickness:0,ior:1.5,envMapIntensity:0.2,depthWrite:false,
  };
  if(!cinematic)return {
    color:GLASS_COLORS[kind],roughness:kind==='smoked'?0.17:0.11,metalness:0,
    transparent:true,opacity:kind==='smoked'?0.67:0.42,transmission:0,
    thickness:0,ior:1.5,envMapIntensity:1.25,depthWrite:false,
  };
  return {
    color:GLASS_COLORS[kind],roughness:kind==='smoked'?0.19:0.08,metalness:0,
    transparent:false,opacity:1,transmission:kind==='smoked'?0.4:0.82,
    thickness:0.012,ior:1.5,envMapIntensity:1.35,depthWrite:true,
  };
}
