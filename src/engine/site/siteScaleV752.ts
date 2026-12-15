import type {GroundExclusionV74, SiteConfigV74} from './siteModelV74';
import {siteDimensionsV74} from './siteModelV74';

export type SiteRectV752={minX:number;maxX:number;minZ:number;maxZ:number};
export type SitePatchV752={x:number;z:number;width:number;depth:number};
export type SiteTreePositionV752={x:number;y:number;z:number;sx:number;sy:number;sz:number;ry:number};
const nonnegative=(value:number)=>Number.isFinite(value)?Math.max(0,value):0;
const rectFromSite=(site:SiteConfigV74):SiteRectV752=>{
  const {width,depth}=siteDimensionsV74(site.acreage,site.aspectRatio);
  return {minX:site.center.x-width/2,maxX:site.center.x+width/2,
    minZ:site.center.z-depth/2,maxZ:site.center.z+depth/2};
};

/** A count that visually conveys large lots without scaling linearly with their area. */
export function perimeterTreeCountV752(acreage:number):number {
  return Math.max(0,Math.min(44,Math.round(5*Math.sqrt(nonnegative(acreage)))));
}

/** Clamp concentric visual-only apron bands to the buildable parcel; never cover
 * the conservative house exclusion or introduce collision geometry. */
export function siteApronBandPatchesV752(site:SiteConfigV74,
  exclusion:GroundExclusionV74|null, fromMeters:number,toMeters:number):SitePatchV752[]{
  if(!exclusion||!Number.isFinite(fromMeters)||!Number.isFinite(toMeters)||
    fromMeters<0||toMeters<=fromMeters)return [];
  const lot=rectFromSite(site);
  const rect=(distance:number)=>({
    minX:Math.max(lot.minX,exclusion.minX-distance),
    maxX:Math.min(lot.maxX,exclusion.maxX+distance),
    minZ:Math.max(lot.minZ,exclusion.minZ-distance),
    maxZ:Math.min(lot.maxZ,exclusion.maxZ+distance),
  });
  const inner=rect(fromMeters),outer=rect(toMeters);
  if(inner.minX>=inner.maxX||inner.minZ>=inner.maxZ)return [];
  const out:SitePatchV752[]=[];
  const add=(l:number,r:number,b:number,t:number)=>{
    if(r-l>0.08&&t-b>0.08)out.push({x:(l+r)/2,z:(b+t)/2,width:r-l,depth:t-b});
  };
  add(outer.minX,inner.minX,outer.minZ,outer.maxZ);
  add(inner.maxX,outer.maxX,outer.minZ,outer.maxZ);
  add(inner.minX,inner.maxX,outer.minZ,inner.minZ);
  add(inner.minX,inner.maxX,inner.maxZ,outer.maxZ);
  return out;
}

function rng(seed:number){let s=(seed|0)||14729;
  return ()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296;};}
/** Perimeter trees are placed *inside* property lines, outside the house and away
 * from the front drive access. No terrain deformation or new Rapier bodies. */
export function perimeterTreePlacementsV752(site:SiteConfigV74,
  exclusion:GroundExclusionV74|null,count:number):SiteTreePositionV752[]{
  const lot=rectFromSite(site), width=lot.maxX-lot.minX,depth=lot.maxZ-lot.minZ;
  const safe=Math.min(5,Math.max(1.2,Math.min(width,depth)*.065));
  if(width<safe*3||depth<safe*3||!Number.isFinite(count)||count<=0)return [];
  const rand=rng(site.seed^0x75a2f);
  const n=Math.min(70,Math.floor(count));
  const valid=(x:number,z:number)=>{
    if(exclusion && x>=exclusion.minX-7&&x<=exclusion.maxX+7&&
      z>=exclusion.minZ-7&&z<=exclusion.maxZ+7)return false;
    // Leave an open drive access along the requested road-facing parcel edge.
    const access=9;
    if(site.frontEdge==='south'&&z>lot.maxZ-safe*2&&Math.abs(x-site.center.x)<access)return false;
    if(site.frontEdge==='north'&&z<lot.minZ+safe*2&&Math.abs(x-site.center.x)<access)return false;
    if(site.frontEdge==='east'&&x>lot.maxX-safe*2&&Math.abs(z-site.center.z)<access)return false;
    if(site.frontEdge==='west'&&x<lot.minX+safe*2&&Math.abs(z-site.center.z)<access)return false;
    return true;
  };
  const points:SiteTreePositionV752[]=[];
  for(let i=0,attempt=0;i<n&&attempt<Math.max(40,n*10);attempt++){
    const perimeter=2*(width+depth), t=rand()*perimeter;
    const jitter=(rand()-.5)*Math.min(5,safe*0.75);
    let x:number,z:number;
    if(t<width){x=lot.minX+t;z=lot.minZ+safe+jitter;}
    else if(t<width+depth){x=lot.maxX-safe-jitter;z=lot.minZ+t-width;}
    else if(t<2*width+depth){x=lot.maxX-(t-width-depth);z=lot.maxZ-safe-jitter;}
    else{x=lot.minX+safe+jitter;z=lot.maxZ-(t-2*width-depth);}
    x=Math.max(lot.minX+1,Math.min(lot.maxX-1,x));
    z=Math.max(lot.minZ+1,Math.min(lot.maxZ-1,z));
    if(!valid(x,z))continue;
    const scale=0.75+rand()*0.65;
    points.push({x,y:site.terrainY+0.2,z,sx:scale,sy:scale,sz:scale,ry:rand()*Math.PI*2});i++;
  }
  return points;
}

/** Four stable survey markers, used only for site scale and never as fences. */
export function parcelCornerPositionsV752(site:SiteConfigV74) {
  const lot=rectFromSite(site);
  return [[lot.minX,lot.minZ],[lot.maxX,lot.minZ],[lot.maxX,lot.maxZ],[lot.minX,lot.maxZ]] as [number,number][];
}
