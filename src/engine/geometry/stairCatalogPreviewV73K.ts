/** Single proposal contract for the catalog preview and the eventual commit.
 * Floor cutouts are NOT created until store.addStaircase receives explicit approval.
 */
import type {ArchitecturalStaircase,BuildingLevel,StaircaseType,Point2D} from '../../types/architecture';

export type CatalogDesignV73K={type:StaircaseType;position:Point2D;rotation:number;width:number;length:number;landingDepth:number};
export function makeCatalogProposalV73K(source:BuildingLevel,destination:BuildingLevel,design:CatalogDesignV73K):ArchitecturalStaircase{
 const rise=destination.elevation-source.elevation;
 if(!Number.isFinite(rise)||rise<=0)throw new Error('DESTINATION_MUST_BE_ABOVE_SOURCE');
 if(![design.position.x,design.position.y,design.rotation,design.width,design.length,design.landingDepth].every(Number.isFinite))throw new Error('INVALID_STAIR_PREVIEW');
 const {type}=design;
 return {
  id:'__stair_catalog_preview_v73k__',name:`${type.replace('-', ' ')} staircase`,type,
  position:{...design.position},rotation:design.rotation,width:design.width,length:design.length,
  landingDepth:design.landingDepth,totalRise:rise,stepCount:Math.max(2,Math.ceil(rise/0.18)),
  sourceLevelId:source.id,destinationLevelId:destination.id,
  material:'oak',railingLeft:true,railingRight:true,assemblyVersion:47,
  enclosureV47:{left:'full-wall',right:'full-wall'},
  shape:type==='curved'?{curveRadius:3.2,sweepAngle:Math.PI/2}
   :type==='spiral'?{curveRadius:1.4,sweepAngle:Math.PI*2}
   :type==='bifurcated'?{branchSeparation:3.6,branchWidth:design.width}
   :type==='custom'?{pathPoints:[{x:0,y:-3},{x:0,y:3}]}:undefined,
  visible:true,
 };
}
export function rectForStairStepV73K(step:{center:Point2D;heading:number;width:number;depth:number}):Point2D[]{
 const c=Math.cos(step.heading),s=Math.sin(step.heading),w=step.width/2,d=step.depth/2;
 return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z])=>({x:step.center.x+x*c+z*s,y:step.center.y-x*s+z*c}));
}
