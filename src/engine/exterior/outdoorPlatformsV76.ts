/** V76.1 exterior platforms are independent from all interior/structural floor slabs. */
import type { Wall } from '../../types/architecture';
export type ExteriorKindV76='porch'|'patio'|'deck'|'driveway'|'walkway';
export type ExteriorMaterialV76='wood'|'stone-pavers'|'concrete'|'gravel'|'asphalt'|'brick-pavers';
export type ExteriorSideV76='north'|'south'|'east'|'west';
export interface OutdoorPlatformV76 {
  id:string;
  name:string;
  bounds:[[number,number],[number,number]]; // world X,Z; min/min then max/max
  elevation:number; // top-facing reference datum, metres (legacy compatibility)
  covered:boolean;
  columns:boolean;
  material:string; // keep legacy material names untouched
  kind?:ExteriorKindV76;
  thickness?:number;
  /** New user-authored platforms only. Older template slabs are NEVER migrated automatically. */
  authoredV76?:true;
  /** Which parcel-side preset generated the original placement. Geometry remains world coordinates. */
  placedOnSideV76?:ExteriorSideV76;
}
export type NewPlatformDraftV76={kind:ExteriorKindV76;side:ExteriorSideV76;width:number;depth:number;offset:number;elevation:number;material:ExteriorMaterialV76;covered:boolean;columns:boolean};
export const EXTERIOR_KINDS_V76:readonly ExteriorKindV76[]=['porch','patio','deck','driveway','walkway'];
export const EXTERIOR_MATERIALS_V76:readonly ExteriorMaterialV76[]=['wood','stone-pavers','concrete','gravel','asphalt','brick-pavers'];
const near=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
export function validPlatformV76(value:OutdoorPlatformV76):string[] {
  const issues:string[]=[];
  if(!value.id||value.id.length>160)issues.push('Invalid platform ID');
  if(!value.name||value.name.trim().length>120)issues.push('Name must contain 1–120 characters');
  if(!Array.isArray(value.bounds)||value.bounds.length!==2||value.bounds.some(v=>!Array.isArray(v)||v.length!==2)){
    issues.push('Invalid X/Z bounds');return issues;
  }
  const [[x0,z0],[x1,z1]]=value.bounds;
  if(![x0,z0,x1,z1].every(v=>near(v,-5000,5000)))issues.push('Position is outside safe design coordinates');
  if(!near(x1-x0,value.authoredV76?0.5:0.2,80)||!near(z1-z0,value.authoredV76?0.5:0.2,80))issues.push('Width/depth must be 0.5–80 metres');
  if(!near(value.elevation,-2,60))issues.push('Elevation must be between -2 and 60 metres');
  if(!near(value.thickness??0.11,0.08,1))issues.push('Thickness must be 0.08–1 metres');
  if(typeof value.material!=='string'||value.material.length>90)issues.push('Invalid material');
  if(value.kind&&!EXTERIOR_KINDS_V76.includes(value.kind))issues.push('Invalid exterior platform type');
  if(value.kind==='driveway'||value.kind==='walkway'){
    if(value.covered||value.columns)issues.push('Driveways and walkways cannot have canopy posts');
    if(!['concrete','gravel','stone-pavers','brick-pavers','asphalt'].includes(value.material))issues.push('Invalid hardscape finish');
    if(Math.abs(value.elevation)>0.25)issues.push('Ground hardscape requires near-grade elevation');
  }
  return issues;
}
export function getPlatformSizeV76(platform:OutdoorPlatformV76){
  const [[x0,z0],[x1,z1]]=platform.bounds;
  return {x:(x0+x1)/2,z:(z0+z1)/2,width:x1-x0,depth:z1-z0};
}
export function updatePlatformV76(platform:OutdoorPlatformV76,changes:{name?:string;x?:number;z?:number;width?:number;depth?:number;elevation?:number;material?:string;covered?:boolean;columns?:boolean}):OutdoorPlatformV76|null{
  const old=getPlatformSizeV76(platform);
  const x=changes.x??old.x,z=changes.z??old.z,w=changes.width??old.width,d=changes.depth??old.depth;
  const next:OutdoorPlatformV76={...platform,
    name:changes.name??platform.name,
    bounds:[[x-w/2,z-d/2],[x+w/2,z+d/2]],
    elevation:changes.elevation??platform.elevation,
    material:changes.material??platform.material,
    covered:changes.covered??platform.covered,
    columns:changes.columns??platform.columns};
  if(!next.covered)next.columns=false;
  return validPlatformV76(next).length?null:next;
}
export function proposePlatformV76(walls:readonly Wall[],draft:NewPlatformDraftV76,id:string):OutdoorPlatformV76|null{
  const finite=[draft.width,draft.depth,draft.offset,draft.elevation].every(Number.isFinite);
  if(!finite||!near(draft.width,0.5,80)||!near(draft.depth,0.5,80)||!near(draft.offset,0.0,20)||!EXTERIOR_KINDS_V76.includes(draft.kind)||!EXTERIOR_MATERIALS_V76.includes(draft.material))return null;
  if(!walls.length)return null;
  const points=walls.flatMap(w=>[w.start,w.end]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(!points.length)return null;
  const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x));
  const minZ=Math.min(...points.map(p=>p.y)),maxZ=Math.max(...points.map(p=>p.y));
  const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
  const outward=draft.offset;
  let x=cx,z=cz,w=draft.width,d=draft.depth;
  if(draft.side==='north')z=minZ-outward-d/2;
  if(draft.side==='south')z=maxZ+outward+d/2;
  if(draft.side==='west'){x=minX-outward-draft.depth/2;w=draft.depth;d=draft.width;}
  if(draft.side==='east'){x=maxX+outward+draft.depth/2;w=draft.depth;d=draft.width;}
  const platform:OutdoorPlatformV76={id,name:draft.kind==='porch'?'New Porch':draft.kind==='deck'?'New Deck':draft.kind==='driveway'?'New Driveway':draft.kind==='walkway'?'New Walkway':'New Patio',
    bounds:[[x-w/2,z-d/2],[x+w/2,z+d/2]],elevation:draft.elevation,
    material:draft.material,covered:draft.kind==='porch'&&draft.covered,
    columns:draft.kind==='porch'&&draft.covered&&draft.columns,
    thickness:draft.kind==='deck'?0.14:draft.kind==='driveway'?0.15:0.11,
    kind:draft.kind,authoredV76:true,placedOnSideV76:draft.side};
  return validPlatformV76(platform).length?null:platform;
}
/** Reporting only: never infer that a template slab is unnecessary. */
export function exteriorPlatformInventoryV76(platforms:readonly OutdoorPlatformV76[]){
  return platforms.map(s=>({id:s.id,name:s.name,origin:s.authoredV76?'user':'template',
    material:s.material,dimensions:getPlatformSizeV76(s),covered:s.covered}));
}

/** New exterior construction must fit the actual parcel; no template slabs are modified. */
export function isPlatformInsideLotV76(platform:OutdoorPlatformV76,lot:{center:{x:number;z:number};width:number;depth:number},clearance=0.15):boolean {
  if(validPlatformV76(platform).length||!near(clearance,0,20)||!near(lot.width,1,1e6)||!near(lot.depth,1,1e6))return false;
  const [[x0,z0],[x1,z1]]=platform.bounds;
  const minX=lot.center.x-lot.width/2+clearance,maxX=lot.center.x+lot.width/2-clearance;
  const minZ=lot.center.z-lot.depth/2+clearance,maxZ=lot.center.z+lot.depth/2-clearance;
  return x0>=minX&&x1<=maxX&&z0>=minZ&&z1<=maxZ;
}
