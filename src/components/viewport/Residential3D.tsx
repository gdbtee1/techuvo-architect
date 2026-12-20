import LiveEstimateV8019 from "../estimating/LiveEstimateV8019";
import MobileWalkControlsV51 from "./MobileWalkControlsV51";
import {Suspense} from "react";
// TECHUVO_ROOF_LOADING_ISOLATION_V46B
import {resolveLightingStudioV45}
  from "../../engine/lighting/lightingStudioV8016B45";
import WallJunctionsV8016B38 from "./WallJunctionsV8016B38";
import {wallCoreFinishV34} from "../../engine/lighting/wallFinishContinuityV8016B34";
import AdaptiveResolutionV8016B30 from "./AdaptiveResolutionV8016B30";
import PerformanceProfilerV8016B29 from "./PerformanceProfilerV8016B29";
import WindowDaylightV8016B24 from "./WindowDaylightV8016B24";
import {floorColorAuditV8016B16,floorSelectionVisibleV8016B16} from "../../engine/lighting/floorColorAuditV8016B16";
import {finishUsesWallFacesV8016B5} from '../../engine/geometry/floorFinishBoundsV8016B5';
import {DEFAULT_RENDER_PRESET_V774,type RenderExportPresetV774} from '../../engine/render/renderQualityV774';
import type {SiteDisplayModeV75} from '../../engine/site/siteVisualsV75';
import SiteEnvironmentV74 from "./environment/SiteEnvironmentV74";
import SkyAtmosphereV772 from "./environment/SkyAtmosphereV772";
import {resolvedSiteVisualsV75} from "../../engine/site/siteVisualsV75";
import SiteControlsV74 from "./environment/SiteControlsV74";
import ExteriorPlatformControlsV76 from './ExteriorPlatformControlsV76';
import DirectWallHandlesV804 from './DirectWallHandlesV804';
import {defaultSiteV74,sitePlanWallsV74} from "../../engine/site/siteModelV74";
import RenderCaptureBridgeV74 from "./environment/RenderCaptureBridgeV74";
// TECHUVO_INTERIOR_REALISM_V45
import TemplateExteriorFeatures3D from "./TemplateExteriorFeatures3D";
import { publishPlanCameraPose } from "../../engine/viewport/planCameraSync";
import { canCaptureNavigationKeyV73M, isFormFieldV73M, nextFreeLookV73M, navigationIntentV73M } from "../../engine/viewport/editNavigationV73M";
// TECHUVO_CEILING_OVERLAP_DIAGNOSTIC_V1
const SHOW_GENERATED_CEILINGS_DEBUG = false;

import {
  getStaircaseOpeningRect,
} from "../../engine/geometry/stairOpeningGeometry";


import {
  subtractFloorSurfaceOpenings,
} from "../../engine/geometry/floorSurfaceCutouts";

import { InteractiveDoor } from "./doors/InteractiveDoor";
import { wallArcSegments, wallSolidSections } from "../../engine/geometry/curvedWall";
import ArchitecturalRoof from "./architecture/ArchitecturalRoof";
import ReactiveBuildingRoofV10 from "./ReactiveBuildingRoofV10"; // TECHUVO_ENVELOPE_V10_INTEGRATION
import TemplateMultiRoof3D, { isMultiRoofPlan } from "./TemplateMultiRoof3D"; // TECHUVO_MULTIZONE_REAL_ROOF_V6
import EditableStaircases3D from "./EditableStaircases3D";
import StairSelectionSurfacesV48 from "./StairSelectionSurfacesV48";
import StairPlacementHandlesV23 from "./StairPlacementHandlesV23";
// TECHUVO_MULTILEVEL_STRUCTURE_V1
import MultiLevelStructure from "./MultiLevelStructure";
import {compileLevelCutoutsV53, isFloorVoidV73B} from "../../engine/geometry/levelCutoutParityV53";
import { createStairFloorFinishV26 } from "../../engine/geometry/stairFloorFinishV26"; // TECHUVO_STAIR_FLOOR_FINISH_PARITY_V26
import type {FloorRect as FloorRectV26} from "../../engine/geometry/stairOpeningGeometry";
import type { FloorOpeningV24 } from "../../engine/geometry/linkedStairVoidsV24";
import BuildingCeilingsV41 from "./BuildingCeilingsV41";
import { ExploreSelectionSurfacesV42, ExploreEditPanelV42 } from "./ExploreEditingV42";
import BuildingCeilingsV10 from "./BuildingCeilingsV10"; // TECHUVO_SHARED_CEILINGS_AND_SLABS_V9
import ActiveLevelColliders from "./ActiveLevelColliders";
import ShapedWindowV43 from "./ShapedWindowV43";
import {GlassQualityProviderV773,WindowGlassMaterialV773,WindowFrameMaterialV773} from "./WindowMaterialsV773";
import {ShapedWallFaceV43} from "./ShapedWallV43";
import {hasShapedWindowV43} from "../../engine/geometry/shapedWallGeometryV73OR3";
import ArchitecturalSurfaceMaterial from "./ArchitecturalSurfaceMaterial";

import SceneObjects3D from "./SceneObjects3D";
import ArchitecturalEnvironment from "./environment/ArchitecturalEnvironment";
import { RoomLightingV45, PbrReflectionProbeV45, type LightingQualityV45 } from "./LightingRealismV45";
import VisualQualityControllerV77 from './VisualQualityControllerV77';
import {resolveVisualQualityV77, type VisualQualityV77} from '../../engine/lighting/visualQualityV77';
import ArchitecturalBaseboardsV45 from "./ArchitecturalBaseboardsV45";
/* TECHUVO CAMERA FRAMING V2 */
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { detectPlanarRooms } from "../../engine/geometry/planarRooms";
import {compileLevelSlabAssemblyV73P} from "../../engine/geometry/slabConstructionV73P";
import SlabBoundaryGhost3DV73Q2 from './SlabBoundaryGhost3DV73Q2';
import {startSlabDraft3DV73Q2,staleSlabDraft3DV73Q2,
  type SlabBoundaryDraft3DV73Q2} from '../../engine/geometry/slabBoundary3DSessionV73Q2';
import {reviewSlabBoundaryV73Q,moveSlabVertexV73Q,insertSlabVertexV73Q,
  removeSlabVertexV73Q} from '../../engine/geometry/slabBoundaryEditV73Q';
import {ActiveLevelSlabsV67B} from "./MultiLevelStructure";
import type { PlanarRoom } from "../../engine/geometry/planarRooms";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { useRapier, Physics } from "@react-three/rapier";
import {
  OrbitControls,
  useTexture,
} from "@react-three/drei";

import { useArchitectStore } from "../../store/useArchitectStore";
import { pickWalkthroughSpawn } from "../../engine/architecture/walkthroughSpawn";
import { rectangularWallSections } from "../../engine/geometry/rectangularWallSections";
import type {
  Wall,
  Opening,
  ArchitecturalSpace,
} from "../../types/architecture";
import {finishedFloorYV67,localFinishOffsetV67} from "../../engine/geometry/verticalAssemblyV67";
import {RuntimeMeshAuditV72, type V72RuntimeReport} from "./RuntimeMeshAuditV72";
// TECHUVO_V73F_OPTIONAL_STAIR_CONSTRUCTION_GHOST
import StairCoreGhostV73F from "./StairCoreGhostV73F";
import {compileStairCoreConstructionV73E} from "../../engine/geometry/stairCoreConstructionV73E";
import type {CoreSpecV73D} from "../../engine/geometry/stairCorePlannerV73D";
import StairCoreDragHandleV73G from "./StairCoreDragHandleV73G";
import StairCoreDraftControlsV73J from "./StairCoreDraftControlsV73J";
import {compileStairCutTilesV73J} from "../../engine/geometry/stairCoreCutTilesV73J";
import {reviewStairCorePlacementV73G} from "../../engine/geometry/stairCorePlacementV73G";
import {collectStairCoreLevelEvidenceV73H} from "../../engine/geometry/stairCoreEvidenceV73H";
import {assessStairCoreCommitGateV73H} from "../../engine/geometry/stairCoreCommitGateV73H";
import StairCorePhysicalProofV73I from "./StairCorePhysicalProofV73I";
import StairCatalogGhostV73K from './StairCatalogGhostV73K';
import SlabOpeningGhostV73K from './SlabOpeningGhostV73K';
import SlabCutDrawGhostV73Q3 from './SlabCutDrawGhostV73Q3';
import SlabCutPlanViewV73Q4 from './SlabCutPlanViewV73Q4';
import SlabDroneCameraV73Q5, {type SlabDronePresetV73Q5} from './SlabDroneCameraV73Q5';
import {resolveDroneContextV73Q6,type DroneContextModeV73Q6}
  from '../../engine/geometry/droneLevelVisibilityV73Q6';
import {useSlabCutDrawV73Q3} from '../../store/useSlabCutDrawV73Q3';
import ConstructionXRayV73L from './ConstructionXRayV73L';
import {selectXRayLevelsV73L,type XRayScopeV73L} from '../../engine/geometry/xrayConstructionV73L';
import {nearestLowerLevelV73N} from '../../engine/geometry/naturalLowerLevelV73N';
import {nearestUpperLevelV73O} from '../../engine/geometry/adjacentRealLevelsV73O';
import WallSideFinishesV73O from './WallSideFinishesV73O';

/* TECHUVO_SHARED_3D_WALL_SELECTION_V1 */
function ArchitecturalWall({
  wall,
  openings,
  selected,
  interactive,
  edit3D = false,
  onSelect,
}: {
  wall: Wall;
  openings: Opening[];
  selected: boolean;
  interactive: boolean;
  edit3D?: boolean;
  onSelect: (id: string) => void;
}) {
  const dx = wall.end.x - wall.start.x;
  const dz = wall.end.y - wall.start.y;
  const length = Math.hypot(dx, dz);

  if (length < 0.001) return null;

  const centerX = (wall.start.x + wall.end.x) / 2;
  const centerZ = (wall.start.y + wall.end.y) / 2;
  const rotation = -Math.atan2(dz, dx);


  const validOpenings = openings
    .filter((opening) => opening.wallId === wall.id)
    .filter((opening) => {
      const left = opening.offset - opening.width / 2;
      const right = opening.offset + opening.width / 2;

      return (
        left >= 0 &&
        right <= length &&
        opening.sillHeight >= 0 &&
        opening.sillHeight + opening.height <= wall.height
      );
    })
    .sort((a, b) => a.offset - b.offset);

  function wallBox(
    key: string,
    x: number,
    bottom: number,
    width: number,
    height: number
  ) {
    if (width <= 0.001 || height <= 0.001) return null;

    return (
      <mesh
        key={key}
        position={[x, bottom + height / 2, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width, height, wall.thickness]} />
        <ArchitecturalSurfaceMaterial finish={wallCoreFinishV34(wall)}
          width={width} height={height} selected={selected} />
        <WallSideFinishesV73O
          wall={wall}
          width={width}
          height={height}
          depth={wall.thickness}
          sectionX={x}
          sectionY={bottom+height/2}
        />
      </mesh>
    );
  }

  const pieces: React.ReactNode[] = [];
  const shaped = hasShapedWindowV43(wall,openings);
  const sharedSections = shaped?[]:rectangularWallSections(wall, openings);

  validOpenings.forEach((opening) => {
    const frameWidth = opening.trimProfile === "minimal" ? 0.027 : opening.trimProfile === "craftsman" ? 0.095 : 0.055;

    // TECHUVO_REAL_HINGED_DOOR_V1
    // Attach a real door model to the existing wall opening.
    if (opening.type === "door" && !wall.curveControl) {
      pieces.push(
        <group
          key={`door-model-${opening.id}`}
          position={[
            opening.offset - length / 2,
            opening.sillHeight,
            0
          ]}
        >
          <InteractiveDoor
            modelUrl={`${import.meta.env.BASE_URL}assets/doors/interior/hinged-door.glb`}
            kind="hinged"
            width={opening.width}
            height={opening.height}
            openingId={opening.id}
            disableInteraction={edit3D}
            finish={opening.doorFinish}
            design={opening.doorDesignV48 ?? "classic"}
          />
        </group>
      );
    }


    if(opening.type === "window" && opening.shapePoints?.length && !wall.curveControl){
      pieces.push(<group key={`custom-window-${opening.id}`} position={[opening.offset-length/2,0,0]}>
        <ShapedWindowV43 opening={opening}/>
      </group>);
      return;
    }

    // Prevent overlapping geometry if old data is invalid.

    const frameDepth = wall.thickness + 0.035;
    const baseY = opening.sillHeight;
    const localX = opening.offset - length / 2;

    // Profile is parametric; opening geometry still comes from the canonical plan cutout.
    if (opening.trimProfile === "craftsman") {
      pieces.push(<mesh key={`craftsman-cap-${opening.id}`} position={[localX, baseY + opening.height + 0.058, 0]} castShadow>
        <boxGeometry args={[opening.width + 0.27, 0.105, frameDepth + 0.05]} />
        <WindowFrameMaterialV773 finish={opening.trimFinish}/>
      </mesh>);
    }
    // Basic opening surround.
    pieces.push(
      <group key={`frame-${opening.id}`}>
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[
              localX + side * (opening.width / 2),
              baseY + opening.height / 2,
              0,
            ]}
            castShadow
          >
            <boxGeometry
              args={[frameWidth, opening.height, frameDepth]}
            />
            <WindowFrameMaterialV773 finish={opening.trimFinish}/>
          </mesh>
        ))}

        <mesh
          position={[
            localX,
            baseY + opening.height,
            0,
          ]}
          castShadow
        >
          <boxGeometry
            args={[opening.width + frameWidth, frameWidth, frameDepth]}
          />
          <WindowFrameMaterialV773 finish={opening.trimFinish}/>
        </mesh>

        {opening.type === "window" && (
          <>
            <mesh
              position={[
                localX,
                baseY + opening.height / 2,
                0,
              ]}
            >
              <boxGeometry
                args={[
                  opening.width - frameWidth,
                  opening.height - frameWidth,
                  0.014,
                ]}
              />
              <WindowGlassMaterialV773 glazing={opening.glazing}/>
            </mesh>

            {/* Parametric glass dividers: actual 3D muntins, not a texture overlay. */}
            {opening.windowDivisions !== undefined && opening.windowDivisions !== "single" && (
              <mesh position={[localX, baseY + opening.height / 2, 0.03]} castShadow>
                <boxGeometry args={[0.022, opening.height, frameDepth + 0.02]} />
                <WindowFrameMaterialV773 finish={opening.trimFinish}/>
              </mesh>
            )}
            {opening.windowDivisions === "six-lite" && [1,2].map(row => (
              <mesh key={row} position={[localX, baseY + opening.height * row / 3, 0.03]} castShadow>
                <boxGeometry args={[opening.width, 0.022, frameDepth + 0.02]} />
                <WindowFrameMaterialV773 finish={opening.trimFinish}/>
              </mesh>
            ))}
            <mesh position={[localX, baseY, 0]}>
              <boxGeometry
                args={[
                  opening.width + frameWidth,
                  frameWidth,
                  frameDepth,
                ]}
              />
              <WindowFrameMaterialV773 finish={opening.trimFinish}/>
            </mesh>
          </>
        )}
      </group>
    );

  });


  if (shaped) pieces.push(<ShapedWallFaceV43 key={`shaped-cut-${wall.id}`} wall={wall} openings={openings} selected={selected}/>);
  if (!wall.curveControl) {
    sharedSections.forEach((block, index) => {
      pieces.push(
        wallBox(
          `shared-solid-${index}`,
          block.x,
          block.y - block.height / 2,
          block.width,
          block.height
        )
      );
    });
  }

  if (wall.curveControl) {
    const segments = wallArcSegments(wall);
    const sections = wallSolidSections(wall, openings);

    return (
      <group onClick={(event) => {
        if (!interactive) return;
        event.stopPropagation();
        onSelect(wall.id);
      }}>
        {segments.flatMap((segment, segmentIndex) =>
          sections.flatMap((section, sectionIndex) => {
            const from = Math.max(segment.from, section.from);
            const to = Math.min(segment.to, section.to);

            if (to - from <= 0.001) return [];

            const a = (from - segment.from) / segment.length;
            const b = (to - segment.from) / segment.length;

            const x1 = segment.start.x +
              (segment.end.x - segment.start.x) * a;
            const z1 = segment.start.y +
              (segment.end.y - segment.start.y) * a;

            const x2 = segment.start.x +
              (segment.end.x - segment.start.x) * b;
            const z2 = segment.start.y +
              (segment.end.y - segment.start.y) * b;

            const width = Math.hypot(x2 - x1, z2 - z1);
            const height = section.top - section.bottom;

            return [
              <mesh
                key={`${segmentIndex}-${sectionIndex}`}
                position={[
                  (x1 + x2) / 2,
                  (section.bottom + section.top) / 2,
                  (z1 + z2) / 2
                ]}
                rotation={[0, -Math.atan2(z2 - z1, x2 - x1), 0]}
                castShadow
                receiveShadow
              >
                <boxGeometry
                  args={[width + 0.002, height, wall.thickness]}
                />
                <ArchitecturalSurfaceMaterial
                  finish={wallCoreFinishV34(wall)}
                  width={width}
                  height={height}
                  selected={selected}
                />
                <WallSideFinishesV73O wall={wall} width={width+0.002} height={height} depth={wall.thickness}/>
              </mesh>
            ];
          })
        )}
      </group>
    );
  }

  return (
    <group
      onClick={(event) => {
        if (!interactive) return;
        event.stopPropagation();
        onSelect(wall.id);
      }}
      position={[centerX, 0, centerZ]}
      rotation={[0, rotation, 0]}
    >
      {pieces}
    </group>
  );
}

