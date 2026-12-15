/** PREVIEW-ONLY stair. Does not create colliders, generate room floors, or write JSON.
 * Rendered in Modeling and Explore/Walk + Edit, not during ordinary walking.
 */
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import {useArchitectStore} from '../../store/useArchitectStore';
import {useStairCatalogDraftV73K} from '../../store/useStairCatalogDraftV73K';
import {compileStairAssemblyV47} from '../../engine/geometry/stairAssemblyV47';
import {stairOpeningPolygonsV54} from '../../engine/geometry/stairConstructionV54';
import {rectForStairStepV73K} from '../../engine/geometry/stairCatalogPreviewV73K';
import {polygonToGhostGeometryV73F} from './StairCoreGhostGeometryV73F';
import StairCoreDragHandleV73G from './StairCoreDragHandleV73G';
import type {Point2D} from '../../types/architecture';

function PreviewSolid({polygon,top,thickness,color,id}:{polygon:Point2D[];top:number;thickness:number;color:string;id:string}){
 const geometry=useMemo(()=>polygonToGhostGeometryV73F(polygon,top,thickness),[polygon,top,thickness]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} name={`v73k:unsaved:${id}`} renderOrder={670} raycast={()=>{}}>
  <meshBasicMaterial color={color} opacity={0.52} transparent depthWrite={false} depthTest={false} side={THREE.DoubleSide}/>
 </mesh>;
}
function PreviewOpening({polygon,y,id}:{polygon:Point2D[];y:number;id:string}){
 const geometry=useMemo(()=>new THREE.BufferGeometry().setFromPoints(polygon.map(p=>new THREE.Vector3(p.x,y+0.065,p.y))),[polygon,y]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <lineLoop geometry={geometry} name={`v73k:uncut-outline:${id}`} renderOrder={680} raycast={()=>{}}>
  <lineBasicMaterial color="#f79038" transparent opacity={0.95} depthTest={false} depthWrite={false}/>
 </lineLoop>;
}
export default function StairCatalogGhostV73K({onDraggingChange}:{onDraggingChange:(dragging:boolean)=>void}){
 const plan=useArchitectStore(s=>s.plan);
 const proposal=useStairCatalogDraftV73K(s=>s.proposal);
 const move=useStairCatalogDraftV73K(s=>s.moveProposal);
 const stair=proposal?.planId===plan.id?proposal.stair:null;
 const source=plan.levels?.find(l=>l.id===stair?.sourceLevelId);
 const dest=plan.levels?.find(l=>l.id===stair?.destinationLevelId);
 const assembly=useMemo(()=>stair&&source&&dest?compileStairAssemblyV47(stair,dest.elevation-source.elevation):null,[stair,source,dest]);
 if(!stair||!source||!dest||!assembly||!assembly.steps.length)return null;
 const solids=assembly.steps.map((s,i)=>({id:`step:${i}`,polygon:rectForStairStepV73K(s),top:source.elevation+s.top,thickness:Math.min(0.20,Math.max(.08,s.top-s.bottom||.15)),color:'#13c5d5'}));
 for(let i=0;i<assembly.landings.length;i++)solids.push({id:`landing:${i}`,polygon:assembly.landings[i].outline,top:source.elevation+assembly.landings[i].rise,thickness:.18,color:'#a585e2'});
 const openings=stairOpeningPolygonsV54(assembly,dest.elevation-source.elevation);
 return <group name="v73k:UNSAVED_CATALOG_PREVIEW">
  {solids.map(s=><PreviewSolid key={s.id} {...s}/>)}
  {openings.map((polygon,i)=><PreviewOpening key={i} polygon={polygon} y={dest.elevation} id={`${i}`}/>)}
  <StairCoreDragHandleV73G origin={stair.position} elevation={source.elevation}
    onOriginChange={move} onDraggingChange={onDraggingChange}/>
 </group>;
}
