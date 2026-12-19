import WallJunctionsV8016B38 from "./WallJunctionsV8016B38";
import {wallCoreFinishV34} from "../../engine/lighting/wallFinishContinuityV8016B34";
import {finishUsesWallFacesV8016B5} from '../../engine/geometry/floorFinishBoundsV8016B5';
import type {FloorRect} from "../../engine/geometry/stairOpeningGeometry";
import {isFloorVoidV73B} from "../../engine/geometry/levelCutoutParityV53";
import {compileLevelSlabAssemblyV73P} from "../../engine/geometry/slabConstructionV73P";
import { slabColliderData } from "../../engine/geometry/architecturalSlabSolid";
import {createLinkedStairSlabV25} from "../../engine/geometry/stairSlabParityV25"; // TECHUVO_STAIR_SLAB_PHYSICS_PARITY_V25
import {createStairFloorFinishV26} from "../../engine/geometry/stairFloorFinishV26"; // TECHUVO_V56_SECONDARY_FINISHED_FLOORS
import {STRUCTURAL_SLAB_DEPTH_V67,slabTopYV67,finishedFloorYV67} from "../../engine/geometry/verticalAssemblyV67";
import type {FloorOpeningV24} from "../../engine/geometry/linkedStairVoidsV24";
import { TrimeshCollider } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {useArchitectStore} from "../../store/useArchitectStore";
import {surfaceAppearanceV44} from "../../engine/geometry/buildingSurfaceFinishesV44";
import { wallArcSegments, wallSolidSections } from "../../engine/geometry/curvedWall";
import { rectangularWallSections } from "../../engine/geometry/rectangularWallSections";
import {ShapedWallColliderV43,ShapedWallFaceV43} from "./ShapedWallV43";
import {hasShapedWindowV43} from "../../engine/geometry/shapedWallGeometryV73OR3";
import ShapedWindowV43 from "./ShapedWindowV43";
import SecondaryOpeningFixturesV51 from "./SecondaryOpeningFixturesV51";
import ArchitecturalSurfaceMaterial from "./ArchitecturalSurfaceMaterial";
import WallSideFinishesV73O from "./WallSideFinishesV73O";
import type { FloorPlan, BuildingLevel, Wall, Opening, ArchitecturalSpace } from "../../types/architecture";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
// TECHUVO_RAPIER_COLLIDERS_V1

