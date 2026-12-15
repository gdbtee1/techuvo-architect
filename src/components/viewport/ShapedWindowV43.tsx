/** Window glass + full perimeter frame from the exact opening polygon. */
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import type {Opening} from '../../types/architecture';
import {windowPointsV43} from '../../engine/geometry/windowShapeV43';
import {WindowGlassMaterialV773,WindowFrameMaterialV773} from './WindowMaterialsV773';

export default function ShapedWindowV43({opening}:{opening:Opening}){
  const points=windowPointsV43(opening);
  const geometry=useMemo(()=>{
    const shape=new THREE.Shape();
    points.forEach((p,i)=>{const x=(p.x-0.5)*opening.width,y=p.y*opening.height;if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);});
    shape.closePath();return new THREE.ShapeGeometry(shape);
  },[opening.width,opening.height,opening.shapePoints]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  const frameWidth=opening.trimProfile==='minimal'?0.025:opening.trimProfile==='craftsman'?0.09:0.055;
  return <group position={[0,opening.sillHeight,0]}>
    <mesh geometry={geometry} position={[0,0,0.005]}>
      <WindowGlassMaterialV773 glazing={opening.glazing}/>
    </mesh>
    {points.map((p,i)=>{
      const b=points[(i+1)%points.length];
      const x1=(p.x-0.5)*opening.width,x2=(b.x-0.5)*opening.width;
      const y1=p.y*opening.height,y2=b.y*opening.height;
      const length=Math.hypot(x2-x1,y2-y1);
      return <mesh key={i} position={[(x1+x2)/2,(y1+y2)/2,0.025]} rotation={[0,0,Math.atan2(y2-y1,x2-x1)]} castShadow>
        <boxGeometry args={[length+0.015,frameWidth,0.08]}/>
        <WindowFrameMaterialV773 finish={opening.trimFinish}/>
      </mesh>;
    })}
  </group>;
}
