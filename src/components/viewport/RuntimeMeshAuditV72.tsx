/** Opt-in diagnostic only. Does not change the Three.js scene or Rapier world. */
import {useEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {useRapier} from '@react-three/rapier';
import * as THREE from 'three';
import {auditCoplanarFacesV72,auditFacePairsV72B,type V72Face} from '../../engine/geometry/runtimeMeshOwnershipV72';

export type V72RuntimeReport={
  version:'v72';capturedAt:string;activeLevelId:string;mode:'explore'|'modeling';
  meshesScanned:number;renderableStructuralMeshes:number;surfacesInspected:number;
  unsupportedOrSkippedMeshes:number;colliderCount:number;
  sourceCounts:Record<string,number>;
  precisionDiagnosticsV72B:ReturnType<typeof auditFacePairsV72B>;
  meshProvenanceV72B:Array<{meshId:string;owner:string;meshName:string;geometry:string;materialSides:string;depthWrite:boolean;depthTest:boolean;worldBounds:{min:number[];max:number[]}}> ;
  suspectedCoplanarConflicts:ReturnType<typeof auditCoplanarFacesV72>;
  limitations:string[];
};
const toPoint=(p:THREE.Vector3)=>({x:p.x,y:p.y,z:p.z});
function sourceOf(mesh:THREE.Object3D){
  let parent:THREE.Object3D|null=mesh;
  while(parent){
    if(parent.name.startsWith('v72:'))return parent.name;
    parent=parent.parent;
  }
  return '';
}
function fromBox(mesh:THREE.Mesh, geom:THREE.BoxGeometry,owner:string,meta:{side:'front'|'back'|'double';depthWrite:boolean;depthTest:boolean}):V72Face[]{
  const {width,height,depth}=geom.parameters;
  const x=width/2,y=height/2,z=depth/2;
  // Explicit outward winding for all six faces. Previous V72 faces were not
  // consistently wound, so opposing wall/slab contacts could not be classified.
  const vertices:{role:string;corners:[number,number,number][]}[]=[
    {role:'back',corners:[[x,-y,-z],[-x,-y,-z],[-x,y,-z],[x,y,-z]]},
    {role:'front',corners:[[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]]},
    {role:'left',corners:[[-x,-y,-z],[-x,-y,z],[-x,y,z],[-x,y,-z]]},
    {role:'right',corners:[[x,-y,z],[x,-y,-z],[x,y,-z],[x,y,z]]},
    {role:'bottom',corners:[[-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z]]},
    {role:'top',corners:[[-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z]]},
  ];
  const category=owner.split(':')[1]??'unknown';
  return vertices.map(({role,corners})=>({
    meshId:mesh.uuid,owner,source:mesh.name||geom.type,category,
    surfaceRole:role,materialSide:meta.side,depthWrite:meta.depthWrite,depthTest:meta.depthTest,
    corners:corners.map(v=>toPoint(new THREE.Vector3(...v).applyMatrix4(mesh.matrixWorld))),
  }));
}
function fromTriangles(mesh:THREE.Mesh,owner:string,limit:number,meta:{side:'front'|'back'|'double';depthWrite:boolean;depthTest:boolean}):V72Face[]{
  const pos=mesh.geometry.getAttribute('position');
  if(!pos||pos.itemSize<3)return [];
  const idx=mesh.geometry.index;
  const faces=Math.floor((idx?.count??pos.count)/3);
  if(faces>limit)return []; // Never silently partial-sample a large architectural surface.
  const category=owner.split(':')[1]??'unknown';
  const result:V72Face[]=[];
  const p=(i:number)=>toPoint(new THREE.Vector3(pos.getX(i),pos.getY(i),pos.getZ(i)).applyMatrix4(mesh.matrixWorld));
  for(let i=0;i<faces;i++){
    const a=idx?idx.getX(i*3):i*3,b=idx?idx.getX(i*3+1):i*3+1,c=idx?idx.getX(i*3+2):i*3+2;
    result.push({meshId:mesh.uuid,owner,source:mesh.name||mesh.geometry.type,category,
      surfaceRole:`triangle-${i}`,materialSide:meta.side,depthWrite:meta.depthWrite,depthTest:meta.depthTest,
      corners:[p(a),p(b),p(c)]});
  }
  return result;
}
export function RuntimeMeshAuditV72({scanVersion,activeLevelId,explore,onReport}:{
  scanVersion:number;activeLevelId:string;explore:boolean;onReport:(report:V72RuntimeReport)=>void;
}){
  const {scene,camera}=useThree();
  const {world}=useRapier();
  useEffect(()=>{
    if(scanVersion<1)return;
    let cancelled=false;
    const handle=window.setTimeout(()=>{
      if(cancelled)return;
      scene.updateMatrixWorld(true);
      let meshesScanned=0,renderableStructuralMeshes=0,skipped=0;
      const sourceCounts:Record<string,number>={};const surfaces:V72Face[]=[];
      const meshProvenanceV72B:V72RuntimeReport['meshProvenanceV72B']=[];
      scene.traverseVisible(object=>{
        if(!(object instanceof THREE.Mesh))return;
        meshesScanned++;
        const owner=sourceOf(object);if(!owner)return;
        // Diagnostic/selection overlays are deliberate; do not diagnose them as construction faces.
        if(object.renderOrder>8)return;
        const materials=Array.isArray(object.material)?object.material:[object.material];
        if(materials.some(m=>m.transparent&&m.opacity<.9))return;
        const primaryMaterial=materials[0];
        const meta={side:primaryMaterial.side===THREE.DoubleSide?'double' as const:
          primaryMaterial.side===THREE.BackSide?'back' as const:'front' as const,
          depthWrite:primaryMaterial.depthWrite,depthTest:primaryMaterial.depthTest};
        const bounds=new THREE.Box3().setFromObject(object);
        meshProvenanceV72B.push({meshId:object.uuid,owner,meshName:object.name,
          geometry:object.geometry.type,materialSides:materials.map(m=>
            m.side===THREE.DoubleSide?'double':m.side===THREE.BackSide?'back':'front').join(','),
          depthWrite:materials.every(m=>m.depthWrite),depthTest:materials.every(m=>m.depthTest),
          worldBounds:{min:bounds.min.toArray(),max:bounds.max.toArray()}});
        renderableStructuralMeshes++;
        sourceCounts[owner]=(sourceCounts[owner]??0)+1;
        if(surfaces.length>=6000){skipped++;return;}
        let faces:V72Face[]=[];
        if(object.geometry instanceof THREE.BoxGeometry)faces=fromBox(object,object.geometry,owner,meta);
        else faces=fromTriangles(object,owner,240,meta);
        if(!faces.length){skipped++;return;}
        if(surfaces.length+faces.length>6000){skipped++;return;}
        surfaces.push(...faces);
      });
      let colliderCount=0;
      // Inventory only: assigning a collider to a visual wall requires explicit semantic IDs.
      world.forEachCollider(()=>{colliderCount++;});
      const result:V72RuntimeReport={
        version:'v72',capturedAt:new Date().toISOString(),activeLevelId,mode:explore?'explore':'modeling',
        meshesScanned,renderableStructuralMeshes,surfacesInspected:surfaces.length,
        unsupportedOrSkippedMeshes:skipped,colliderCount,sourceCounts,meshProvenanceV72B,
        precisionDiagnosticsV72B:auditFacePairsV72B(surfaces,{camera:toPoint(camera.getWorldPosition(new THREE.Vector3())),maxReportedPairs:400}),
        suspectedCoplanarConflicts:auditCoplanarFacesV72(surfaces,{maxPairs:2_000_000,maxResults:150}),
        limitations:[
          'Potential coplanar overlap is not proof of visible z-fighting; review owner names and camera position.',
          'V72B classifies shared-face orientation and deduplicates mesh pairs; it does not establish visibility or raycast occlusion.',
          'This audit does not test cross-plane interpenetration, depth-buffer precision, normal-mapped textures, or support compliance.',
          'Collider count is an inventory, not per-element Rapier/mesh parity certification.',
          'Surfaces with >240 triangles and scenes exceeding 6000 captured faces may be skipped. Check counts before interpreting zero issues.',
        ],
      };
      onReport(result);
    },120);
    return()=>{cancelled=true;window.clearTimeout(handle);};
  },[scanVersion,scene,camera,world,activeLevelId,explore,onReport]);
  return null;
}