// Secondary floors are rendered alongside the editable active floor. Each wall
// is cut into solids around its door/window openings; this is not a flat facade.
function LevelWall({
  wall,
  openings,
  elevation,
}: {
  wall: Wall;
  openings: Opening[];
  elevation: number;
}) {
  const dx = wall.end.x - wall.start.x;
  const dz = wall.end.y - wall.start.y;
  const length = Math.hypot(dx, dz);

  if (length < 0.01) return null;

  if (wall.curveControl) {
    const segments = wallArcSegments(wall);
    const sections = wallSolidSections(wall, openings);

    return (
      <group>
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

            const position: [number, number, number] = [
              (x1 + x2) / 2,
              elevation + (section.bottom + section.top) / 2,
              (z1 + z2) / 2,
            ];

            const rotation: [number, number, number] = [
              0,
              -Math.atan2(z2 - z1, x2 - x1),
              0,
            ];

            return [
              <group key={`${wall.id}-${segmentIndex}-${sectionIndex}`}>
                <mesh
                  position={position}
                  rotation={rotation}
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
                  />
                  <WallSideFinishesV73O wall={wall} width={width+0.002} height={height} depth={wall.thickness}/>
                </mesh>

                <RigidBody type="fixed" colliders={false}>
                  <CuboidCollider
                    args={[
                      (width + 0.002) / 2,
                      height / 2,
                      Math.max(wall.thickness / 2, 0.025),
                    ]}
                    position={position}
                    rotation={rotation}
                  />
                </RigidBody>
              </group>,
            ];
          })
        )}
      </group>
    );
  }

  if(hasShapedWindowV43(wall,openings)) return <group
    position={[(wall.start.x+wall.end.x)/2,elevation,(wall.start.y+wall.end.y)/2]}
    rotation={[0,-Math.atan2(dz,dx),0]}>
    <ShapedWallFaceV43 wall={wall} openings={openings}/>
    <ShapedWallColliderV43 wall={wall} openings={openings}/>
    <SecondaryOpeningFixturesV51 wall={wall} openings={openings}/>
    {openings.filter(o=>o.wallId===wall.id&&o.type==='window'&&o.shapePoints?.length).map(o=><group key={o.id}
      position={[o.offset-length/2,0,0]}><ShapedWindowV43 opening={o}/></group>)}
  </group>;
  const blocks = rectangularWallSections(wall, openings);

  return (
    <group
      position={[
        (wall.start.x + wall.end.x) / 2,
        elevation,
        (wall.start.y + wall.end.y) / 2,
      ]}
      rotation={[0, -Math.atan2(dz, dx), 0]}
    >
      {/* Inactive levels must render the same doors and window fixtures as
          active ArchitecturalWall; previously only the wall cutouts appeared. */}
      <SecondaryOpeningFixturesV51 wall={wall} openings={openings}/>
      {blocks.map((block, index) => (
        <group key={index}>
          <mesh
            position={[block.x, block.y, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry
              args={[block.width, block.height, block.thickness]}
            />
            <ArchitecturalSurfaceMaterial
              finish={wallCoreFinishV34(wall)}
              width={block.width}
              height={block.height}
            />
            <WallSideFinishesV73O
              wall={wall}
              width={block.width}
              height={block.height}
              depth={block.thickness}
              sectionX={block.x}
              sectionY={block.y}
            />
          </mesh>

          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider
              args={[
                block.width / 2,
                block.height / 2,
                Math.max(block.thickness / 2, 0.025),
              ]}
              position={[block.x, block.y, 0]}
            />
          </RigidBody>
        </group>
      ))}
    </group>
  );
}

// TECHUVO_SHARED_CEILINGS_AND_SLABS_V9
// EXACT room footprint; both visible slab and Rapier collision share triangles.
function Slab({space,elevation,openings,linkedOpenings,levelId,editable,finish,renderFinish=true,withCollider=true,hideVisuals=false,wallMasks=[]}:{
  space:ArchitecturalSpace;elevation:number;openings:FloorRect[];linkedOpenings:FloorOpeningV24[];
  levelId:string;editable:boolean;finish?:string;renderFinish?:boolean;withCollider?:boolean;hideVisuals?:boolean;wallMasks?:{x:number;y:number}[][];
}){
  const appearance=surfaceAppearanceV44("slab",finish);
  const selectSurface=useArchitectStore(s=>s.selectBuildingSurfaceV44);
  const selectedSurface=useArchitectStore(s=>s.selectedBuildingSurfaceV44);
  const isVoid=isFloorVoidV73B(space);
  const geometry=useMemo(
    ()=>createLinkedStairSlabV25(space.boundary,openings,linkedOpenings,STRUCTURAL_SLAB_DEPTH_V67),
    [space.boundary,openings,linkedOpenings]
  );
  const collider=useMemo(()=>slabColliderData(geometry),[geometry]);
  // Render a finished surface on inactive floors just as Residential3D does
  // on the active floor. Geometry shares the structural slab's stair voids.
  const finishGeometry=useMemo(
    ()=>renderFinish?createStairFloorFinishV26(space.boundary,openings,linkedOpenings,1,wallMasks):null,
    [space.boundary,openings,linkedOpenings,renderFinish,wallMasks]
  );
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useEffect(()=>()=>finishGeometry?.dispose(),[finishGeometry]);
  if(!space.visible||space.boundary.length<3||isVoid||collider[1].length===0)return null;
  return <group>
    {!hideVisuals && <mesh name={`structural-slab-v44:${levelId}:${space.id}`} geometry={geometry} position={[0,slabTopYV67(elevation),0]} castShadow receiveShadow
      onClick={editable ? event=>{event.stopPropagation();selectSurface({kind:"slab",levelId});} : undefined}>
      {editable && selectedSurface?.kind==="slab" && selectedSurface.levelId===levelId && <mesh geometry={geometry} position={[0,0.014,0]} renderOrder={11}>
        <meshBasicMaterial color="#00d2e0" transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide}/>
      </mesh>}
      <meshStandardMaterial color={appearance.color} roughness={appearance.roughness} side={THREE.DoubleSide}/>
    </mesh>}
    {/* Keep the structural slab and its Rapier trimesh unchanged. Match the
        active floor finish and elevation without adding a second collider. */}
    {!hideVisuals&&renderFinish&&finishGeometry&&<mesh
      name={`inactive-floor-finish-v56:${levelId}:${space.id}`}
      geometry={finishGeometry}
      position={[0,finishedFloorYV67(elevation),0]}
      receiveShadow
      onClick={editable ? event=>{event.stopPropagation();selectSurface({kind:"slab",levelId});} : undefined}
    >
      <ArchitecturalSurfaceMaterial
        finish={space.floor.materialId}
        width={2*(space.floor.scale||1)}
        height={2*(space.floor.scale||1)}
        side={THREE.DoubleSide}
        tint={space.floor.color}
        surfaceFinishV27={space.floor.surfaceFinishV27}
        worldUV floorSurface
      />
    </mesh>}
    {withCollider&&<RigidBody type="fixed" colliders={false}>
      <TrimeshCollider args={collider} position={[0,slabTopYV67(elevation),0]}/>
    </RigidBody>}
  </group>;
}
function LevelShell({plan,level,editable,hideSlabVisuals=false}:{plan:FloorPlan;level:BuildingLevel;editable:boolean;hideSlabVisuals?:boolean}){
  // V73P: inactive render + collider derive the SAME accepted floor regions and
  // cutout contract as the active floor. Inactive levels use level snapshots.
  const assembly=useMemo(()=>compileLevelSlabAssemblyV73P(plan,level.id),[plan,level.id]);
  return <group>
    {assembly.regions.map(region=><group key={region.id} name={`v72:inactive-floor:${level.id}:${region.id}`}>
      <Slab
      space={{...region.space,boundary:region.boundary}}
      elevation={assembly.elevation} openings={assembly.cutouts.legacy} linkedOpenings={assembly.cutouts.linked}
      wallMasks={finishUsesWallFacesV8016B5(region.space)?assembly.finishMasks:[]} levelId={level.id} editable={editable} finish={level.slabFinishV44} hideVisuals={hideSlabVisuals}/>
      </group>) }
    <WallJunctionsV8016B38
      walls={level.walls}
      openings={level.openings}
      elevation={level.elevation}
    />
    {level.walls.map(w=><group key={w.id} name={`v72:inactive-wall:${level.id}:${w.id}`}>
      <LevelWall wall={w} openings={level.openings} elevation={level.elevation}/>
    </group>)}
  </group>;
}
/** V67B: active and inactive floors now expose the same structural slab mesh.
 * Active finished floor and active Rapier collision remain their existing owners;
 * do NOT add a second collider here. Stair/void geometry is identical.
 */