// TECHUVO_V26_ACTIVE_FLOOR_OPENINGS
function useActiveFloorOpeningsV26(): { legacy: FloorRectV26[]; linked: FloorOpeningV24[] } {
  const plan = useArchitectStore(state => state.plan);
  return useMemo(() => compileLevelCutoutsV53(plan, plan.activeLevelId ?? ""), [plan]);
}

function ArchitecturalFloor({
  room,wallMasks,
}: {
  room: PlanarRoom;
  wallMasks: {x:number;y:number}[][];
}) {
  // TECHUVO_FALLBACK_FLOOR_CUTOUTS_V1
  const [baseColor, baseNormal, baseRoughness] = useTexture([
    `${import.meta.env.BASE_URL}materials/wood-floor/WoodFloor051_1K-JPG_Color.jpg`,
    `${import.meta.env.BASE_URL}materials/wood-floor/WoodFloor051_1K-JPG_NormalGL.jpg`,
    `${import.meta.env.BASE_URL}materials/wood-floor/WoodFloor051_1K-JPG_Roughness.jpg`,
  ]);

  const [colorMap, normalMap, roughnessMap] = useMemo(() => {
    const maps = [
      baseColor.clone(),
      baseNormal.clone(),
      baseRoughness.clone(),
    ];

    maps[0].colorSpace = THREE.SRGBColorSpace;

    for (const texture of maps) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
    }

    return maps;
  }, [baseColor, baseNormal, baseRoughness]);

  
  const { legacy, linked } = useActiveFloorOpeningsV26();
  const geometry = useMemo(() =>
    createStairFloorFinishV26(room.points, legacy, linked, 2,wallMasks),
    [room.points, legacy, linked,wallMasks]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const audit=floorColorAuditV8016B16(true,typeof window!=="undefined"?window.location.search:"");
  return (
    <mesh
      geometry={geometry}
      // Parent group already owns the level elevation; keep child local.
      position={[0, localFinishOffsetV67(), 0]}
      receiveShadow
    >
      {audit==="albedo"?<meshBasicMaterial color="#ffffff" map={colorMap} side={THREE.DoubleSide} toneMapped={false} fog={false}/>:<meshStandardMaterial
        color="#ffffff"
        map={colorMap}
        envMapIntensity={audit==="no-env"?0:1}
        fog={audit!=="no-fog" && audit!=="no-fog-tone"}
        toneMapped={audit!=="no-tone" && audit!=="no-fog-tone"}
        normalMap={audit==="no-normal"?null:normalMap}
        normalScale={new THREE.Vector2(0.65, 0.65)}
        roughnessMap={roughnessMap}
        roughness={1}
        metalness={0}
        side={THREE.DoubleSide}
      />}
    </mesh>
  );
}


type CameraView = "overview" | "top" | "interior" | "exterior";



// TECHUVO_PHYSICAL_WALKTHROUGH_V1
function WalkthroughController({
  walls,
  openings,
  plan,
  editing,
}: {
  walls: Wall[];
  openings: Opening[];
  plan: import("../../types/architecture").FloorPlan;
  editing: boolean;
}) {
  void openings;

  const { camera, gl } = useThree();
  const { world, rapier } = useRapier();

  const controllerRef = useRef<
    ReturnType<typeof world.createCharacterController> | null
  >(null);

  const colliderRef = useRef<
    ReturnType<typeof world.createCollider> | null
  >(null);

  const keys = useRef(new Set<string>());

  // TECHUVO_TOUCH_WALK_V51
  const touchMoveV51 = useRef({x:0,z:0});
  // Right-mouse drag is free-look while the edit panel remains selectable.
  // No second camera/controller/collider is ever created for this mode.
  const freeLookHeldV73M = useRef(false);
  const yaw = useRef(0);
  const pitch = useRef(0);
  const velocityY = useRef(0);
  const spawnRef = useRef<ReturnType<typeof pickWalkthroughSpawn> | null>(null);

  const EYE_OFFSET = 0.78;
  const WALK_SPEED = 1.6;
  const RUN_SPEED = 3.5;
  const GRAVITY = -9.81;
  const TERMINAL_VELOCITY = -35;

  // TECHUVO_V60_SINGLE_PLAYER_LIFECYCLE
  // Resolve spawn and create its controller/collider in the SAME effect.
  // The previous split effects could permanently skip collider creation when
  // the first room was not yet available. Only reinitialize when switching
  // properties, NOT for active editing level changes or ordinary wall edits.
  // TECHUVO_CAMERA_INITIALIZATION_V8016B37
  useLayoutEffect(() => {
    const heldKeys = keys.current;
    // TECHUVO_PLAYER_LIFECYCLE_V42
    console.warn("[V42 PLAYER INITIALIZED]", {
      project: plan.id,
      level: plan.activeLevelId,
      previousCamera: camera.position.toArray()
    });

    const spawn = pickWalkthroughSpawn(plan, walls);
    spawnRef.current = spawn;
    const cameraHeight = spawn.elevation + 1.7;
    camera.position.set(spawn.x, cameraHeight, spawn.z);
    // Set the Euler order via Three.js API, not direct assignment to an R3F camera hook value.
    // The spawn quaternion is assigned immediately below, preserving the same orientation.
    camera.rotation.reorder("YXZ");
    yaw.current = spawn.yaw;
    pitch.current = 0;
    velocityY.current = 0;
    camera.quaternion.setFromEuler(new THREE.Euler(0, spawn.yaw, 0, "YXZ"));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    const controller = world.createCharacterController(0.01);
    controller.enableAutostep(0.32, 0.18, true);
    controller.enableSnapToGround(0.25);
    controller.setMaxSlopeClimbAngle(Math.PI / 4);
    controller.setMinSlopeSlideAngle(Math.PI / 3);

    // Capsule(halfHeight=.68, radius=.22): center is 0.92 m above the
    // floor, its base sits 0.02 m above the surface at initial spawn.
    const collider = world.createCollider(
      rapier.ColliderDesc.capsule(0.68, 0.22).setTranslation(
        spawn.x, cameraHeight - EYE_OFFSET, spawn.z,
      ),
    );
    controllerRef.current = controller;
    colliderRef.current = collider;
    console.info("[TECHUVO V60 EXPLORE SPAWN]", spawn.roomName, {
      x: spawn.x, z: spawn.z, floorY: spawn.elevation,
      clearance: spawn.nearestWallMeters,
    });

    return () => {
      controllerRef.current = null;
      colliderRef.current = null;
      spawnRef.current = null;
      heldKeys.clear();
      console.warn("[V42 PLAYER DESTROYED]", {
        project: plan.id,
        camera: camera.position.toArray()
      });

      world.removeCharacterController(controller);
      world.removeCollider(collider, true);
    };
    // V80.16C: active editing level is not player location. Preserve the
    // capsule and camera across selection; a new property still respawns.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, rapier, camera, plan.id]);

  // TECHUVO_V73M_WALK_DURING_EDIT: the single Rapier character also serves
  // unlocked editing. Right-button mouse look does not acquire pointer lock;
  // left-button picks/drags remain reserved for design handles.
  useEffect(() => {
    const element = gl.domElement;
    const pressed = keys.current;
    const lookHeld = freeLookHeldV73M;

    function updateLook(dx: number, dy: number) {
      const next = nextFreeLookV73M(yaw.current, pitch.current, dx, dy);
      yaw.current = next.yaw;
      pitch.current = next.pitch;
      camera.quaternion.setFromEuler(
        new THREE.Euler(pitch.current, yaw.current, 0, "YXZ"),
      );
    }

    function onTouchWalkV51(event: Event) {
      const detail = (event as CustomEvent<{
        kind: "move" | "look";
        x: number;
        y: number;
      }>).detail;

      if (!detail || !editing ||
          useSlabCutDrawV73Q3.getState().draft) {
        touchMoveV51.current = {x:0,z:0};
        return;
      }

      if (!Number.isFinite(detail.x) ||
          !Number.isFinite(detail.y)) return;

      if (detail.kind === "move") {
        touchMoveV51.current = {
          x: Math.max(-1, Math.min(1, detail.x)),
          z: Math.max(-1, Math.min(1, detail.y))
        };
      } else if (detail.kind === "look") {
        updateLook(detail.x, detail.y);
      }
    }

    window.addEventListener(
      "techuvo:touch-walk-v51",
      onTouchWalkV51
    );


    // TECHUVO_SWIPE_LOOK_V55
    let swipeV55: {
      id:number;
      startX:number;
      startY:number;
      x:number;
      y:number;
      moved:boolean;
    } | null = null;

    let suppressClickV55=false;

    function touchStartV55(event:PointerEvent) {
      if(event.pointerType!=="touch" || !editing)return;
      if(useSlabCutDrawV73Q3.getState().draft)return;

      const state=useArchitectStore.getState();

      // Preserve native editing gestures while a surface is selected.
      if(state.selectedWallId || state.selectedOpeningId ||
         state.selectedSpaceId || state.selectedBuildingSurfaceV44 ||
         state.selectedStairId || state.selectedObjectId)return;

      suppressClickV55=false;

      swipeV55={
        id:event.pointerId,
        startX:event.clientX,
        startY:event.clientY,
        x:event.clientX,
        y:event.clientY,
        moved:false
      };
    }

    function touchMoveV55(event:PointerEvent) {
      const swipe=swipeV55;
      if(!swipe || swipe.id!==event.pointerId)return;

      if(Math.hypot(
        event.clientX-swipe.startX,
        event.clientY-swipe.startY
      )>9)swipe.moved=true;

      if(swipe.moved) {
        event.preventDefault();
        event.stopImmediatePropagation();

        updateLook(
          (event.clientX-swipe.x)*1.5,
          (event.clientY-swipe.y)*1.5
        );

        suppressClickV55=true;
      }

      swipe.x=event.clientX;
      swipe.y=event.clientY;
    }

    function touchEndV55(event:PointerEvent) {
      if(swipeV55?.id===event.pointerId)swipeV55=null;
    }

    function preventSwipeClickV55(event:MouseEvent) {
      if(!suppressClickV55)return;
      event.preventDefault();
      event.stopImmediatePropagation();
      suppressClickV55=false;
    }

    element.addEventListener("pointerdown",touchStartV55,true);
    element.addEventListener("pointermove",touchMoveV55,true);
    window.addEventListener("pointerup",touchEndV55,true);
    window.addEventListener("pointercancel",touchEndV55,true);
    element.addEventListener("click",preventSwipeClickV55,true);

    function onMouseMove(event: MouseEvent) {
      // V73Q5 drone controls the shared render camera during contextual cut review.
      if (useSlabCutDrawV73Q3.getState().draft?.view === '3d') return;
      const locked = document.pointerLockElement === element;
      if (locked || (editing && lookHeld.current)) {
        updateLook(event.movementX, event.movementY);
      }
    }

    function onSecondaryDown(event: MouseEvent) {
      if (useSlabCutDrawV73Q3.getState().draft?.view === '3d') return;
      if (!editing || event.button !== 2 || document.pointerLockElement === element) return;
      // Prevent right-click from selecting or dragging a construction element.
      event.preventDefault();
      event.stopImmediatePropagation();
      lookHeld.current = true;
    }

    function onSecondaryUp(event: MouseEvent) {
      if (event.button === 2) lookHeld.current = false;
    }

    function onContextMenu(event: MouseEvent) {
      if (editing) event.preventDefault();
    }

    function onViewportDown(event: PointerEvent) {
      if (useSlabCutDrawV73Q3.getState().draft?.view === '3d') return;
      if (!editing) return;
      // Clicking back into the viewport intentionally exits numeric editing.
      const active = document.activeElement;
      if (isFormFieldV73M(active) && active instanceof HTMLElement) active.blur();
      if (event.button === 2) {
        // Pointer events fire before mousedown. Intercept in capture phase so
        // R3F selection/vertex handles never treat free-look as an edit gesture.
        event.preventDefault();
        event.stopImmediatePropagation();
        lookHeld.current = true;
      }
    }

    function onKeyDown(event: KeyboardEvent) {

      // TECHUVO_WALK_INPUT_AUDIT_V46B
      if (
        new URLSearchParams(window.location.search)
          .get("walkAudit") === "on" &&
        ["KeyW","KeyA","KeyS","KeyD"].includes(event.code) &&
        !event.repeat
      ) {
        const locked = document.pointerLockElement === element;

        const typing = isFormFieldV73M(event.target) ||
          isFormFieldV73M(document.activeElement);

        const shortcut =
          event.ctrlKey || event.metaKey || event.altKey;

        console.info("[V46 WALK INPUT]", {
          key:event.code,
          editing,
          pointerLocked:locked,
          typing,
          shortcut,
          slabDraftActive:Boolean(
            useSlabCutDrawV73Q3.getState().draft
          ),
          accepted:canCaptureNavigationKeyV73M(event.code,{
            editing,
            pointerLocked:locked,
            typing,
            shortcut
          })
        });
      }

      // V73Q5: Slab Cut plan AND drone modes own WASD; never move the character.
      if (useSlabCutDrawV73Q3.getState().draft) {
        pressed.clear(); return;
      }
      const locked = document.pointerLockElement === element;
      if (!canCaptureNavigationKeyV73M(event.code, {
        editing,
        pointerLocked: locked,
        typing: isFormFieldV73M(event.target) || isFormFieldV73M(document.activeElement),
        shortcut: event.ctrlKey || event.metaKey || event.altKey,
      })) return;
      event.preventDefault();
      pressed.add(event.code);
    }

    function onKeyUp(event: KeyboardEvent) {
      pressed.delete(event.code);
    }

    function clearNavigation() {
      pressed.clear();
      lookHeld.current = false;
      touchMoveV51.current = {x:0,z:0};
    }

    function onUnlock() {
      if (document.pointerLockElement !== element) pressed.clear();
    }

    function onClick() {
      if (editing || window.matchMedia("(pointer: coarse)").matches) return;
      if (document.pointerLockElement !== element) {
        void element.requestPointerLock().catch(() => {});
      }
    }

    function onFocusIn(event: FocusEvent) {
      if (isFormFieldV73M(event.target)) clearNavigation();
    }

    element.addEventListener("click", onClick);
    element.addEventListener("pointerdown", onViewportDown, true);
    element.addEventListener("mousedown", onSecondaryDown, true);
    element.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onSecondaryUp);
    document.addEventListener("focusin", onFocusIn);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearNavigation);
    document.addEventListener("pointerlockchange", onUnlock);
    return () => {
      window.removeEventListener(
        "techuvo:touch-walk-v51",
        onTouchWalkV51
      );
      touchMoveV51.current = {x:0,z:0};

      element.removeEventListener("pointerdown",touchStartV55,true);
      element.removeEventListener("pointermove",touchMoveV55,true);
      window.removeEventListener("pointerup",touchEndV55,true);
      window.removeEventListener("pointercancel",touchEndV55,true);
      element.removeEventListener("click",preventSwipeClickV55,true);

      element.removeEventListener("click", onClick);
      element.removeEventListener("pointerdown", onViewportDown, true);
      element.removeEventListener("mousedown", onSecondaryDown, true);
      element.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onSecondaryUp);
      document.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearNavigation);
      document.removeEventListener("pointerlockchange", onUnlock);
      clearNavigation();
      if (document.pointerLockElement === element) document.exitPointerLock();
    };
  }, [camera, gl, editing]);

  useFrame((_, delta) => {
    // V73Q5: Freeze the sole Rapier player while plan/drone editor owns the camera.
    if (useSlabCutDrawV73Q3.getState().draft) {
      keys.current.clear();
      touchMoveV51.current = {x:0,z:0};
      velocityY.current=0; return;
    }
    const controller = controllerRef.current;
    const collider = colliderRef.current;

    if (!controller || !collider) return;

    const dt = Math.min(delta, 0.05);

    const movement = new THREE.Vector3();

    const navigationActiveV73M = editing || document.pointerLockElement === gl.domElement;
    const intentV73M = navigationIntentV73M(keys.current, navigationActiveV73M);
    movement.set(
      intentV73M.x + (editing ? touchMoveV51.current.x : 0),
      0,
      intentV73M.z + (editing ? touchMoveV51.current.z : 0)
    );
    // Keyboard look also works without pointer capture, e.g. on a trackpad.
    if (navigationActiveV73M && (
      keys.current.has("ArrowLeft") || keys.current.has("ArrowRight") ||
      keys.current.has("ArrowUp") || keys.current.has("ArrowDown")
    )) {
      const look = nextFreeLookV73M(yaw.current, pitch.current,
        (Number(keys.current.has("ArrowRight")) - Number(keys.current.has("ArrowLeft"))) * dt * 650,
        (Number(keys.current.has("ArrowDown")) - Number(keys.current.has("ArrowUp"))) * dt * 650,
      );
      yaw.current = look.yaw;
      pitch.current = look.pitch;
      camera.quaternion.setFromEuler(new THREE.Euler(pitch.current, yaw.current, 0, "YXZ"));
    }

    if (movement.lengthSq() > 0) {
      movement.normalize();
      movement.applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        yaw.current
      );
    }

    const sprint = intentV73M.sprint;

    const speed = sprint ? RUN_SPEED : WALK_SPEED;

    if (controller.computedGrounded() && velocityY.current < 0) {
      velocityY.current = -0.5;
    }

    velocityY.current = Math.max(
      TERMINAL_VELOCITY,
      velocityY.current + GRAVITY * dt
    );

    controller.computeColliderMovement(collider, {
      x: movement.x * speed * dt,
      y: velocityY.current * dt,
      z: movement.z * speed * dt,
    });

    // TECHUVO_COLLISION_DIAGNOSTIC_V1
    const requestedMovement = {
      x: movement.x * speed * dt,
      y: velocityY.current * dt,
      z: movement.z * speed * dt,
    };

    // TECHUVO_COLLIDER_ID_V1
    // Report the colliders encountered during character movement.
    if (movement.lengthSq() > 0) {
      const hits = [];

      for (let i = 0; i < controller.numComputedCollisions(); i++) {
        const collision = controller.computedCollision(i);
        if (!collision) continue;

        const hit = collision.collider;
        if (!hit) continue;
        const parent = hit.parent();

        hits.push({
          handle: hit.handle,
          position: hit.translation(),
          shape: hit.shapeType(),
          halfExtents: hit.halfExtents(),
          parentPosition: parent?.translation(),
          contactNormal: collision.normal1
        });
      }

      if (hits.length > 0) {
        console.log("[TECHUVO COLLIDER IDS]", hits);
      }
    }

    const corrected = controller.computedMovement();

    const requestedHorizontal = Math.hypot(
      requestedMovement.x,
      requestedMovement.z
    );

    const actualHorizontal = Math.hypot(
      corrected.x,
      corrected.z
    );

    if (
      requestedHorizontal > 0.015 &&
      actualHorizontal < requestedHorizontal * 0.25
    ) {
      console.warn(
        "[TECHUVO WALK BLOCKED]",
        {
          playerPosition: collider.translation(),
          requestedMovement,
          correctedMovement: corrected,
          collisions: controller.numComputedCollisions()
        }
      );
    }

    const current = collider.translation();

    collider.setTranslation({
      x: current.x + corrected.x,
      y: current.y + corrected.y,
      z: current.z + corrected.z,
    });

    if (
      controller.computedGrounded() &&
      velocityY.current < 0
    ) {
      velocityY.current = 0;
    }

    let position = collider.translation();
    if (position.y < -3 || !Number.isFinite(position.y) ||
        !Number.isFinite(position.x) || !Number.isFinite(position.z)) {
      console.warn("[V42 PHYSICS RECOVERY]", {
        x: position.x,
        y: position.y,
        z: position.z
      });

      const safe = spawnRef.current;
      if (safe) {
        const recovered = {
          x: safe.x,
          y: safe.elevation + 1.7 - EYE_OFFSET,
          z: safe.z,
        };
        collider.setTranslation(recovered);
        velocityY.current = 0;
        keys.current.clear();
        position = collider.translation();
        console.warn("[TECHUVO V60 WALK RECOVERY] Restored safe spawn", safe.roomName);
      }
    }

    camera.position.set(position.x, position.y + EYE_OFFSET, position.z);
  });

  return null;
}

