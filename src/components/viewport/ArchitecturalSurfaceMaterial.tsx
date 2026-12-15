import * as THREE from "three";
import {floorColorAuditV8016B16} from "../../engine/lighting/floorColorAuditV8016B16";
import type { FloorMaterialId, WallMaterialId } from "../../types/architecture";
import OnlinePbrMaterial from "./OnlinePbrMaterial";
import LocalArchitecturalSurfaceMaterial from "./LocalArchitecturalSurfaceMaterial";
import installedPbrMaterials from "../../data/installedPbrMaterials.json";

type Finish = WallMaterialId | FloorMaterialId;

type Props = {
  finish: Finish;
  width?: number;
  height?: number;
  selected?: boolean;
  side?: THREE.Side;
  tint?: string;
  worldUV?: boolean;
  floorSurface?: boolean;
};

export default function ArchitecturalSurfaceMaterial({
  finish,
  width = 2,
  height = 2,
  selected = false,
  side = THREE.FrontSide,
  tint,
  worldUV = false,
  floorSurface = false,
}: Props) {
  const audit=floorColorAuditV8016B16(floorSurface,typeof window!=="undefined"?window.location.search:"");
  const isInstalled = installedPbrMaterials.some(
    material => `library:${material.id}` === finish
  );

  if (isInstalled) {
    return (
      <LocalArchitecturalSurfaceMaterial
        finish={finish}
        width={width}
        height={height}
        selected={selected}
        side={side}
        tint={tint}
        worldUV={worldUV}
        floorAudit={audit}
      />
    );
  }

  if (
    finish.startsWith("library:polyhaven:") ||
    finish.startsWith("library:ambientcg:")
  ) {
    return (
      <OnlinePbrMaterial
        assetId={finish.split(":").slice(2).join(":")}
        provider={finish.startsWith("library:ambientcg:") ? "ambientcg" : "polyhaven"}
        width={width}
        height={height}
        selected={selected}
        side={side}
        tint={tint}
        worldUV={worldUV}
        floorAudit={audit}
      />
    );
  }

  return (
    <LocalArchitecturalSurfaceMaterial
      finish={finish}
      width={width}
      height={height}
      selected={selected}
      side={side}
      tint={tint}
      worldUV={worldUV}
        floorAudit={audit}
    />
  );
}
