// TECHUVO_VISIBLE_ROOF_MATERIAL_V18
// Deterministic asset-free visible texture; never an invisible/null roof finish.
import {useEffect,useMemo} from "react";
import * as THREE from "three";
import type {RoofConfig} from "../../types/architecture";

const palette:Record<RoofConfig["finish"],[number,number,number]>={
  "shingle-charcoal":[72,80,84],"shingle-weathered":[127,122,109],
  "metal-black":[47,54,61],"metal-bronze":[103,82,67],
  "clay-terracotta":[169,79,55],"slate-gray":[104,112,118],
};
export function createRoofTextureV18(finish: RoofConfig["finish"]):THREE.DataTexture {
  const size=128,bytes=new Uint8Array(size*size*4);
  const base=palette[finish]??palette["shingle-charcoal"];
  const metal=finish.startsWith("metal");
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const seam=metal?(x%32<2?-.29:x%32<5?.11:0):0;
    const tile=finish==="clay-terracotta"?(y%28<3?-.22:0):0;
    const shingle=finish.startsWith("shingle")?(y%18<2?-.24:(Math.floor(y/18)+Math.floor(x/32))%2?.07:0):0;
    const slate=finish==="slate-gray"?(x%44<2||y%28<2?-.16:0):0;
    const grain=((x*41+y*73+(x*y)%47)%31)/255-.055;
    const amount=1+grain+seam+tile+shingle+slate;
    const i=(y*size+x)*4;
    for(let c=0;c<3;c++)bytes[i+c]=Math.max(0,Math.min(255,Math.round(base[c]*amount)));
    bytes[i+3]=255;
  }
  const texture=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(0.65,0.65);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}
export default function RoofFallbackFinishV18({finish}:{finish:RoofConfig["finish"]}){
  const map=useMemo(()=>createRoofTextureV18(finish),[finish]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <meshStandardMaterial map={map} color="#ffffff" side={THREE.DoubleSide}
    metalness={finish.startsWith("metal")?0.35:0.05} roughness={finish.startsWith("metal")?0.56:0.88}/>;
}
