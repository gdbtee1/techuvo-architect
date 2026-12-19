import type {SurfaceFinishV27} from "../../types/architecture";
import {resolveSurfaceFinishV27} from "../../engine/lighting/surfaceFinishV8016B27";
// TECHUVO_SCANNED_PBR_V1 — Poly Haven CC0 assets; see public/materials/scanned/provenance.json
import type {FloorColorAuditV8016B16} from "../../engine/lighting/floorColorAuditV8016B16";
import {useMemo, useEffect} from "react";
import {useTexture} from "@react-three/drei";
import * as THREE from "three";
import materialLibrary from "../../data/techuvoMaterialLibrary.json";

import installedPbr from "../../data/installedPbrMaterials.json";
import type {FloorMaterialId, WallMaterialId} from "../../types/architecture";
import {decorativeDetailRepeatV46,normalReliefFactorV46} from "../../engine/lighting/interiorFinishV46";

type Finish = WallMaterialId | FloorMaterialId;
type Props = {finish: Finish; width?: number; height?: number; selected?:boolean; side?: THREE.Side; tint?:string; worldUV?: boolean; floorAudit?:FloorColorAuditV8016B16;
    surfaceFinishV27?:SurfaceFinishV27};
const base = import.meta.env.BASE_URL;
const wood = "materials/wood-floor/WoodFloor051_1K-JPG_";
const spec: Record<string, {albedo:string; normal:string; rough:string; tint:string; roughness:number; tile:number; bump:number; clearcoat?:number; clearcoatRoughness?:number}> = {
  "plaster-white": {albedo:"materials/scanned/plaster/color.jpg",normal:"materials/scanned/plaster/normal.jpg",rough:"materials/scanned/plaster/roughness.jpg",tint:"#f7f5f0",roughness:.95,tile:1.25,bump:.22},
  "plaster-warm": {albedo:"materials/scanned/plaster/color.jpg",normal:"materials/scanned/plaster/normal.jpg",rough:"materials/scanned/plaster/roughness.jpg",tint:"#d7c5ae",roughness:.95,tile:1.25,bump:.22},
  "oak-panel": {albedo:"materials/scanned/oak/color.jpg",normal:"materials/scanned/oak/normal.jpg",rough:"materials/scanned/oak/roughness.jpg",tint:"#d1b58d",roughness:.71,tile:1.5,bump:.26,clearcoat:.06,clearcoatRoughness:.45},
  "walnut-panel": {albedo:"materials/scanned/oak/color.jpg",normal:"materials/scanned/oak/normal.jpg",rough:"materials/scanned/oak/roughness.jpg",tint:"#76503b",roughness:.68,tile:1.5,bump:.26,clearcoat:.09,clearcoatRoughness:.45},
  "brick-red": {albedo:"materials/scanned/brick/color.jpg",normal:"materials/scanned/brick/normal.jpg",rough:"materials/scanned/brick/roughness.jpg",tint:"#ffffff",roughness:.92,tile:1.0,bump:.48},
  "limestone": {albedo:"materials/scanned/limestone/color.jpg",normal:"materials/scanned/limestone/normal.jpg",rough:"materials/scanned/limestone/roughness.jpg",tint:"#ffffff",roughness:.83,tile:1.25,bump:.31},
  "concrete": {albedo:"materials/scanned/concrete/color.jpg",normal:"materials/scanned/concrete/normal.jpg",rough:"materials/scanned/concrete/roughness.jpg",tint:"#ffffff",roughness:.81,tile:1.8,bump:.24},
  "siding-charcoal": {albedo:"materials/scanned/siding/color.jpg",normal:"materials/scanned/siding/normal.jpg",rough:"materials/scanned/siding/roughness.jpg",tint:"#ffffff",roughness:.77,tile:1.5,bump:.28,clearcoat:.02,clearcoatRoughness:.45},
  "oak-natural": {albedo:"materials/scanned/oak/color.jpg",normal:"materials/scanned/oak/normal.jpg",rough:"materials/scanned/oak/roughness.jpg",tint:"#ffffff",roughness:.72,tile:1.35,bump:.28,clearcoat:.06,clearcoatRoughness:.45},
  "oak-dark": {albedo:"materials/scanned/oak/color.jpg",normal:"materials/scanned/oak/normal.jpg",rough:"materials/scanned/oak/roughness.jpg",tint:"#725345",roughness:.7,tile:1.35,bump:.28,clearcoat:.08,clearcoatRoughness:.45},
  "marble-white": {albedo:"materials/scanned/marble/color.jpg",normal:"materials/scanned/marble/normal.jpg",rough:"materials/scanned/marble/roughness.jpg",tint:"#ffffff",roughness:.38,tile:1.5,bump:.09,clearcoat:.15,clearcoatRoughness:.45},
  "concrete-polished": {albedo:"materials/scanned/concrete/color.jpg",normal:"materials/scanned/concrete/normal.jpg",rough:"materials/scanned/concrete/roughness.jpg",tint:"#ffffff",roughness:.54,tile:1.8,bump:.16,clearcoat:.08,clearcoatRoughness:.45},
  "ceramic-tile": {albedo:"materials/scanned/tile/color.jpg",normal:"materials/scanned/tile/normal.jpg",rough:"materials/scanned/tile/roughness.jpg",tint:"#ffffff",roughness:.6,tile:.6,bump:.16,clearcoat:.10,clearcoatRoughness:.45},
  "stone-travertine": {albedo:"materials/scanned/limestone/color.jpg",normal:"materials/scanned/limestone/normal.jpg",rough:"materials/scanned/limestone/roughness.jpg",tint:"#ded0b7",roughness:.77,tile:1.3,bump:.32},
  "outdoor-pavers": {albedo:"materials/scanned/pavers/color.jpg",normal:"materials/scanned/pavers/normal.jpg",rough:"materials/scanned/pavers/roughness.jpg",tint:"#bdb3a6",roughness:.88,tile:.6,bump:.30},
  "pool-water": {albedo:"materials/architectural/water-color.png",normal:"materials/architectural/water-normal.png",rough:"materials/architectural/water-roughness.png",tint:"#ffffff",roughness:.16,tile:2.5,bump:.20,clearcoat:.45,clearcoatRoughness:.45},
  "custom": {albedo:wood+"Color.jpg",normal:wood+"NormalGL.jpg",rough:wood+"Roughness.jpg",tint:"#ded1bd",roughness:.8,tile:1.5,bump:.25}
};
export default function LocalArchitecturalSurfaceMaterial({finish,width=2,height=2,selected=false,side=THREE.FrontSide,tint,worldUV=false,floorAudit="normal",surfaceFinishV27}:Props){
  const libraryId=finish.startsWith("library:") ? finish.slice(8) : "";
  const entry=libraryId ? materialLibrary.find(item=>item.id===libraryId) : undefined;
  const dm=entry?.dimensions_mm;
  // TECHUVO_PBR_V3: preserve both physical texture dimensions.
  const physicalWidth =
    dm && dm[0] > 0 ? dm[0] / 1000 : 1;
  const physicalHeight =
    dm && dm[1] > 0 ? dm[1] / 1000 : physicalWidth;
  const physicalScale = physicalWidth;
  const online=installedPbr.find(item=>`library:${item.id}`===finish);
  const s=online
    ? {albedo:online.color,normal:online.normal,rough:online.roughness,tint:"#ffffff",roughness:1,tile:1,bump:.35}
    : entry
      ? {albedo:`material-library/assets/${entry.id}/color.jpg`,normal:`material-library/assets/${entry.id}/normal.jpg`,rough:`material-library/assets/${entry.id}/roughness.jpg`,tint:"#ffffff",roughness:.85,tile:physicalScale,bump:.25}
      : spec[finish] ?? spec["plaster-white"];
  const surfaceOverride =
    resolveSurfaceFinishV27(surfaceFinishV27);

  const detailRepeat=decorativeDetailRepeatV46(finish);
  const paths=[s.albedo,s.normal,s.rough].map(p=>base+p) as [string,string,string];
  const source=useTexture(paths);
  const maps=useMemo(()=>source.map((src,i)=>{
    const tex=src.clone(); tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    const tileWidth = Math.max(0.05, s.tile / detailRepeat);
    const tileHeight = entry
      ? Math.max(0.05, physicalHeight / detailRepeat)
      : tileWidth;

    tex.repeat.set(
      worldUV ? 1 / tileWidth : Math.max(0.1, width / tileWidth),
      worldUV ? 1 / tileHeight : Math.max(0.1, height / tileHeight)
    );
    tex.anisotropy=16; if(i===0) tex.colorSpace=THREE.SRGBColorSpace;
    tex.needsUpdate=true; return tex;
  }),[source,width,height,s.tile,physicalHeight,worldUV,entry,detailRepeat]);
  useEffect(()=>()=>maps.forEach(t=>t.dispose()),[maps]);
  
  // TECHUVO_MINIMAL_PBR_AUDIT_V8016B19
  const surfaceAudit = typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("surfaceAudit")
    : null;

  if (floorAudit === "albedo" && surfaceAudit === "minimal") {
    return <meshStandardMaterial
      color="#ffffff"
      map={maps[0]}
      roughness={1}
      metalness={0}
      envMapIntensity={0}
      fog={false}
      toneMapped={false}
      side={side}
    />;
  }

  if (floorAudit === "albedo" && surfaceAudit === "lambert") {
    return <meshLambertMaterial
      color="#ffffff"
      map={maps[0]}
      fog={false}
      toneMapped={false}
      side={side}
    />;
  }

  if (floorAudit === "albedo" && surfaceAudit === "no-specular") {
    return <meshPhysicalMaterial
      color="#ffffff"
      map={maps[0]}
      roughness={1}
      metalness={0}
      specularIntensity={0}
      clearcoat={0}
      envMapIntensity={0}
      fog={false}
      toneMapped={false}
      side={side}
    />;
  }

  if(floorAudit==="albedo")return <meshBasicMaterial color="#ffffff" map={maps[0]} side={side} toneMapped={false} fog={false}/>;
  return <meshPhysicalMaterial color={floorAudit==="neutral-tint"?"#ffffff":selected?"#e8c58a":(tint||s.tint)} map={maps[0]} normalMap={floorAudit==="no-normal"?null:maps[1]} envMapIntensity={floorAudit==="no-env"?0:1}
        fog={floorAudit!=="no-fog" && floorAudit!=="no-fog-tone"}
        toneMapped={floorAudit!=="no-tone" && floorAudit!=="no-fog-tone"}
    normalScale={new THREE.Vector2(s.bump*normalReliefFactorV46(finish),s.bump*normalReliefFactorV46(finish))} roughnessMap={surfaceOverride ? null : maps[2]}
    roughness={surfaceOverride?.roughness ?? s.roughness}
    clearcoat={surfaceOverride?.clearcoat ?? s.clearcoat ?? 0}
    clearcoatRoughness={
      surfaceOverride?.clearcoatRoughness ??
      s.clearcoatRoughness ?? .5
    }
    metalness={0} side={side}/>;
}
