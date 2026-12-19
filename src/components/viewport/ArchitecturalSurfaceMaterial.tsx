import { Suspense } from "react";
import type {SurfaceFinishV27} from "../../types/architecture";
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
  surfaceFinishV27?: SurfaceFinishV27;
};

function ArchitecturalSurfaceMaterialInnerV42B({
  finish,
  width = 2,
  height = 2,
  selected = false,
  side = THREE.FrontSide,
  tint,
  worldUV = false,
  floorSurface = false,
  surfaceFinishV27,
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
        surfaceFinishV27={
          floorSurface && finish !== "pool-water"
            ? surfaceFinishV27
            : undefined
        }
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
        surfaceFinishV27={
          floorSurface && finish !== "pool-water"
            ? surfaceFinishV27
            : undefined
        }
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
        surfaceFinishV27={
          floorSurface && finish !== "pool-water"
            ? surfaceFinishV27
            : undefined
        }
    />
  );
}


 // TECHUVO_MATERIAL_ISOLATION_V8016B42B
 // Texture loading must not suspend the entire
 // architectural scene or its player controller.

export default function ArchitecturalSurfaceMaterial(
  props: Props
) {
  return (
    <Suspense
      fallback={
        <meshStandardMaterial
          color={
            props.selected
              ? "#e8c58a"
              : props.tint || "#d6d2cb"
          }
          roughness={0.85}
          metalness={0}
          side={props.side ?? THREE.FrontSide}
        />
      }
    >
      <ArchitecturalSurfaceMaterialInnerV42B
        {...props}
      />
    </Suspense>
  );
}