function CameraController({
  view,
  resetVersion,
  centerX,
  centerZ,
  radius,
  stairCoreDragActiveV73G = false,
}: {
  view: CameraView;
  resetVersion: number;
  centerX: number;
  centerZ: number;
  radius: number;
  stairCoreDragActiveV73G?: boolean;
}) {
  const { camera } = useThree();
  const controls = useRef<OrbitControlsImpl>(null);
  // TECHUVO_RESPONSIVE_2D_AND_FURNITURE_3D_V1: keep orbit movement separate from furniture repositioning.
  const [furnitureDragActive, setFurnitureDragActive] = useState(false);
  const [platformDragActiveV803,setPlatformDragActiveV803]=useState(false);
  const [wallDragActiveV804,setWallDragActiveV804]=useState(false);
  useEffect(()=>{
    const receive=(event:Event)=>setWallDragActiveV804(Boolean((event as CustomEvent<{active:boolean}>).detail?.active));
    window.addEventListener('techuvo:v804:wall-drag',receive);
    return ()=>window.removeEventListener('techuvo:v804:wall-drag',receive);
  },[]);
  useEffect(()=>{
    const receive=(event:Event)=>setPlatformDragActiveV803(Boolean((event as CustomEvent<{active:boolean}>).detail?.active));
    window.addEventListener('techuvo:v803:platform-drag',receive);
    return ()=>window.removeEventListener('techuvo:v803:platform-drag',receive);
  },[]);
  useEffect(() => {
    const onFurnitureDrag = (event: Event) => {
      const detail = (event as CustomEvent<{ active: boolean }>).detail;
      setFurnitureDragActive(Boolean(detail?.active));
    };
    window.addEventListener("techuvo:furniture-drag", onFurnitureDrag);
    return () => window.removeEventListener("techuvo:furniture-drag", onFurnitureDrag);
  }, []);

  useLayoutEffect(() => {
    const d = Math.max(radius, 4);

    const target = new THREE.Vector3(
      centerX,
      0,
      centerZ
    );

    if (view === "top") {
      camera.position.set(
        centerX,
        d * 1.55,
        centerZ + 0.001
      );
    } else if (view === "interior") {
      camera.position.set(
        centerX + d * 0.15,
        Math.max(3.4, d * 0.65),
        centerZ + d * 0.24
      );
    } else {
      camera.position.set(
        centerX + d * 0.82,
        d * 0.95,
        centerZ + d * 1.05
      );
    }

    camera.lookAt(target);
    camera.updateProjectionMatrix();

    if (controls.current) {
      controls.current.target.copy(target);
      controls.current.update();
    }

    camera.updateMatrixWorld(true);
  }, [
    camera,
    view,
    resetVersion,
    centerX,
    centerZ,
    radius,
  ]);

  // TECHUVO_TRACKPAD_ORBIT_V1
  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;

    const element = orbit.domElement;
    if (!element) return;

    const onWheel = (event: WheelEvent) => {
      // Trackpad pinch gestures usually arrive with ctrlKey.
      // Preserve pinch zoom and regular mouse-wheel zoom.
      if (event.ctrlKey || event.deltaMode !== 0 || platformDragActiveV803) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      // Convert two-finger scrolling into orbit rotation.
      const width = Math.max(element.clientWidth, 1);
      const height = Math.max(element.clientHeight, 1);

      const rotateX = (event.deltaX / width) * Math.PI * 2;
      const rotateY = (event.deltaY / height) * Math.PI * 2;

      const spherical = new THREE.Spherical();
      const offset = camera.position.clone().sub(orbit.target);

      spherical.setFromVector3(offset);
      spherical.theta -= rotateX * 1.5;
      spherical.phi -= rotateY * 1.5;
      spherical.makeSafe();

      offset.setFromSpherical(spherical);
      camera.position.copy(orbit.target).add(offset);
      camera.lookAt(orbit.target);
      orbit.update();
    };

    element.addEventListener("wheel", onWheel, {
      passive: false,
      capture: true,
    });

    return () => {
      element.removeEventListener("wheel", onWheel, true);
    };
  }, [camera,platformDragActiveV803]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={!furnitureDragActive && !stairCoreDragActiveV73G && !platformDragActiveV803 && !wallDragActiveV804}
      enableRotate
      enableZoom
      enablePan
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.8}
      zoomSpeed={1.0}
      panSpeed={0.8}
      minDistance={0.5}
      maxDistance={200}
      minPolarAngle={0.05}
      maxPolarAngle={Math.PI - 0.05}
    />
  );
}



// TECHUVO_PERSISTENT_3D_FLOORS_V1
function EditableSpaceFloor({
  space,
  onSelect,
  boundary,
  wallMasks,
  levelElevation,
  selected = false,
  selectable = true,
}: {
  space: ArchitecturalSpace;
  onSelect: (id: string) => void;
  boundary?: ArchitecturalSpace["boundary"];
  wallMasks: {x:number;y:number}[][];
  levelElevation: number;
  selected?: boolean;
  selectable?: boolean;
}) {
  // TECHUVO_EDITABLE_FLOOR_CUTOUTS_V1
  const { legacy, linked } = useActiveFloorOpeningsV26();
const geometry = useMemo(() =>
    createStairFloorFinishV26(boundary ?? space.boundary, legacy, linked, 1,wallMasks),
    [boundary, space.boundary, legacy, linked,wallMasks]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  if (!space.visible || space.boundary.length < 3 || isFloorVoidV73B(space)) {
    return null;
  }

  return (
    <mesh
      geometry={geometry}
      // Always use the owning level, never a stale saved space elevation.
      position={[0, finishedFloorYV67(levelElevation), 0]}
      receiveShadow
      onClick={(event) => {
        if (!selectable) return;
        event.stopPropagation();
        onSelect(space.id);
      }}
    >
      {selected && <mesh geometry={geometry} position={[0,0.012,0]} renderOrder={10}>
        <meshBasicMaterial color="#00d2e0" transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide}/>
      </mesh>}
      <ArchitecturalSurfaceMaterial finish={space.floor.materialId}
        width={2 * (space.floor.scale || 1)} height={2 * (space.floor.scale || 1)}
        side={THREE.DoubleSide} tint={space.floor.color}
        surfaceFinishV27={space.floor.surfaceFinishV27} worldUV floorSurface />
    </mesh>
  );
}

// TECHUVO_GENERATED_CEILINGS_V1
// Derived from the same spaces/rooms used by AI templates and the floor renderer.
// Kept out of the persisted schema: every new generated home receives ceilings automatically.
function FinishedCeiling({
  floorOpenings,
  boundary,
  elevation,
  keyHeight,
}: {
  floorOpenings: import("../../engine/geometry/stairOpeningGeometry").FloorRect[];
  boundary: { x: number; y: number }[];
  elevation: number;
  keyHeight: number;
}) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    for (const [index, point] of boundary.entries()) {
      if (index === 0) shape.moveTo(point.x, point.y);
      else shape.lineTo(point.x, point.y);
    }
    shape.closePath();
    const result = new THREE.ShapeGeometry(shape);
    result.rotateX(Math.PI / 2);
    const cutGeometry = subtractFloorSurfaceOpenings(
      result,
      floorOpenings
    );

    result.dispose();
    return cutGeometry;
  }, [boundary, floorOpenings]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (boundary.length < 3 || keyHeight <= 0) return null;
  return (
    <mesh geometry={geometry} position={[0, elevation + keyHeight - 0.025, 0]} receiveShadow>
      <meshStandardMaterial color="#eeeae2" side={THREE.DoubleSide} roughness={0.94} metalness={0} />
    </mesh>
  );
}

