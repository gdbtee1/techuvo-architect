/** V73O: per-face material skins share the existing rectangular wall cut geometry.
 * Face materials never create wall solidity/colliders and do not cover openings.
 */
import * as THREE from 'three';
import type {Wall} from '../../types/architecture';
import ArchitecturalSurfaceMaterial from './ArchitecturalSurfaceMaterial';
export default function WallSideFinishesV73O({wall,width,height,depth}: {wall:Wall;width:number;height:number;depth:number}){
  return <>
    {(['positive','negative'] as const).map(side=>{
      const finish=wall.faceFinishesV73O?.[side];
      if(!finish)return null;
      const sign=side==='positive'?1:-1;
      return <mesh key={side} name={`v73o-wall-face:${wall.id}:${side}`}
        position={[0,0,sign*(depth/2+0.0025)]} receiveShadow>
        <planeGeometry args={[width,height]}/>
        <ArchitecturalSurfaceMaterial finish={finish} width={width} height={height} side={THREE.DoubleSide}/>
      </mesh>;
    })}
  </>;
}
