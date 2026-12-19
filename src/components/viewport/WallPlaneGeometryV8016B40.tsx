
import {useMemo,useEffect} from "react";
import * as THREE from "three";

import {
  physicalWallUVV40
} from "../../engine/geometry/wallTextureUVV8016B40";

export default function WallPlaneGeometryV8016B40({
  width,height,u,v,direction=1,enabled
}:{
  width:number;
  height:number;
  u:number;
  v:number;
  direction?:number;
  enabled:boolean;
}) {
  const geometry=useMemo(()=>{
    const g=new THREE.PlaneGeometry(width,height);

    if(enabled){
      const position=g.getAttribute("position");
      const uv=g.getAttribute("uv");

      for(let i=0;i<position.count;i++){
        const result=physicalWallUVV40(
          position.getX(i),
          position.getY(i),
          u,v,direction
        );

        uv.setXY(i,result[0],result[1]);
      }

      uv.needsUpdate=true;
    }

    return g;

  },[width,height,u,v,direction,enabled]);

  useEffect(
    ()=>()=>geometry.dispose(),
    [geometry]
  );

  return <primitive
    object={geometry}
    attach="geometry"
  />;
}