// TECHUVO_PLAN_CAMERA_SYNC_V1
// Publish the ACTIVE Three.js camera, including orbit and physics walkthrough modes.
// Samples at most ten times per second to keep Konva drawing lightweight.
function CameraPlanPublisher() {
  const direction = useRef(new THREE.Vector3());
  const previous = useRef<{
    time: number; x: number; y: number; z: number;
    dx: number; dz: number; topDown: boolean;
  } | null>(null);

  useEffect(() => () => publishPlanCameraPose(null), []);

  useFrame(({ camera, clock }) => {
    const time = clock.elapsedTime;
    const old = previous.current;
    if (old && time - old.time < 0.10) return;

    camera.getWorldDirection(direction.current);
    const { x, y, z } = camera.position;
    const horizontal = Math.hypot(direction.current.x, direction.current.z);
    const topDown = horizontal < 0.04;
    const dx = topDown ? (old?.dx ?? 0) : direction.current.x / horizontal;
    const dz = topDown ? (old?.dz ?? -1) : direction.current.z / horizontal;

    // Preserve time even when the camera is stationary; publish only real changes.
    previous.current = { time, x, y, z, dx, dz, topDown };
    if (old &&
      Math.hypot(x - old.x, y - old.y, z - old.z) < 0.025 &&
      Math.hypot(dx - old.dx, dz - old.dz) < 0.015 &&
      topDown === old.topDown
    ) return;

    publishPlanCameraPose({ x, y, z, forwardX: dx, forwardZ: dz, topDown });
  });
  return null;
}

function ResidentialScene({
  view,
  resetVersion,
  explore,
  displayModeV75,
  qualityV77,
  edit3D,
  directWallEditV804,
  selectionEnabled,
  onEditFeedback,
  onSelectSpace,
  onSelectRoom,
  stairCoreDragActiveV73G = false,
  naturalLowerLevelV73N = null,
  naturalUpperLevelV73O = null,
  droneCutawayV73Q5 = false,
  droneHiddenSlabLevelIdV73Q6 = null,
  droneHiddenCeilingLevelIdV73Q6 = null,
}: {
  view: CameraView;
  resetVersion: number;
  explore: boolean;
  displayModeV75: SiteDisplayModeV75;
  qualityV77: Readonly<VisualQualityV77>;
  edit3D: boolean;
  directWallEditV804: boolean;
  selectionEnabled: boolean;
  onEditFeedback:(value:string)=>void;
  onSelectSpace: (id: string) => void;
  onSelectRoom: (room: PlanarRoom) => void;
  stairCoreDragActiveV73G?: boolean;
  naturalLowerLevelV73N?: string | null;
  naturalUpperLevelV73O?: string | null;
  droneCutawayV73Q5?: boolean;
  droneHiddenSlabLevelIdV73Q6?: string|null;
  droneHiddenCeilingLevelIdV73Q6?: string|null;
}) {
  const walls = useArchitectStore(
    (state) => state.plan.walls
  );

  const openings = useArchitectStore(
    (state) => state.plan.openings
  );

  const plan = useArchitectStore((state) => state.plan);
  const siteV772 = plan.siteV74 ?? defaultSiteV74(sitePlanWallsV74(plan));
  const skyVisualsV772 = resolvedSiteVisualsV75(siteV772.visualsV75);
  const activeSlabCutV73Q3=useSlabCutDrawV73Q3(s=>s.draft);
  const selectedWallId = useArchitectStore((state) => state.selectedWallId);
  const selectedSpaceId = useArchitectStore((state) => state.selectedSpaceId);
  const selectWall = useArchitectStore((state) => state.selectWall);




  const spaces = useMemo(() => plan.spaces ?? [], [plan.spaces]);

  const rooms = useMemo(
    () => detectPlanarRooms(walls),
    [walls]
  );
  const levelElevationV67B = plan.levels?.find(level=>level.id===plan.activeLevelId)?.elevation ?? 0;
  const floorRegionsV67B=useMemo(()=>compileLevelSlabAssemblyV73P(plan,plan.activeLevelId??"legacy",rooms),
    [plan,rooms]);


  // TECHUVO_WALL_CONSTRAINED_FLOORS_V1
  // Match validated enclosed rooms to AI space labels/materials.
  const matchedRoomBoundaries = useMemo(() => {
    const matches = new Map<string, ArchitecturalSpace["boundary"]>();
    const claimedRooms = new Set<string>();

    function centroid(points: { x: number; y: number }[]) {
      const total = points.reduce(
        (sum, point) => ({
          x: sum.x + point.x,
          y: sum.y + point.y,
        }),
        { x: 0, y: 0 }
      );

      return {
        x: total.x / points.length,
        y: total.y / points.length,
      };
    }

    function area(points: { x: number; y: number }[]) {
      return Math.abs(
        points.reduce((sum, point, index) => {
          const next = points[(index + 1) % points.length];

          return sum +
            point.x * next.y -
            next.x * point.y;
        }, 0) / 2
      );
    }

    for (const space of spaces) {
      if (
        space.kind !== "interior" &&
        space.kind !== "garage"
      ) continue;

      if (space.boundary.length < 3) continue;

      const center = centroid(space.boundary);
      const spaceArea = area(space.boundary);

      let best:
        | { id: string; points: ArchitecturalSpace["boundary"]; score: number }
        | undefined;

      for (const room of rooms) {
        if (claimedRooms.has(room.id)) continue;
        if (room.points.length < 3) continue;

        const roomArea = area(room.points);

        if (roomArea < 0.2 || spaceArea < 0.2) continue;

        const roomCenter = centroid(room.points);

        const distance = Math.hypot(
          center.x - roomCenter.x,
          center.y - roomCenter.y
        );

        const areaRatio =
          Math.min(spaceArea, roomArea) /
          Math.max(spaceArea, roomArea);

        // Avoid assigning a room to an unrelated distant enclosure.
        if (distance > 1.5 || areaRatio < 0.45) continue;

        const score = distance + (1 - areaRatio) * 2;

        if (!best || score < best.score) {
          best = {
            id: room.id,
            points: room.points,
            score,
          };
        }
      }

      if (best) {
        matches.set(space.id, best.points);
        claimedRooms.add(best.id);
      }
    }

    return matches;
  }, [rooms, spaces]);

  const bounds = walls.flatMap((wall) => [
    wall.start,
    wall.end,
  ]);

  const centerX = bounds.length
    ? (Math.min(...bounds.map((p) => p.x)) +
        Math.max(...bounds.map((p) => p.x))) / 2
    : 0;

  const centerZ = bounds.length
    ? (Math.min(...bounds.map((p) => p.y)) +
        Math.max(...bounds.map((p) => p.y))) / 2
    : 0;

  return (
    <>
      <ArchitecturalEnvironment plan={plan} modeling={!explore} realistic={qualityV77.realistic}
        shadowMapSizeV77={qualityV77.shadowMapSize} displayModeV75={displayModeV75}
        skyPresetV772={skyVisualsV772.skyPresetV772} />
      <SiteEnvironmentV74 site={siteV772} plan={plan} displayModeV75={displayModeV75} />
      <SkyAtmosphereV772 site={siteV772} realistic={qualityV77.realistic}
        reflections={qualityV77.reflections} />
      {qualityV77.interiorLights && <RoomLightingV45 plan={plan} enabled />}
      <PerformanceProfilerV8016B29 />
      <AdaptiveResolutionV8016B30 enabled={explore} />

      <WindowDaylightV8016B24
        plan={plan}
        enabled={qualityV77.realistic && (
          explore || Boolean(skyVisualsV772.lightingStudioV45)
        )}
      />
      {qualityV77.reflections && siteV772.preset==='studio' && <PbrReflectionProbeV45 enabled />}


      <group name="v72:roof-assembly">
<Suspense fallback={null}>
      <ReactiveBuildingRoofV10 plan={plan} visible={!droneCutawayV73Q5 && (explore || view === "exterior")} fallback={isMultiRoofPlan(plan) ? <TemplateMultiRoof3D plan={plan} visible={!droneCutawayV73Q5 && (explore || view === "exterior")} /> : <ArchitecturalRoof plan={plan} visible={!droneCutawayV73Q5 && (explore || view === "exterior")} />} />
      </Suspense>
</group>
      {/* TECHUVO_TEMPLATE_EXTERIOR_FEATURES_V4 */}
      <TemplateExteriorFeatures3D plan={plan} showSelection={displayModeV75!=='render' && !explore}
        selectable={!explore||edit3D} directEditable={!explore&&displayModeV75!=='render'} />
      {/* Interior ceiling finish is independent of the exterior roofing material.
          Hide in Design for clear roof/floor editing; show in Explore. */}
      {SHOW_GENERATED_CEILINGS_DEBUG && explore && (() => {
        const active = plan.levels?.find(level => level.id === plan.activeLevelId);
        const elevation = active?.elevation ?? 0;
          // TECHUVO_CEILING_STAIR_OPENINGS_V1
          const ceilingOpenings = (active?.staircases ?? [])
            .filter(stair =>
              stair.visible &&
              (plan.levels ?? []).some(target =>
                target.id === stair.destinationLevelId &&
                target.elevation > elevation
              )
            )
            .flatMap(stair => {
              const opening = getStaircaseOpeningRect(stair);
              return opening ? [opening] : [];
            });

        const heights = walls.map(wall => wall.height).filter(height => Number.isFinite(height) && height > 1.7);
        const ceilingHeight = heights.length ? Math.min(...heights) : (active?.height ?? 2.7);
        const covered = new Set(matchedRoomBoundaries.values());
        const voids = spaces.filter(space => /stair(?! landing)|shaft|atrium|void/i.test(space.name));
        const inside = (p: {x:number;y:number}, poly: {x:number;y:number}[]) => {
          let hit = false;
          for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
            const a=poly[i],b=poly[j];
            if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) hit=!hit;
          }
          return hit;
        };
        const containsVoid = (poly: {x:number;y:number}[]) => voids.some(voidSpace => {
          if (!voidSpace.boundary.length) return false;
          const center = voidSpace.boundary.reduce((a,p)=>({x:a.x+p.x,y:a.y+p.y}),{x:0,y:0});
          center.x/=voidSpace.boundary.length;center.y/=voidSpace.boundary.length;
          return inside(center,poly);
        });
        return <group>
          {spaces.filter(space =>
          space.visible && (space.kind === "interior" || space.kind === "garage")
            && space.boundary.length >= 3 && !/stair(?! landing)|shaft|atrium|void/i.test(space.name))
            .map(space => {
              const boundary = matchedRoomBoundaries.get(space.id) ?? space.boundary;
              return containsVoid(boundary) ? null : <FinishedCeiling key={space.id} boundary={boundary} elevation={space.elevation} keyHeight={ceilingHeight} floorOpenings={ceilingOpenings}/>;
            })}
          {rooms.filter(room => !covered.has(room.points) && !containsVoid(room.points))
            .map(room => <FinishedCeiling key={room.id} boundary={room.points} elevation={elevation} keyHeight={ceilingHeight} floorOpenings={ceilingOpenings}/>)}
        </group>;
      })()}

      {explore && <group name="v72:interior-trim"><ArchitecturalBaseboardsV45 plan={plan} /></group>}
      <SceneObjects3D editable={!explore} />
      <CameraPlanPublisher />
      {/* TECHUVO_STAIR_DUPLICATE_ISOLATION_V1: legacy renderer intentionally omitted. */}
      {/* TECHUVO_EDITABLE_STAIRS_3D_V1 */}
        <EditableStaircases3D plan={plan} editEnabled={selectionEnabled} />
        <StairPlacementHandlesV23 plan={plan} enabled={!explore} />
      <MultiLevelStructure plan={plan} explore={explore} editable={selectionEnabled}
        hideSlabVisualsForLevelId={droneHiddenSlabLevelIdV73Q6 ?? naturalUpperLevelV73O} />
      {!naturalLowerLevelV73N && droneHiddenSlabLevelIdV73Q6!==plan.activeLevelId &&
        <group name={`v72:active-structural:${plan.activeLevelId}`}>
          <ActiveLevelSlabsV67B plan={plan} editable={selectionEnabled}/>
        </group>}
      {explore && <group name="v72:ceilings">{naturalLowerLevelV73N || naturalUpperLevelV73O
        // Peeling ceilings is VISUAL ONLY. Upper view leaves all physics colliders
        // active and also peels the upper structural slab's render via LevelShell.
        ? <BuildingCeilingsV10 plan={plan} editable={selectionEnabled}
          onlyLevelIds={(plan.levels??[]).filter(level=>
            level.id!==naturalLowerLevelV73N &&
            level.id!==naturalUpperLevelV73O &&
            (!naturalUpperLevelV73O || level.id!==plan.activeLevelId) &&
            !(droneCutawayV73Q5 && droneHiddenCeilingLevelIdV73Q6===level.id) &&
            !(activeSlabCutV73Q3?.planId===plan.id &&
              activeSlabCutV73Q3.source==='ceiling' &&
              activeSlabCutV73Q3.sourceLevelId===level.id)
          ).map(level=>level.id)}/>
        : typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("roofPreview")==="v41"
          ? <BuildingCeilingsV41 plan={plan} editable={selectionEnabled}/>
          : <BuildingCeilingsV10 plan={plan} editable={selectionEnabled}
            onlyLevelIds={(plan.levels??[]).filter(level=>
              !(droneCutawayV73Q5 && droneHiddenCeilingLevelIdV73Q6===level.id) &&
              !(activeSlabCutV73Q3?.planId===plan.id &&
                activeSlabCutV73Q3.source==='ceiling' &&
                activeSlabCutV73Q3.sourceLevelId===level.id)
            ).map(level=>level.id)}/>}</group>}
        {/* TECHUVO_ACTIVE_LEVEL_COLLIDERS_V1 */}
        {/* TECHUVO_ACTIVE_FLOOR_PHYSICS_V1 */}
        {explore && <ActiveLevelColliders plan={plan} />}
      

      

      

      {explore ? (
        <WalkthroughController
          walls={walls}
          openings={openings}
          plan={plan}
          editing={edit3D}
        />
      ) : (
      <CameraController
        view={view}
        resetVersion={resetVersion}
        centerX={centerX}
        centerZ={centerZ}
        stairCoreDragActiveV73G={stairCoreDragActiveV73G}
        radius={Math.max(
          4,
          bounds.length
            ? Math.max(
                Math.max(...bounds.map((p) => p.x)) -
                  Math.min(...bounds.map((p) => p.x)),
                Math.max(...bounds.map((p) => p.y)) -
                  Math.min(...bounds.map((p) => p.y))
              )
            : 4
        )}
      />
      )}



      {!naturalLowerLevelV73N && droneHiddenSlabLevelIdV73Q6!==plan.activeLevelId &&
       floorRegionsV67B.regions.filter(region=>region.source==='saved').map(region => (
        <group key={region.id} name={`v72:active-finish:${plan.activeLevelId}:${region.id}`}>
        <EditableSpaceFloor
          space={region.space}
          boundary={region.boundary}
          wallMasks={finishUsesWallFacesV8016B5(region.space)?floorRegionsV67B.finishMasks:[]}
          onSelect={onSelectSpace}
          levelElevation={levelElevationV67B}
          selected={floorSelectionVisibleV8016B16(selectedSpaceId===region.id,explore,selectionEnabled)}
          selectable={!explore || selectionEnabled}
        />
        </group>
      ))}
      {!naturalLowerLevelV73N && droneHiddenSlabLevelIdV73Q6!==plan.activeLevelId &&
       floorRegionsV67B.regions.filter(region=>region.source==='detected')
        .map(region => <group
          key={region.id}
          name={`v72:detected-floor:${plan.activeLevelId}:${region.id}`}
          position={[0, levelElevationV67B, 0]}
          onClick={event => {if(explore && !selectionEnabled)return;event.stopPropagation();
            onSelectRoom({id:region.roomId ?? region.id,points:region.boundary,area:region.area});}}
        >
          <ArchitecturalFloor room={{id:region.id,points:region.boundary,area:region.area}} wallMasks={floorRegionsV67B.finishMasks}/>
        </group>)}

      <group position={[0, plan.levels?.find(level => level.id === plan.activeLevelId)?.elevation ?? 0, 0]}>
      <WallJunctionsV8016B38
        walls={walls}
        openings={openings}
      />
      {walls.map((wall) => (
        <group key={wall.id} name={`v72:active-wall:${plan.activeLevelId}:${wall.id}`}>
        <ArchitecturalWall
          wall={wall}
          openings={openings}
          selected={selectedWallId === wall.id}
          interactive={!explore}
          edit3D={edit3D}
          onSelect={selectWall}
        />
        </group>
      ))}
      </group>
      {directWallEditV804 && displayModeV75!=='render' && selectedWallId &&
        plan.walls.filter(w=>w.id===selectedWallId).map(w=><DirectWallHandlesV804
          key={w.id} wall={w} allWalls={walls} openings={openings} elevation={levelElevationV67B}/>)}
      {explore && selectionEnabled && <ExploreSelectionSurfacesV42 onFeedback={onEditFeedback} />}
      {explore && selectionEnabled && <StairSelectionSurfacesV48 plan={plan} />}
    </>
  );
}

