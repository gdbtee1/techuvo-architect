/** V80.3 -- a pure, reversible exterior-platform drag proposal.
 * Rendering only previews this result. The existing store is authoritative for saves.
 * World/plan coordinates are METRES; grid snap is explicitly 0.1 m.
 */
import {getPlatformSizeV76,updatePlatformV76,validPlatformV76,isPlatformInsideLotV76,
  type OutdoorPlatformV76} from './outdoorPlatformsV76';
export type ExteriorHandleV803 = 'move'|'min-min'|'min-max'|'max-min'|'max-max';
export type LotBoundsV803={center:{x:number;z:number};width:number;depth:number};
export type ExteriorProposalV803 = {platform:OutdoorPlatformV76|null;reason:string};
const SNAP_METERS=0.1;
const snap=(value:number)=>Math.round(value/SNAP_METERS)*SNAP_METERS;
export function proposeDirectPlatformV803(original:OutdoorPlatformV76,handle:ExteriorHandleV803,
  dx:number,dz:number,lot:LotBoundsV803):ExteriorProposalV803{
  if(!Number.isFinite(dx)||!Number.isFinite(dz))return {platform:null,reason:'Invalid drag coordinates.'};
  if(validPlatformV76(original).length)return {platform:null,reason:'Existing platform dimensions must be repaired first.'};
  const {x,z,width,depth}=getPlatformSizeV76(original);
  let [[minX,minZ],[maxX,maxZ]]=original.bounds.map(p=>[p[0],p[1]]) as [[number,number],[number,number]];
  const deltaX=snap(dx),deltaZ=snap(dz);
  if(handle==='move'){
    minX+=deltaX;maxX+=deltaX;minZ+=deltaZ;maxZ+=deltaZ;
  }else{
    if(handle.startsWith('min'))minX+=deltaX;else maxX+=deltaX;
    if(handle.endsWith('min'))minZ+=deltaZ;else maxZ+=deltaZ;
  }
  const changed=updatePlatformV76(original,{x:(minX+maxX)/2,z:(minZ+maxZ)/2,
    width:maxX-minX,depth:maxZ-minZ});
  if(!changed)return {platform:null,reason:'Platform must remain at least 0.5 m wide and inside supported dimensions.'};
  // Validate the entire platform on the real parcel. No silent clamping or snapping to an invalid destination.
  if(!isPlatformInsideLotV76(changed,lot,0.15))return {platform:null,reason:'The platform must stay within the property boundary.'};
  if(!['move','min-min','min-max','max-min','max-max'].includes(handle))
    return {platform:null,reason:'Unknown drag handle.'};
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(width)||!Number.isFinite(depth))
    return {platform:null,reason:'Invalid original platform.'};
  return {platform:changed,reason:''};
}
export function hasPlatformGeometryChangedV803(a:OutdoorPlatformV76,b:OutdoorPlatformV76):boolean {
  return a.bounds.some((corner,i)=>corner.some((v,j)=>Math.abs(v-b.bounds[i][j])>1e-6));
}
