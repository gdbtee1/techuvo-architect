
// TECHUVO_ROOF_SURFACE_AUDIT_V8016B44

import {useMemo,useEffect} from "react";
import * as THREE from "three";

export function roofSurfaceAuditV44(){
  return typeof window!=="undefined" &&
    new URLSearchParams(window.location.search)
      .get("roofSurfaceAudit")==="on";
}

export default function RoofSurfaceAuditV8016B44({
  geometry
}:{
  geometry:THREE.BufferGeometry;
}){

  const audit=useMemo(()=>{

    const g=geometry.index
      ? geometry.toNonIndexed()
      : geometry.clone();

    const p=g.getAttribute("position");
    const colors=new Float32Array(p.count*3);

    const a=new THREE.Vector3();
    const b=new THREE.Vector3();
    const c=new THREE.Vector3();
    const ab=new THREE.Vector3();
    const ac=new THREE.Vector3();
    const normal=new THREE.Vector3();

    const slope=new THREE.Color("#4fae80");
    const vertical=new THREE.Color("#d75e5e");
    const invalid=new THREE.Color("#ff00ff");

    let slopeFaces=0;
    let verticalFaces=0;
    let degenerateFaces=0;
    let verticalArea=0;

    for(let i=0;i+2<p.count;i+=3){

      a.fromBufferAttribute(p,i);
      b.fromBufferAttribute(p,i+1);
      c.fromBufferAttribute(p,i+2);

      ab.subVectors(b,a);
      ac.subVectors(c,a);
      normal.crossVectors(ab,ac);

      const doubleArea=normal.length();

      let color=slope;

      if(!Number.isFinite(doubleArea) ||
         doubleArea<1e-10){

        color=invalid;
        degenerateFaces++;

      }else{

        normal.normalize();

        if(Math.abs(normal.y)<0.05){

          color=vertical;
          verticalFaces++;
          verticalArea+=doubleArea/2;

        }else{
          slopeFaces++;
        }
      }

      for(let j=0;j<3;j++){
        const k=(i+j)*3;
        colors[k]=color.r;
        colors[k+1]=color.g;
        colors[k+2]=color.b;
      }
    }

    g.setAttribute(
      "color",
      new THREE.BufferAttribute(colors,3)
    );

    return {
      geometry:g,
      report:{
        slopeFaces,
        verticalFaces,
        degenerateFaces,
        verticalAreaM2:verticalArea
      }
    };

  },[geometry]);

  useEffect(()=>{

    console.info(
      "[V44 ROOF SURFACE CLASSIFICATION]",
      audit.report
    );

    return ()=>audit.geometry.dispose();

  },[audit]);

  return <mesh geometry={audit.geometry}
    name="techuvo-v44-roof-surface-audit"
    castShadow receiveShadow>

    <meshBasicMaterial
      vertexColors
      side={THREE.DoubleSide}
      toneMapped={false}
    />

  </mesh>;
}