export default function Residential3D({
  explore = false,
  directWallEditV804 = false,
  userToolFocusV8052 = null,
}: {
  explore?: boolean;
  directWallEditV804?: boolean;
  userToolFocusV8052?: string | null;
}) {
  const [view, setView] = useState<CameraView>("overview");
  // V75: viewport-only mode; no mutation to architectural geometry or project history.
  const [displayModeV75,setDisplayModeV75] = useState<SiteDisplayModeV75>('presentation');
  // Opt-in V72 inspector; disabled in normal customer experience.
  const meshAuditEnabledV72 = typeof window !== "undefined" &&
    (["v72","v72b"].includes(new URLSearchParams(window.location.search).get("meshAudit") ?? ""));
  // V73F is an opt-in inspection preview; it never writes to the project or physics.
  const stairGhostFlagV73F = typeof window!=="undefined" &&
    new URLSearchParams(window.location.search).get("stairCorePreview")==="v73f";
  // V73I: explicit proof flag creates temporary matching meshes and static
  // Rapier colliders ONLY while editing. Never serializes or cuts floors.
  const stairCorePhysicalProofV73I = stairGhostFlagV73F && typeof window!=="undefined" &&
    new URLSearchParams(window.location.search).get("stairCorePhysicsProof")==="v73i";
  const stairGhostPlanV73F=useArchitectStore(state=>state.plan);
  const stairGhostLevelsV73F=useMemo(()=>(stairGhostPlanV73F.levels??[])
    .slice().sort((a,b)=>a.elevation-b.elevation||a.index-b.index),[stairGhostPlanV73F.levels]);
  const [stairGhostStartOverrideV73G,setStairGhostStartOverrideV73G]=useState(-1);
  const [stairGhostEndOverrideV73J,setStairGhostEndOverrideV73J]=useState(-1);
  const stairGhostAutoStartV73G=useMemo(()=>{
    let start=0;
    while(start<stairGhostLevelsV73F.length-2){
      const from=stairGhostLevelsV73F[start],to=stairGhostLevelsV73F[start+1];
      if(!(from.staircases??[]).some(stair=>stair.visible!==false&&
        stair.sourceLevelId===from.id&&stair.destinationLevelId===to.id))break;
      start++;
    }
    return start;
  },[stairGhostLevelsV73F]);
  const stairGhostStartIndexV73G=stairGhostStartOverrideV73G>=0?
    Math.min(stairGhostStartOverrideV73G,Math.max(0,stairGhostLevelsV73F.length-2)):
    stairGhostAutoStartV73G;
  const stairGhostCoreLevelsV73G=useMemo(()=>stairGhostLevelsV73F.slice(
    stairGhostStartIndexV73G,stairGhostEndOverrideV73J>stairGhostStartIndexV73G?
      stairGhostEndOverrideV73J+1:undefined),
    [stairGhostLevelsV73F,stairGhostStartIndexV73G,stairGhostEndOverrideV73J]);
  const stairGhostAnchorV73F=useMemo(()=>{
    const firstStair=stairGhostLevelsV73F.flatMap(level=>level.staircases??[])[0];
    if(firstStair)return {x:firstStair.position.x,y:firstStair.position.y};
    const pts=stairGhostPlanV73F.walls.flatMap(w=>[w.start,w.end]);
    return pts.length?{x:pts.reduce((t,p)=>t+p.x,0)/pts.length,
      y:pts.reduce((t,p)=>t+p.y,0)/pts.length}:{x:0,y:0};
  },[stairGhostLevelsV73F,stairGhostPlanV73F.walls]);
  const [stairGhostOffsetV73F,setStairGhostOffsetV73F]=useState({x:0,y:0});
  const [stairGhostAngleV73F,setStairGhostAngleV73F]=useState(0);
  const [stairGhostShownV73F,setStairGhostShownV73F]=useState(true);
  const [stairGhostAllV73F,setStairGhostAllV73F]=useState(false);
  const [stairGhostConnectionIndexV73F,setStairGhostConnectionIndexV73F]=useState(-1);
  const [stairGhostCutsV73F,setStairGhostCutsV73F]=useState(true);
  const [stairGhostDraggingV73G,setStairGhostDraggingV73G]=useState(false);
  const [stairGhostDimensionsV73G,setStairGhostDimensionsV73G]=useState({
    flightWidth:1.1,flightGap:0.3,runLength:5.5,turnLandingDepth:1.2,frontLandingDepth:1.3,
  });
  const stairGhostSpecV73G=useMemo<CoreSpecV73D|null>(()=>{
    if(!stairGhostFlagV73F||stairGhostCoreLevelsV73G.length<2)return null;
    return {id:'V73G-UNSAVED-CORE-PROPOSAL',levelIds:stairGhostCoreLevelsV73G.map(l=>l.id),
      origin:{x:stairGhostAnchorV73F.x+stairGhostOffsetV73F.x,
        y:stairGhostAnchorV73F.y+stairGhostOffsetV73F.y},
      rotationDegrees:stairGhostAngleV73F,...stairGhostDimensionsV73G};
  },[stairGhostFlagV73F,stairGhostCoreLevelsV73G,stairGhostAnchorV73F,
    stairGhostOffsetV73F,stairGhostAngleV73F,stairGhostDimensionsV73G]);
  const stairGhostPreviewV73F=useMemo(()=>stairGhostSpecV73G
    ?compileStairCoreConstructionV73E(stairGhostPlanV73F,stairGhostSpecV73G):null,
    [stairGhostPlanV73F,stairGhostSpecV73G]);
  const stairCutTileReviewV73J=useMemo(()=>stairGhostSpecV73G&&stairGhostPreviewV73F
    ?compileStairCutTilesV73J(stairGhostSpecV73G,stairGhostPreviewV73F):null,
    [stairGhostSpecV73G,stairGhostPreviewV73F]);
  const stairGhostPlacementV73G=useMemo(()=>stairGhostPreviewV73F
    ?reviewStairCorePlacementV73G(stairGhostPlanV73F,stairGhostPreviewV73F):null,
    [stairGhostPlanV73F,stairGhostPreviewV73F]);
  const stairCoreEvidenceV73H=useMemo(()=>stairGhostFlagV73F
    ?collectStairCoreLevelEvidenceV73H(stairGhostPlanV73F):[],
    [stairGhostFlagV73F,stairGhostPlanV73F]);
  const stairCoreGateV73H=useMemo(()=>stairGhostPreviewV73F&&stairGhostPlacementV73G
    ?assessStairCoreCommitGateV73H(stairGhostPreviewV73F,stairGhostPlacementV73G,stairCoreEvidenceV73H):null,
    [stairGhostPreviewV73F,stairGhostPlacementV73G,stairCoreEvidenceV73H]);
  const stairGhostLinksV73F=stairGhostPreviewV73F?.cuts.filter(c=>c.surface==='source-ceiling')??[];
  const stairGhostActiveIndexV73F=stairGhostLevelsV73F.findIndex(l=>l.id===stairGhostPlanV73F.activeLevelId);
  const stairGhostDisplayIndexV73F=Math.min(Math.max(0,
    stairGhostConnectionIndexV73F>=0?stairGhostConnectionIndexV73F:
      stairGhostActiveIndexV73F-stairGhostStartIndexV73G),
    Math.max(stairGhostLinksV73F.length-1,0));
  const stairGhostSelectedLinkV73F=stairGhostAllV73F?null:
    (stairGhostLinksV73F[stairGhostDisplayIndexV73F]?.connectionId??null);
  const changeStairGhostOriginV73G=(point:{x:number;y:number})=>{
    setStairGhostOffsetV73F({x:point.x-stairGhostAnchorV73F.x,
      y:point.y-stairGhostAnchorV73F.y});
  };
  function loadSavedStairCoreV73J(spec:CoreSpecV73D){
    const start=stairGhostLevelsV73F.findIndex(level=>level.id===spec.levelIds[0]);
    if(start<0)return;
    setStairGhostStartOverrideV73G(start);
    const end=stairGhostLevelsV73F.findIndex(level=>level.id===spec.levelIds[spec.levelIds.length-1]);
    setStairGhostEndOverrideV73J(end>=start+1?end:-1);
    setStairGhostOffsetV73F({x:spec.origin.x-stairGhostAnchorV73F.x,
      y:spec.origin.y-stairGhostAnchorV73F.y});
    setStairGhostAngleV73F(spec.rotationDegrees);
    setStairGhostDimensionsV73G({flightWidth:spec.flightWidth,flightGap:spec.flightGap,
      runLength:spec.runLength,turnLandingDepth:spec.turnLandingDepth,
      frontLandingDepth:spec.frontLandingDepth});
    setStairGhostConnectionIndexV73F(-1);
    setStairGhostShownV73F(true);
  }
  function downloadStairCoreDraftV73G(){
    if(!stairGhostSpecV73G)return;
    const json={schema:'techuvo-stair-core-proposal-v73g',projectId:stairGhostPlanV73F.id,
      nonStructuralPreview:true,notCommittedToProject:true,stairCore:stairGhostSpecV73G,
      placementReview:stairGhostPlacementV73G,constructionGate:stairCoreGateV73H,
      cutTileReview:stairCutTileReviewV73J};
    const blob=new Blob([JSON.stringify(json,null,2)],{type:'application/json'});
    const href=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=href;
    a.download='techuvo-stair-core-proposal-v73g.json';
    document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(href);
  }
  const ghostPosV73F=(coord:'x'|'y',value:string)=>{
    const num=Number(value);
    if(value.trim()!==''&&Number.isFinite(num))setStairGhostOffsetV73F(prev=>({...prev,
      [coord]:num-stairGhostAnchorV73F[coord]}));
  };
  const [meshAuditScanV72,setMeshAuditScanV72] = useState(0);
  const [meshAuditReportV72,setMeshAuditReportV72] = useState<V72RuntimeReport|null>(null);
  const receiveMeshAuditV72 = useCallback((report:V72RuntimeReport)=>setMeshAuditReportV72(report),[]);
  function downloadMeshAuditV72(){
    if(!meshAuditReportV72)return;
    const blob=new Blob([JSON.stringify(meshAuditReportV72,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;
    link.download=`techuvo-v72-mesh-audit-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;
    document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
  }

  // TECHUVO_FLOOR_MATERIAL_EDITOR_V1
  const setSelectedSpaceId = useArchitectStore(state=>state.selectSpace);
  const selectFloorRoom = useArchitectStore(state=>state.selectFloorRoom);
  // V73Q2: the canonical floor is NEVER modified during this local 3D preview.
  const selectedSpaceIdV73Q2=useArchitectStore(state=>state.selectedSpaceId);
  const commitSlabBoundaryV73Q2=useArchitectStore(state=>state.updateManualFloorBoundaryV73Q);
  const [slabDraftV73Q2,setSlabDraftV73Q2]=useState<SlabBoundaryDraft3DV73Q2|null>(null);
  const slabCut3DDraftV73Q3=useSlabCutDrawV73Q3(s=>s.draft);
  const [dronePresetV73Q5,setDronePresetV73Q5]=useState<SlabDronePresetV73Q5>('angle');
  const [droneContextModeV73Q6,setDroneContextModeV73Q6]=useState<DroneContextModeV73Q6>('below');
  const [slabMessageV73Q2,setSlabMessageV73Q2]=useState('');
  const selectedManualSlabV73Q2=stairGhostPlanV73F.spaces?.find(space=>
    space.id===selectedSpaceIdV73Q2 && space.id.startsWith('manual-slab-') && space.source==='manual');
  const slabStaleV73Q2=slabDraftV73Q2?staleSlabDraft3DV73Q2(
    stairGhostPlanV73F,selectedSpaceIdV73Q2,slabDraftV73Q2):null;
  const slabReviewV73Q2=useMemo(()=>slabDraftV73Q2?reviewSlabBoundaryV73Q(
    stairGhostPlanV73F,slabDraftV73Q2.id,slabDraftV73Q2.points):null,
    [stairGhostPlanV73F,slabDraftV73Q2]);
  // Capture the level ID before using it in a callback. Checking the draft
  // with optional chaining alone does not narrow it inside Array.find().
  const slabDraftLevelIdV73Q2=slabDraftV73Q2?.levelId;
  const slabDraftLevelV73Q2=slabDraftLevelIdV73Q2 != null &&
    slabDraftLevelIdV73Q2===stairGhostPlanV73F.activeLevelId
    ?stairGhostPlanV73F.levels?.find(l=>l.id===slabDraftLevelIdV73Q2)??null:null;
  const slabReadyV73Q2=Boolean(slabDraftV73Q2 && !slabStaleV73Q2 && slabReviewV73Q2?.valid);
  function applySlabBoundary3DV73Q2(){
    if(!slabDraftV73Q2)return;
    const current=useArchitectStore.getState();
    const stale=staleSlabDraft3DV73Q2(current.plan,current.selectedSpaceId,slabDraftV73Q2);
    const review=reviewSlabBoundaryV73Q(current.plan,slabDraftV73Q2.id,slabDraftV73Q2.points);
    if(stale||!review.valid){setSlabMessageV73Q2(stale??review.issues.join(' · '));return;}
    if(commitSlabBoundaryV73Q2(slabDraftV73Q2.id,slabDraftV73Q2.points)){
      setSlabDraftV73Q2(null);
      setSlabMessageV73Q2('Slab boundary applied to the shared floor system · Undo available');
    } else setSlabMessageV73Q2('Construction validation rejected the slab edit.');
  }
  function moveDraftVertex3DV73Q2(index:number,point:{x:number;y:number}){
    setSlabDraftV73Q2(prev=>prev?{...prev,
      points:moveSlabVertexV73Q(prev.points,index,point),vertexIndex:index}:prev);
  }


  const roomWalls = useArchitectStore((state) => state.plan.walls);
  const detectedRooms = useMemo(
    () => detectPlanarRooms(roomWalls),
    [roomWalls]
  );
  const [resetVersion, setResetVersion] = useState(0);
  // TECHUVO_EXPLORE_RESUME_V1: preserve intro dismissal across level remounts.
  const [hasWalked, setHasWalked] = useState(() =>
    window.sessionStorage.getItem("techuvo-explore-intro-seen") === "1"
  );
  const [walking, setWalking] = useState(false);
  const [xrayEnabledV73L,setXrayEnabledV73L]=useState(false);
  const [xrayScopeV73L,setXrayScopeV73L]=useState<XRayScopeV73L>('below');
  const [xrayDisplayV73N,setXrayDisplayV73N]=useState<'natural'|'upper'|'outlines'>('natural');
  const [xrayOpacityV73L,setXrayOpacityV73L]=useState(0.23);

  // TECHUVO_OVERLAY_POLICY_V62
  const [overlayV62,setOverlayV62]=useState<
    "xray"|"graphics"|"advanced"|null
  >(null);

  const contextualSelectionV62=useArchitectStore(
    state=>Boolean(
      state.selectedWallId ||
      state.selectedOpeningId ||
      state.selectedSpaceId ||
      state.selectedStairId ||
      state.selectedBuildingSurfaceV44 ||
      state.selectedOutdoorPlatformIdV76
    )
  );

  useEffect(()=>{
    const handler=(event:Event)=>{
      if(!explore)return;

      if(slabCut3DDraftV73Q3 || slabDraftV73Q2){
        return;
      }

      const mode=(event as CustomEvent<{
        mode:"xray"|"graphics"|"advanced"
      }>).detail?.mode;

      if(!mode)return;

      useArchitectStore.getState().clearSelection();

      setOverlayV62(mode);

      if(mode!=="xray"){
        setXrayEnabledV73L(false);
      }
    };

    window.addEventListener(
      "techuvo:open-overlay-v62",handler
    );

    return ()=>window.removeEventListener(
      "techuvo:open-overlay-v62",handler
    );

  },[explore,slabCut3DDraftV73Q3,slabDraftV73Q2]);

  useEffect(()=>{
    if(explore && contextualSelectionV62){
      setOverlayV62(null);
      setXrayEnabledV73L(false);
    }
  },[explore,contextualSelectionV62]);

  const xrayLevelsV73L=selectXRayLevelsV73L(stairGhostPlanV73F,xrayScopeV73L);
  const [edit3D, setEdit3D] = useState(false);

  // TECHUVO_MOBILE_EDIT_V52B
  useEffect(()=>{
    if(explore && (
      window.matchMedia("(pointer:coarse)").matches ||
      new URLSearchParams(window.location.search).get("demo")==="1"
    )) {
      setEdit3D(true);
    }
  },[explore]);

  const droneActiveV73Q5=Boolean(explore && edit3D && slabCut3DDraftV73Q3?.view==='3d');
  const droneContextV73Q6=useMemo(()=>droneActiveV73Q5&&slabCut3DDraftV73Q3?
    resolveDroneContextV73Q6(stairGhostPlanV73F.levels??[],
      slabCut3DDraftV73Q3.targetLevelId,droneContextModeV73Q6):null,
    [droneActiveV73Q5,slabCut3DDraftV73Q3,stairGhostPlanV73F.levels,droneContextModeV73Q6]);
  // Keep the inspection view active during mouse-look. No physics, geometry,
  // or persisted plan is edited by either display mode.
  const xrayVisibleV73L=xrayEnabledV73L && !droneActiveV73Q5 && (!explore || edit3D);
  const nearestLowerLevelV73NValue=useMemo(
    ()=>nearestLowerLevelV73N(stairGhostPlanV73F.levels??[],stairGhostPlanV73F.activeLevelId),
    [stairGhostPlanV73F.levels,stairGhostPlanV73F.activeLevelId]);
  const nearestUpperLevelV73OValue=useMemo(
    ()=>nearestUpperLevelV73O(stairGhostPlanV73F.levels??[],stairGhostPlanV73F.activeLevelId),
    [stairGhostPlanV73F.levels,stairGhostPlanV73F.activeLevelId]);
  const naturalLowerLevelV73N=xrayVisibleV73L && xrayDisplayV73N==='natural'
    ? nearestLowerLevelV73NValue?.id??null : null;
  const naturalUpperLevelV73O=xrayVisibleV73L && xrayDisplayV73N==='upper'
    ? nearestUpperLevelV73OValue?.id??null : null;
  const [editFeedback, setEditFeedback] = useState("");
  const [wallFeedbackV804,setWallFeedbackV804]=useState('');
  useEffect(()=>{
    const receive=(event:Event)=>setWallFeedbackV804((event as CustomEvent<{message:string}>).detail?.message??'');
    window.addEventListener('techuvo:v804:wall-status',receive);
    return ()=>window.removeEventListener('techuvo:v804:wall-status',receive);
  },[]);
  const [lightingQuality,setLightingQuality] = useState<LightingQualityV45>('balanced');
  const baseQualityV45 = resolveVisualQualityV77(
    explore,displayModeV75,lightingQuality
  );

  const savedLightingV45 = useArchitectStore(
    state => state.plan.siteV74?.visualsV75?.lightingStudioV45
  );

  const exposureScaleV45 =
    resolveLightingStudioV45(savedLightingV45).exposureScale;

  const qualityV77 = useMemo(()=>({
    ...baseQualityV45,
    exposure:baseQualityV45.exposure * exposureScaleV45
  }),[baseQualityV45,exposureScaleV45]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [exportPresetV774,setExportPresetV774]=useState<RenderExportPresetV774>(DEFAULT_RENDER_PRESET_V774);
  const captureV74=useRef<null|(()=>Promise<Blob>)>(null);
  const [captureStatusV74,setCaptureStatusV74]=useState('');
  const [capturingV74,setCapturingV74]=useState(false);
  async function capturePreviewV74() {
    if(!captureV74.current||capturingV74)return;
    setCapturingV74(true);setCaptureStatusV74('Rendering…');
    try {
      const blob=await captureV74.current();
      const objectURL=URL.createObjectURL(blob);
      const link=document.createElement('a');
      const title=useArchitectStore.getState().plan.name.replace(/[^a-z0-9_-]+/gi,'-').slice(0,60);
      link.href=objectURL;link.download=`${title||'techuvo'}-site-preview.png`;
      document.body.appendChild(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(objectURL),1000);
      setCaptureStatusV74('PNG saved locally — package allowance unchanged');
    } catch(error){
      setCaptureStatusV74(error instanceof Error?error.message:'Capture failed');
    } finally {setCapturingV74(false);}
  }

  useEffect(() => {
    function syncWalkingState() {
      const canvas = canvasRef.current;

      const locked = Boolean(canvas && document.pointerLockElement === canvas);
      setWalking(locked);
      if (locked) {
        window.sessionStorage.setItem("techuvo-explore-intro-seen", "1");
        setHasWalked(true);
      }
    }

    document.addEventListener(
      "pointerlockchange",
      syncWalkingState
    );

    document.addEventListener(
      "pointerlockerror",
      syncWalkingState
    );

    // Pointer-lock state synchronization happens on the browser event and
    // one deferred initial read, not via a synchronous effect state update.
    const initialSyncFrame = window.requestAnimationFrame(syncWalkingState);

    return () => {
      window.cancelAnimationFrame(initialSyncFrame);
      document.removeEventListener(
        "pointerlockchange",
        syncWalkingState
      );

      document.removeEventListener(
        "pointerlockerror",
        syncWalkingState
      );
    };
  }, []);

  // TECHUVO_DEMO_WALK_EDIT_V58
  useEffect(()=>{
    if(!explore)return;

    const requested =
      new URLSearchParams(window.location.search)
        .get("demo")==="1";

    const startup =
      sessionStorage.getItem(
        "techuvo:demo-walk-edit-v58"
      )==="1";

    if(requested || startup){
      sessionStorage.removeItem(
        "techuvo:demo-walk-edit-v58"
      );

      setEdit3D(true);
    }
  },[explore]);

  function enterEdit3D() {
    if (document.pointerLockElement) document.exitPointerLock();
    setEditFeedback("");
    setEdit3D(true);
  }
  function startNavigation() {
    if (window.matchMedia("(pointer: coarse)").matches) {
      enterEdit3D();
      return;
    }
    const canvas = canvasRef.current;
    if (canvas && document.pointerLockElement !== canvas) {
      void canvas.requestPointerLock().catch(() => {
        setEditFeedback("Mouse capture was blocked. Click the canvas and try Walk around again.");
      });
    }
  }
  function exitEdit3D() {
    if (useSlabCutDrawV73Q3.getState().draft) {
      setEditFeedback('Finish or cancel the uncommitted slab cut before leaving Walk + Edit.');
      return;
    }
    setEdit3D(false);
    useArchitectStore.getState().clearSelection();
  }
  function chooseView(next: CameraView) {
    setView(next);
    setResetVersion((n) => n + 1);
  }
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        minHeight: 0,
        position: "relative",
        touchAction: "none",
      }}
    >
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={[1, 2]}
        camera={{
          fov: 55,
          near: (() => {
            const mode = new URLSearchParams(
              window.location.search
            ).get("depthAudit");

            if (mode === "medium") return 0.15;
            if (mode === "precision") return 0.30;

            return 0.05;
          })(),
          far: 500
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = qualityV77.exposure;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          canvasRef.current = gl.domElement;
        }}
      >
        <GlassQualityProviderV773 profile={qualityV77.id}>
        <Physics gravity={[0, -9.81, 0]} debug={false}>
        <ResidentialScene
          view={view}
          resetVersion={resetVersion}
          explore={explore}
          displayModeV75={displayModeV75}
          qualityV77={qualityV77}
          edit3D={edit3D}
          directWallEditV804={directWallEditV804&&!explore}
          selectionEnabled={edit3D && !walking && !slabCut3DDraftV73Q3}
          onEditFeedback={setEditFeedback}
          onSelectSpace={setSelectedSpaceId}
          onSelectRoom={selectFloorRoom}
          stairCoreDragActiveV73G={stairGhostDraggingV73G}
          naturalLowerLevelV73N={naturalLowerLevelV73N}
          naturalUpperLevelV73O={naturalUpperLevelV73O}
          droneCutawayV73Q5={droneActiveV73Q5}
          droneHiddenSlabLevelIdV73Q6={droneContextV73Q6?.hideSlabLevelId}
          droneHiddenCeilingLevelIdV73Q6={droneContextV73Q6?.hideCeilingLevelId}
        />
        {stairGhostFlagV73F && stairGhostShownV73F && (!explore || edit3D) &&
          stairGhostPreviewV73F?.geometryValid && !stairCorePhysicalProofV73I && <StairCoreGhostV73F
            preview={stairGhostPreviewV73F}
            connectionId={stairGhostSelectedLinkV73F}
            showCuts={stairGhostCutsV73F}/>}
        {stairCorePhysicalProofV73I && stairGhostShownV73F && (!explore || edit3D) &&
          !stairGhostDraggingV73G && stairGhostPreviewV73F?.geometryValid &&
          <StairCorePhysicalProofV73I preview={stairGhostPreviewV73F}
            connectionId={stairGhostSelectedLinkV73F}/>}
        {(!explore || edit3D) && <StairCatalogGhostV73K onDraggingChange={setStairGhostDraggingV73G}/>}
        {(!explore || edit3D) && <SlabOpeningGhostV73K/>}
        {(!explore || edit3D) && slabCut3DDraftV73Q3 &&
          <SlabCutDrawGhostV73Q3 interactive={!walking && slabCut3DDraftV73Q3.view==='3d'}/>}
        {slabDraftV73Q2 && slabDraftLevelV73Q2 && (!explore || edit3D) &&
          <SlabBoundaryGhost3DV73Q2 draft={slabDraftV73Q2}
            elevation={slabDraftLevelV73Q2.elevation} valid={slabReadyV73Q2}
            interactive={!walking && !slabStaleV73Q2}
            onMove={moveDraftVertex3DV73Q2}
            onVertexSelect={index=>setSlabDraftV73Q2(prev=>prev?{...prev,vertexIndex:index}:prev)}/>}

        {xrayVisibleV73L && !droneActiveV73Q5 && xrayDisplayV73N==='outlines' && <ConstructionXRayV73L plan={stairGhostPlanV73F}
          scope={xrayScopeV73L} opacity={xrayOpacityV73L}/>} 
        {stairGhostFlagV73F && stairGhostShownV73F && (!explore || edit3D) && stairGhostSpecV73G &&
          <StairCoreDragHandleV73G origin={stairGhostSpecV73G.origin}
            elevation={stairGhostCoreLevelsV73G[Math.min(stairGhostDisplayIndexV73F,stairGhostCoreLevelsV73G.length-1)]?.elevation??0}
            onOriginChange={changeStairGhostOriginV73G}
            onDraggingChange={setStairGhostDraggingV73G}/>}
        {meshAuditEnabledV72 && <RuntimeMeshAuditV72
          scanVersion={meshAuditScanV72}
          activeLevelId={useArchitectStore.getState().plan.activeLevelId ?? ''}
          explore={explore}
          onReport={receiveMeshAuditV72}
        />}
        </Physics>
        </GlassQualityProviderV773>
        {droneActiveV73Q5 && slabCut3DDraftV73Q3 &&
          <SlabDroneCameraV73Q5 plan={stairGhostPlanV73F} targetLevelId={slabCut3DDraftV73Q3.targetLevelId}
             preset={dronePresetV73Q5} focusY={droneContextV73Q6?.focusY}
             clipMinY={droneContextV73Q6?.minY} clipMaxY={droneContextV73Q6?.maxY}/>}
        <VisualQualityControllerV77 quality={qualityV77} />
        <RenderCaptureBridgeV74 callbackRef={captureV74} exportPresetV774={exportPresetV774} qualityV77={qualityV77} />
      </Canvas>
      {explore&&edit3D&&<LiveEstimateV8019 hidden={Boolean(walking||contextualSelectionV62||overlayV62||slabCut3DDraftV73Q3)}/>}
      {explore && edit3D && !slabCut3DDraftV73Q3 &&
        <MobileWalkControlsV51 />}
      {directWallEditV804&&!explore&&<div role="status" aria-live="polite" style={{position:'absolute',left:12,bottom:62,zIndex:95,
        background:'rgba(248,254,255,.94)',border:'1px solid #8ad4db',color:'#24545e',padding:'8px 12px',fontSize:12,
        maxWidth:360,pointerEvents:'none'}}>
        {wallFeedbackV804||'USER · WALL EDIT · Select a wall in 3D, then drag either cyan endpoint. Escape cancels.'}
      </div>}
      <div className="techuvo-site-overlays-v44a"
        style={{display:"contents"}}>
      {!walking && userToolFocusV8052==='porch' && <ExteriorPlatformControlsV76 focusDockedV8052={userToolFocusV8052==='porch'}/>}
      {!walking && <SiteControlsV74 focusDockedV8052={userToolFocusV8052==='landscape'} onCapture={capturePreviewV74}
        capturing={capturingV74} captureStatus={captureStatusV74}
        exportPresetV774={exportPresetV774} onExportPresetV774={setExportPresetV774}
        displayModeV75={displayModeV75} onDisplayModeV75={setDisplayModeV75} />}
      </div>
      {stairGhostFlagV73F && (!explore || edit3D) && <div style={{position:'absolute',bottom:14,left:12,zIndex:85,
        width:305,maxHeight:'55%',overflowY:'auto',pointerEvents:'auto',background:'rgba(255,255,255,.97)',
        color:'#20464b',border:'1px solid #83bfc7',padding:'10px 12px',fontSize:12,
        boxShadow:'0 5px 22px rgba(18,49,59,.15)'}}>
        <strong>{stairCorePhysicalProofV73I?"V73I — 3D STAIR SOLID PARITY PROOF":"V73G — 3D STAIR-CORE EDITOR"}</strong>
        {stairCorePhysicalProofV73I && <div style={{marginTop:5,color:'#8c3b24',fontWeight:700}}>
          TEMPORARY COLLIDERS · NOT SAVED · FLOOR CUTS DISABLED
        </div>}
        <div style={{marginTop:5,color:'#9b4c24',fontWeight:700}}>DESIGN DRAFT · DRAG CYAN HANDLE TO MOVE · NOT YET CONSTRUCTED</div>
        <label style={{display:'flex',alignItems:'center',gap:6,marginTop:8}}>
          <input type="checkbox" checked={stairGhostShownV73F} onChange={e=>setStairGhostShownV73F(e.target.checked)}/> Show ghost geometry
        </label>
        <div style={{display:'flex',gap:8,marginTop:7}}>
          {(['x','y'] as const).map(c=><label key={c} style={{flex:1}}>{c==='x'?'Plan X':'Plan Z'}
            <input type="number" step="0.25" style={{width:'100%',boxSizing:'border-box'}}
              value={Number((stairGhostAnchorV73F[c]+stairGhostOffsetV73F[c]).toFixed(2))}
              onChange={e=>ghostPosV73F(c,e.target.value)}/>
          </label>)}
          <label style={{flex:1}}>Rotate °
            <input type="number" step="15" style={{width:'100%',boxSizing:'border-box'}}
              value={stairGhostAngleV73F} onChange={e=>{
                const n=Number(e.target.value);if(Number.isFinite(n))setStairGhostAngleV73F(n);
              }}/>
          </label>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:6,marginTop:9}}>
          {([
            ['flightWidth','Flight width'],['flightGap','Bay separation'],['runLength','Flight run'],
            ['turnLandingDepth','Turn landing'],['frontLandingDepth','Arrival landing'],
          ] as const).map(([key,label])=><label key={key}>{label} (m)
            <input type="number" step="0.1" min="0.1" style={{width:'100%',boxSizing:'border-box'}}
              value={stairGhostDimensionsV73G[key]} onChange={e=>{
                const value=Number(e.target.value);
                if(e.target.value.trim()!==''&&Number.isFinite(value))
                  setStairGhostDimensionsV73G(prev=>({...prev,[key]:value}));
              }}/>
          </label>)}
        </div>
        <label style={{display:'block',marginTop:8}}>Core begins at
          <select value={stairGhostStartOverrideV73G} onChange={e=>{
            setStairGhostStartOverrideV73G(Number(e.target.value));
            setStairGhostConnectionIndexV73F(-1);
            setStairGhostEndOverrideV73J(-1);
          }} style={{display:'block',width:'100%'}}>
            <option value={-1}>Automatic — after existing connected stairs</option>
            {stairGhostLevelsV73F.slice(0,-1).map((level,i)=><option key={level.id} value={i}>{level.name}</option>)}
          </select>
        </label>
        <label style={{display:'block',marginTop:8}}>Core ends at
          <select value={stairGhostEndOverrideV73J} onChange={e=>{
            setStairGhostEndOverrideV73J(Number(e.target.value));
            setStairGhostConnectionIndexV73F(-1);
          }} style={{display:'block',width:'100%'}}>
            <option value={-1}>Highest level</option>
            {stairGhostLevelsV73F.slice(stairGhostStartIndexV73G+1).map((level,i)=><option
              key={level.id} value={stairGhostStartIndexV73G+i+1}>{level.name}</option>)}
          </select>
        </label>
        <label style={{display:'block',marginTop:8}}>Story connection
          <select value={stairGhostConnectionIndexV73F}
            onChange={e=>setStairGhostConnectionIndexV73F(Number(e.target.value))}
            disabled={!stairGhostLinksV73F.length} style={{display:'block',width:'100%'}}>
            <option value={-1}>Follow selected level</option>
            {stairGhostLinksV73F.map((c,i)=><option key={c.id} value={i}>{i+1}. {stairGhostCoreLevelsV73G[i]?.name} → {stairGhostCoreLevelsV73G[i+1]?.name}</option>)}
          </select>
        </label>
        <div style={{display:'flex',gap:12,marginTop:6}}>
          <label><input type="checkbox" checked={stairGhostAllV73F} onChange={e=>setStairGhostAllV73F(e.target.checked)}/> All stories</label>
          <label><input type="checkbox" checked={stairGhostCutsV73F} onChange={e=>setStairGhostCutsV73F(e.target.checked)}/> Cut outlines</label>
        </div>
        <div style={{marginTop:8}}>
          {stairGhostPreviewV73F? <>
            Primitives: {stairGhostPreviewV73F.solids.length} · Proposed cuts: {stairGhostPreviewV73F.cuts.length}<br/>
            Geometry: {stairGhostPreviewV73F.geometryValid?'Valid preview':'Rejected'} · Issues: {stairGhostPreviewV73F.issues.length}
            {stairGhostPreviewV73F.issues.slice(0,3).map((i,n)=><div key={n} style={{marginTop:3,color:i.severity==='error'?'#a11c1c':'#865018'}}>
              {i.code}: {i.detail}</div>)}
          </> : 'At least two levels are required to preview a stair core.'}
        </div>
        {stairGhostPlacementV73G && <div style={{borderTop:'1px solid #c8d9da',paddingTop:7,marginTop:8}}>
          <strong>PLACEMENT REVIEW</strong>
          <div style={{color:stairGhostPlacementV73G.geometryAccepted?'#28735a':'#a11c1c',marginTop:4}}>
            {stairGhostPlacementV73G.geometryAccepted?'No blocking preview overlaps found':'Blocking geometry conflicts detected'}
            {' · '}Structural commit locked
          </div>
          <div style={{marginTop:3,color:'#52646a'}}>
            {stairGhostPlacementV73G.checkedConnections} connections / {stairGhostPlacementV73G.checkedStructuralWalls} walls reviewed
          </div>
          {stairGhostPlacementV73G.issues.filter(issue=>issue.code!=='STRUCTURE_AND_COLLIDERS_NOT_COMMITTED')
            .slice(0,5).map((issue,i)=><div key={`${issue.code}:${i}`}
              style={{color:issue.severity==='error'?'#a11c1c':'#8c6024',marginTop:3}}>
              {issue.code}: {issue.detail}</div>)}
        </div>}
        {stairCoreGateV73H && <div style={{marginTop:8,paddingTop:8,borderTop:'1px solid #c8d9da'}}>
          <strong>V73H — FLOOR / STAIR CONSTRUCTION GATE</strong>
          <div style={{marginTop:4,color:'#a11c1c',fontWeight:700}}>
            Structural commit blocked · {stairCoreGateV73H.inspectedConnections} connections reviewed
          </div>
          <div style={{marginTop:4,color:'#52646a'}}>
            {stairCoreGateV73H.landings.filter(l=>l.coverageStatus==='supported-in-model').length}
            {' / '}{stairCoreGateV73H.landings.length} arrival landings covered in model
          </div>
          {stairCoreGateV73H.issues.filter(i=>i.severity!=='warning').slice(0,5).map((i,n)=>
            <div key={`${i.code}:${i.levelId??'all'}:${n}`} style={{marginTop:3,color:'#9b4c24'}}>
              {i.code}: {i.detail}
            </div>)}
          <div style={{marginTop:4,color:'#5d7376'}}>
            Coverage checks are sampled. Full Boolean, headroom and Rapier parity remain required.
          </div>
        </div>}
        {stairCutTileReviewV73J && <div style={{marginTop:9,paddingTop:7,
          borderTop:'1px solid #c8d9da',color:'#385a62',fontSize:12}}>
          <strong>V73J — DISJOINT CUT REVIEW</strong>
          <div>Review tiles: {stairCutTileReviewV73J.tiles.length}
            {' · '}Cut requests: {stairCutTileReviewV73J.tilesByCut.length}
            {' · '}Issues: {stairCutTileReviewV73J.issues.length}</div>
          {stairCutTileReviewV73J.issues.slice(0,3).map((issue,i)=><div
            key={`${issue}:${i}`} style={{color:'#963f25',marginTop:2}}>{issue}</div>)}
          <div style={{fontSize:11}}>Tile geometry is never applied to the building until the structural parity gate passes.</div>
        </div>}
        <StairCoreDraftControlsV73J current={stairGhostSpecV73G}
          onLoad={loadSavedStairCoreV73J}/>
        <div style={{display:'flex',gap:7,marginTop:9}}>
          <button type="button" onClick={downloadStairCoreDraftV73G} disabled={!stairGhostSpecV73G}>
            Export proposal JSON
          </button>
          <button type="button" onClick={()=>{
            setStairGhostOffsetV73F({x:0,y:0});setStairGhostAngleV73F(0);
            setStairGhostDimensionsV73G({flightWidth:1.1,flightGap:0.3,runLength:5.5,
              turnLandingDepth:1.2,frontLandingDepth:1.3});
          }}>Reset</button>
        </div>
        <div style={{marginTop:7,color:'#5d7376'}}>
          {stairCorePhysicalProofV73I
            ?"V73I: tread/landing proof colliders remain temporary. V73J only saves editable design drafts. No structural cuts; remove stairCorePhysicsProof flag to disable."
            :"Cyan = treads · Purple = turning landing · Orange = candidate openings. V73J saves editable drafts, not structural stairs."}
        </div>
      </div>}
      {meshAuditEnabledV72 && <div style={{position:'absolute',top:52,left:12,zIndex:80,
          pointerEvents:'auto',background:'rgba(255,255,255,.97)',color:'#143b45',
          border:'1px solid #65a6b0',padding:'10px 12px',fontSize:12,maxWidth:265}}>
        <strong>V72B PRECISION MESH DIAGNOSTICS</strong>
        <div style={{marginTop:6}}>Read-only · current rendered scene</div>
        <div style={{display:'flex',gap:6,marginTop:8}}>
          <button type="button" onClick={()=>setMeshAuditScanV72(v=>v+1)}>Scan scene</button>
          <button type="button" disabled={!meshAuditReportV72} onClick={downloadMeshAuditV72}>Download JSON</button>
        </div>
        {meshAuditReportV72 && <div style={{marginTop:7}}>
          Meshes: {meshAuditReportV72.meshesScanned} · Faces: {meshAuditReportV72.surfacesInspected}<br/>
          Possible overlaps: {meshAuditReportV72.suspectedCoplanarConflicts.overlapCount}
          {meshAuditReportV72.suspectedCoplanarConflicts.truncated ? ' (limited scan)' : ''}<br/>
          Unique mesh pairs: {meshAuditReportV72.precisionDiagnosticsV72B.uniqueMeshPairs}<br/>
          Same-facing candidates: {meshAuditReportV72.precisionDiagnosticsV72B.sameFacingPairs}<br/>
          Opposed contacts: {meshAuditReportV72.precisionDiagnosticsV72B.opposedContactPairs}<br/>
          Mixed-orientation pairs: {meshAuditReportV72.precisionDiagnosticsV72B.mixedOrientationPairs}<br/>
          Colliders: {meshAuditReportV72.colliderCount}
        </div>}
      </div>}

      {(!explore || (
        edit3D && !walking &&
        overlayV62==="xray" &&
        !contextualSelectionV62
      )) && stairGhostPlanV73F.levels && stairGhostPlanV73F.levels.length>1 && (
        <div aria-label="Construction X-ray controls" style={{position:'absolute',right:explore?undefined:12,left:explore?16:undefined,bottom:explore?20:88,zIndex:89,
          width:230,maxWidth:'calc(100% - 24px)',padding:10,border:'1px solid #9bbec9',borderRadius:0,
          color:'#1a404a',fontSize:12,background:'rgba(249,253,255,.97)',pointerEvents:'auto',
          boxShadow:'0 4px 15px rgba(15,35,45,.12)'}}>
          <label style={{display:'flex',gap:7,alignItems:'center',fontWeight:700}}>
            <input type="checkbox" checked={xrayEnabledV73L} onChange={e=>setXrayEnabledV73L(e.target.checked)}/>
            Construction X-ray

            {explore && <button
              type="button"
              aria-label="Close X-ray"
              style={{marginLeft:"auto",cursor:"pointer"}}
              onClick={()=>{
                setOverlayV62(null);
                setXrayEnabledV73L(false);
              }}
            >×</button>}
          </label>
          {xrayEnabledV73L && <>
            <label style={{display:'grid',gap:4,marginTop:8}}>Show
              <select value={xrayDisplayV73N} aria-label="Construction view appearance"
                style={{background:'#fff',padding:5,border:'1px solid #a6c8cc',borderRadius:0}}
                onChange={e=>setXrayDisplayV73N(e.target.value as 'natural'|'upper'|'outlines')}>
                <option value="natural">Floor below · real colors</option>
                <option value="upper">Floor above · real colors</option>
                <option value="outlines">Structural outlines (cyan)</option>
              </select>
            </label>
            {xrayDisplayV73N!=='outlines' ?
              <div role="status" style={{fontSize:11,color:'#597b85',marginTop:8}}>
                {xrayDisplayV73N==='natural'
                  ? nearestLowerLevelV73NValue
                    ? <>Viewing: {nearestLowerLevelV73NValue.name}. Full-color lower room finishes; occluding floor and ceiling hidden for inspection.</>
                    : 'There is no floor below this level.'
                  : nearestUpperLevelV73OValue
                    ? <>Viewing: {nearestUpperLevelV73OValue.name}. Upper walls and doors in their actual finishes; the upper slab and blocking ceilings are peeled away visually so you can align the staircase.</>
                    : 'There is no floor above this level.'}
                <div style={{marginTop:4}}>Display cutaway only. Walkable floors, physical colliders and saved geometry remain unchanged.</div>
              </div>
            : <>
              <label style={{display:'grid',gap:4,marginTop:8}}>Other levels
                <select value={xrayScopeV73L} aria-label="X-ray level scope" style={{background:'#fff',padding:5,border:'1px solid #a6c8cc',borderRadius:0}}
                  onChange={e=>setXrayScopeV73L(e.target.value as XRayScopeV73L)}>
                  <option value="below">Below active floor</option>
                  <option value="above">Above active floor</option>
                  <option value="all">Above and below</option>
                </select>
              </label>
              <label style={{display:'grid',gap:4,marginTop:8}}>Ghost opacity {Math.round(xrayOpacityV73L*100)}%
                <input type="range" min="5" max="65" step="1" value={Math.round(xrayOpacityV73L*100)}
                  onChange={e=>setXrayOpacityV73L(Number(e.target.value)/100)}/>
              </label>
              <div role="status" style={{fontSize:11,color:'#597b85',marginTop:6}}>
                {xrayLevelsV73L.length} neighboring {xrayLevelsV73L.length===1?'level':'levels'} · locked read-only
              </div>
              <div style={{fontSize:10,color:'#687f86',marginTop:5}}>Cyan = walls/slab edges · Orange = openings.</div>
            </>}
          </>}
        </div>)}

      {explore && !walking &&
        overlayV62==="graphics" &&
        !contextualSelectionV62 && (
        <div className="techuvo-graphics-panel-v62"
          style={{position:'absolute',top:8,right:14,zIndex:58,pointerEvents:'auto',
          background:'rgba(251,253,253,.94)',border:'1px solid #c1d2d5',padding:'6px 10px',
          color:'#284248',fontSize:12,display:'flex',gap:8,alignItems:'center'}}>
          <span>Graphics quality</span>
          <button type="button"
            aria-label="Close graphics settings"
            onClick={()=>setOverlayV62(null)}>×</button>
          <button type="button" onClick={()=>setLightingQuality('balanced')}
            aria-pressed={lightingQuality==='balanced'}
            style={{cursor:'pointer',border:0,padding:'5px 8px',background:lightingQuality==='balanced'?'#d9f3f1':'transparent'}}>Balanced</button>
          <button type="button" onClick={()=>setLightingQuality('cinematic')}
            aria-pressed={lightingQuality==='cinematic'}
            style={{cursor:'pointer',border:0,padding:'5px 8px',background:lightingQuality==='cinematic'?'#d9f3f1':'transparent'}}>Cinema AO</button>
        </div>
      )}
      {explore && (
        <div className="walkthrough-interface">
          {edit3D ? (
            <div style={{position:"absolute",top:12,left:16,zIndex:55,pointerEvents:"auto",background:"#eefbff",border:"1px solid #00c4d4",padding:"10px 14px",fontSize:12,color:"#1d4954",display:"flex",gap:10,alignItems:"center",maxWidth:"calc(100% - 32px)"}}>
              <strong>WALK + EDIT</strong>
              <span style={{maxWidth:330}}>{walking ? "WASD move · Mouse look · Esc returns to editing without losing your draft" : "WASD + Shift to walk · Hold right mouse to look · Left mouse to select / drag · Arrows look"}</span>
              {!walking && <details
                className="techuvo-walk-tools-v62">
                <summary>Tools</summary>

                <div>
                  {([
                    ["advanced","Advanced editing"],
                    ["xray","Construction X-ray"],
                    ["graphics","Graphics quality"]
                  ] as const).map(([mode,label])=>
                    <button key={mode} type="button"
                      onClick={event=>{
                        event.currentTarget.closest("details")
                          ?.removeAttribute("open");

                        window.dispatchEvent(
                          new CustomEvent(
                            "techuvo:open-overlay-v62",
                            {detail:{mode}}
                          )
                        );
                      }}
                    >{label}</button>
                  )}
                </div>
              </details>}

              {!walking && <button type="button" onClick={startNavigation} title="Optional immersive mouse capture; your current construction draft remains open" style={{background:"#11637a",border:0,color:"white",padding:"7px 11px",cursor:"pointer"}}>Immersive look</button>}
              {!walking && <button type="button" onClick={exitEdit3D} style={{background:"white",border:"1px solid #9dbec6",color:"#16404c",padding:"7px 11px",cursor:"pointer"}}>Walk only</button>}
            </div>
          ) : !walking && hasWalked ? (
            <div style={{position:"absolute",bottom:22,left:"50%",transform:"translateX(-50%)",zIndex:50,display:"flex",gap:8,pointerEvents:"auto"}}>
            <button type="button" onClick={enterEdit3D} style={{background:"#f2feff",color:"#13556c",border:"1px solid #00a9bb",borderRadius:0,padding:"12px 20px",cursor:"pointer",fontWeight:700,whiteSpace:"nowrap"}}>Walk + Edit</button>
            <button
              type="button"
              className="walkthrough-resume"
              style={{background: "#344f5e", color: "white", border: 0, borderRadius: 0, padding: "12px 20px", cursor: "pointer", fontWeight: 700,whiteSpace:"nowrap"}}
              onClick={startNavigation}
            >
              Resume Walk Only
            </button>
            </div>
          ) : !walking ? (
            <div className="walkthrough-welcome">
              <span className="walkthrough-eyebrow">
                IMMERSIVE EXPERIENCE
              </span>

              <h2>Step inside your design.</h2>

              <p>
                Explore your property at eye level.
                Walk through rooms and experience
                your space before it's built.
              </p>

              <button
                type="button"
                className="walkthrough-start"
                onClick={() => {
                  const canvas = canvasRef.current;

                  if (canvas) {
                    void canvas.requestPointerLock().catch(
                      () => {}
                    );
                  }
                }}
              >
                Start Walking
                <span aria-hidden="true">↗</span>
              </button>
              <button type="button" onClick={enterEdit3D} style={{background:"#e9fcff",color:"#18566b",border:"1px solid #09a6b8",padding:"10px 16px",cursor:"pointer"}}>Walk + Edit</button>

              <span className="walkthrough-hint">
                WASD to move · Mouse to look · Esc to exit
              </span>
            </div>
          ) : (
            <div className="walkthrough-active">
              <span className="walkthrough-status">
                <span className="walkthrough-dot" />
                Exploring property
              </span>

              <span className="walkthrough-keys">
                WASD Move · Mouse Look · Shift Sprint
              </span>

              <button
                type="button"
                onClick={() => {
                  if (document.pointerLockElement) {
                    document.exitPointerLock();
                  }
                }}
              >
                Exit Walkthrough
              </button>
            </div>
          )}
        </div>
      )}

      {/* V73Q2 — compact 3D slab-outline editor, mounted across immersive walking.
          2D and 3D share updateManualFloorBoundaryV73Q and the V73P slab owner. */}
      {(!explore || edit3D) && (selectedManualSlabV73Q2 || slabDraftV73Q2) &&
        <div className="techuvo-slab-boundary-panel-v62"
          data-draft={Boolean(slabDraftV73Q2)}
          style={{display:walking?'none':'block',position:'absolute',right:16,bottom:18,
          zIndex:96,width:292,maxWidth:'calc(100% - 32px)',maxHeight:'47%',overflowY:'auto',
          background:'rgba(250,253,254,.97)',color:'#173e49',border:'1px solid #90b7c1',
          padding:'11px 12px',fontSize:12,pointerEvents:'auto',boxShadow:'0 8px 26px rgba(16,50,60,.19)'}}>
          <strong>3D slab boundary</strong>
          {!slabDraftV73Q2 ? <div style={{display:'grid',gap:8,marginTop:7}}>
            <div>{selectedManualSlabV73Q2?.name} · Select a manually constructed floor to reshape it.</div>
            <button type="button" style={{padding:8,border:0,background:'#006d80',color:'white',cursor:'pointer'}}
              onClick={()=>{
                const draft=selectedManualSlabV73Q2?startSlabDraft3DV73Q2(
                  stairGhostPlanV73F,selectedManualSlabV73Q2.id):null;
                if(draft){setSlabDraftV73Q2(draft);setSlabMessageV73Q2('');}
                else setSlabMessageV73Q2('Only an authored manual slab on this level can be edited.');
              }}>Edit boundary in 3D</button>
          </div> : <div style={{display:'grid',gap:8,marginTop:8}}>
            <div style={{color:'#496c76'}}>Editing: {slabDraftV73Q2.name} · Drag cyan handles to reshape. WASD and right-mouse look remain available.</div>
            <div style={{color:slabReadyV73Q2?'#237363':'#ae4938'}}>
              {slabStaleV73Q2??(slabReviewV73Q2?.valid
                ?`Valid preview · ${slabReviewV73Q2.area.toFixed(2)} m²`
                :`Invalid preview · ${slabReviewV73Q2?.issues.join(' · ')??'Unverified'}`)}
            </div>
            <label style={{display:'grid',gap:4}}>Selected corner
              <select aria-label="Selected slab corner" value={slabDraftV73Q2.vertexIndex}
                style={{padding:5,border:'1px solid #9bbcc4',borderRadius:0}}
                onChange={e=>setSlabDraftV73Q2(prev=>prev?{...prev,vertexIndex:Number(e.target.value)}:prev)}>
                {slabDraftV73Q2.points.map((_,i)=><option key={i} value={i}>Corner {i+1}</option>)}
              </select>
            </label>
            <div style={{display:'flex',gap:8}}>
              {(['x','y'] as const).map(axis=><label key={axis} style={{display:'grid',gap:4,flex:1}}>
                {axis==='x'?'X (m)':'Z (m)'}
                <input type="number" step="0.05" aria-label={`Slab corner ${axis==='x'?'X':'Z'}`}
                  style={{width:'100%',boxSizing:'border-box',padding:6,border:'1px solid #9bbcc4',borderRadius:0}}
                  value={Number(slabDraftV73Q2.points[slabDraftV73Q2.vertexIndex][axis].toFixed(3))}
                  onChange={e=>{
                    if(e.target.value.trim()==='')return;
                    const value=Number(e.target.value);
                    if(Number.isFinite(value))moveDraftVertex3DV73Q2(slabDraftV73Q2.vertexIndex,
                      {...slabDraftV73Q2.points[slabDraftV73Q2.vertexIndex],[axis]:value});
                  }}/>
              </label>)}
            </div>
            <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
              <button type="button" style={{padding:7,border:'1px solid #9bbcc4',cursor:'pointer'}}
                disabled={slabDraftV73Q2.points.length>=128}
                onClick={()=>setSlabDraftV73Q2(prev=>prev?{...prev,
                  points:insertSlabVertexV73Q(prev.points,prev.vertexIndex),vertexIndex:prev.vertexIndex+1}:prev)}>+ Corner</button>
              <button type="button" style={{padding:7,border:'1px solid #9bbcc4',cursor:'pointer'}}
                disabled={slabDraftV73Q2.points.length<=3}
                onClick={()=>setSlabDraftV73Q2(prev=>prev?{...prev,
                  points:removeSlabVertexV73Q(prev.points,prev.vertexIndex),
                  vertexIndex:Math.max(0,prev.vertexIndex-1)}:prev)}>Remove corner</button>
            </div>
            <div style={{display:'flex',gap:8}}>
              <button type="button" disabled={!slabReadyV73Q2}
                style={{flex:1,padding:8,border:0,cursor:slabReadyV73Q2?'pointer':'not-allowed',
                  background:slabReadyV73Q2?'#007b83':'#b5cacc',color:'white'}}
                onClick={applySlabBoundary3DV73Q2}>Apply slab</button>
              <button type="button" style={{padding:8,background:'white',border:'1px solid #9bbcc4',cursor:'pointer'}}
                onClick={()=>{setSlabDraftV73Q2(null);setSlabMessageV73Q2('');}}>Cancel</button>
            </div>
            <div style={{fontSize:10,color:'#557881'}}>Preview only. Original structure and physics remain until Apply; invalid changes cannot be saved.</div>
          </div>}
          {slabMessageV73Q2 && <p role="status" style={{margin:'8px 0 0',color:'#52747d'}}>{slabMessageV73Q2}</p>}
        </div>}

      {/* Preserve the mounted panel and its local polygon/stair draft when pointer lock
          starts. Visibility is visual-only: no effect cleanup or draft discard. */}
      {explore && edit3D && slabCut3DDraftV73Q3?.view==='plan' && <SlabCutPlanViewV73Q4/>}
      {droneActiveV73Q5 && slabCut3DDraftV73Q3 && <div aria-label="Slab drone view controls"
        style={{position:'absolute',bottom:20,left:16,right:326,zIndex:88,display:'flex',gap:8,
          alignItems:'center',flexWrap:'wrap',padding:'9px 12px',background:'rgba(247,253,253,.96)',
          color:'#17444e',border:'1px solid #81b2bf',pointerEvents:'auto',fontSize:12}}>
        <strong>Slab Carve · Drone</strong>
        <span style={{color:'#57727a'}}>Target: {stairGhostPlanV73F.levels?.find(l=>l.id===slabCut3DDraftV73Q3.targetLevelId)?.name??'Selected structural level'}</span>
        {(['top','angle','below'] as const).map(p=><button type="button" key={p}
          aria-pressed={dronePresetV73Q5===p} onClick={()=>setDronePresetV73Q5(p)}
          style={{background:dronePresetV73Q5===p?'#bdebf0':'#fff',padding:'5px 9px',border:'1px solid #8ab8c2',borderRadius:0,cursor:'pointer'}}>
          {p==='top'?'Top':p==='angle'?'Angled 3D':'From below'}</button>)}
        <label style={{display:'flex',alignItems:'center',gap:5,color:'#345963'}}>
          Building context
          <select aria-label="Adjacent floor visibility" value={droneContextModeV73Q6}
            onChange={event=>setDroneContextModeV73Q6(event.target.value as DroneContextModeV73Q6)}
            style={{background:'#fff',color:'#17444e',border:'1px solid #8ab8c2',padding:'5px 8px',borderRadius:0}}>
            <option value="target">Target floor only</option>
            <option value="above" disabled={!droneContextV73Q6?.aboveId}>See real floor above</option>
            <option value="below" disabled={!droneContextV73Q6?.belowId}>Reveal real floor below</option>
            <option value="both" disabled={!droneContextV73Q6?.aboveId||!droneContextV73Q6?.belowId}>Above + below</option>
            <option value="all">Full building · no slice</option>
          </select>
        </label>
        <button type="button" onClick={()=>useSlabCutDrawV73Q3.getState().setView('plan')}
          style={{background:'#fff',border:'1px solid #8ab8c2',padding:'5px 10px',borderRadius:0,cursor:'pointer'}}>Precision plan</button>
        <span style={{color:'#355f67'}}>
          Above: {droneContextV73Q6?.aboveName??'none'} {droneContextV73Q6?.aboveElevation!=null?`(+${(droneContextV73Q6.aboveElevation-droneContextV73Q6.targetElevation).toFixed(2)} m)`:''}
          {' · '} Below: {droneContextV73Q6?.belowName??'none'} {droneContextV73Q6?.belowElevation!=null?`(${(droneContextV73Q6.belowElevation-droneContextV73Q6.targetElevation).toFixed(2)} m)`:''}
        </span>
        <span style={{color:'#57727a'}}>Real materials · temporary level cutaway · no collision changes · WASD pan · Right-drag orbit · Scroll zoom</span>
      </div>}
      {explore && edit3D && <div style={{display: walking ? "none" : "contents"}} aria-hidden={walking}>
        <ExploreEditPanelV42
          feedback={editFeedback}
          showUnselectedV62={overlayV62==="advanced"}
          close={()=>{
            if(slabCut3DDraftV73Q3){
              exitEdit3D();
              return;
            }

            setOverlayV62(null);
            useArchitectStore.getState().clearSelection();
          }}
        />
      </div>}

      {!explore && <div className="room-debug">
        DETECTED ROOMS: {detectedRooms.length}
      </div>}

      {!explore && <div className="camera-controls">
        <button
          type="button"
          onClick={() => {
            chooseView("overview");
          }}
        >
          Overview
        </button>
        <button
          type="button"
          onClick={() => chooseView("exterior")}
        >
          Exterior
        </button>

        <button
          type="button"
          onClick={() => {
            chooseView("top");
          }}
        >
          Top
        </button>

        <button
          type="button"
          onClick={() => {
            chooseView("interior");
          }}
        >
          Interior
        </button>

        <button
          type="button"
          onClick={() => {
            setResetVersion((n) => n + 1);
          }}
        >
          Reset
        </button>
      </div>}
    </div>
  );
}