export function ActiveLevelSlabsV67B({plan,editable=false}:{plan:FloorPlan;editable?:boolean}){
  const active=plan.levels?.find(level=>level.id===plan.activeLevelId);
  const levelId=active?.id??(!plan.levels?.length?"legacy":"");
  const assembly=useMemo(()=>compileLevelSlabAssemblyV73P(plan,levelId),[plan,levelId]);
  if(!levelId)return null;
  return <group name={`active-structural-floors-v67b:${levelId}`}>
    {assembly.regions.map(region=><group key={region.id} name={`v72:active-slab:${levelId}:${region.id}`}><Slab
      space={{...region.space,boundary:region.boundary}}
      elevation={assembly.elevation} openings={assembly.cutouts.legacy} linkedOpenings={assembly.cutouts.linked}
      levelId={levelId} editable={editable} finish={active?.slabFinishV44}
      renderFinish={false} withCollider={false}/></group>) }
  </group>;
}
export default function MultiLevelStructure({plan,explore,editable=false,hideSlabVisualsForLevelId=null}:{plan:FloorPlan;explore:boolean;editable?:boolean;hideSlabVisualsForLevelId?:string|null}){
  // Explore keeps the entire multi-story building visible.
  // The active floor is rendered by the main viewport.
  void explore;
  if(!plan.levels || plan.levels.length<2)return null;
  return (
    <group>
      {plan.levels
        .filter(level => level.id !== plan.activeLevelId)
        .map(level => {
          return (
            <LevelShell
              key={level.id}
              plan={plan}
              level={level}
              editable={editable}
              hideSlabVisuals={level.id===hideSlabVisualsForLevelId}
            />
          );
        })}
    </group>
  );
}
