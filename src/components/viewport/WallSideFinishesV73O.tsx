import WallPlaneGeometryV8016B40 from "./WallPlaneGeometryV8016B40";
import {wallUVCenterV40} from "../../engine/geometry/wallTextureUVV8016B40";
/** V73O: per-face material skins share the existing rectangular wall cut geometry.
 * Face materials never create wall solidity/colliders and do not cover openings.
 */
import * as THREE from 'three';
import type {Wall} from '../../types/architecture';
import ArchitecturalSurfaceMaterial from './ArchitecturalSurfaceMaterial';
export default function WallSideFinishesV73O({wall,width,height,depth,sectionX,sectionY}: {wall:Wall;width:number;height:number;depth:number;sectionX?:number;sectionY?:number}){
  // TECHUVO_DEPTH_ISOLATION_V8016B36

  const hideCoatings = new URLSearchParams(
    window.location.search
  ).get("coatingAudit") === "off";

  if (hideCoatings) return null;

  const physicalUV=
    !wall.curveControl &&
    sectionX!==undefined &&
    sectionY!==undefined &&
    new URLSearchParams(window.location.search)
      .get("wallUVAudit")==="physical";

  const uv=wallUVCenterV40(
    wall.start,wall.end,
    sectionX??0,sectionY??height/2
  );

  return <>
    {(['positive','negative'] as const).map(side=>{
      const finish=wall.faceFinishesV73O?.[side];
      if(!finish)return null;
      const sign=side==='positive'?1:-1;
      return <mesh key={side} name={`v73o-wall-face:${wall.id}:${side}`}
        position={[0,0,sign*(depth/2+0.0025)]} receiveShadow>
        <WallPlaneGeometryV8016B40
          width={width}
          height={height}
          u={uv.u}
          v={uv.v}
          direction={uv.direction}
          enabled={physicalUV}
        />
        <ArchitecturalSurfaceMaterial finish={finish} width={width} height={height} side={THREE.DoubleSide} worldUV={physicalUV}/>
      </mesh>;
    })}
  </>;
}
