import type {FloorRect} from "../../engine/geometry/stairOpeningGeometry";
import {isFloorVoidV73B} from "../../engine/geometry/levelCutoutParityV53";
import {compileLevelSlabAssemblyV73P} from "../../engine/geometry/slabConstructionV73P";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useMemo, useEffect } from "react";
import { slabColliderData } from "../../engine/geometry/architecturalSlabSolid";
import {STRUCTURAL_SLAB_DEPTH_V67,slabTopYV67} from "../../engine/geometry/verticalAssemblyV67";
import {createLinkedStairSlabV25} from "../../engine/geometry/stairSlabParityV25"; // TECHUVO_STAIR_SLAB_PHYSICS_PARITY_V25
import type {FloorOpeningV24} from "../../engine/geometry/linkedStairVoidsV24";
import { wallArcSegments, wallSolidSections } from "../../engine/geometry/curvedWall";
import { rectangularWallSections } from "../../engine/geometry/rectangularWallSections";
import {ShapedWallColliderV43} from "./ShapedWallV43";
import {hasShapedWindowV43} from "../../engine/geometry/shapedWallGeometryV73OR3";
import type {
  FloorPlan,
  Wall,
  Opening,
  ArchitecturalSpace,
} from "../../types/architecture";

// TECHUVO_ACTIVE_LEVEL_COLLIDERS_V1

function WallColliders({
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

  // Use the exact curve sampling as ArchitecturalWall in Residential3D.
  // A chord collider would obstruct the open interior of a curved wall.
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

            return [
              <RigidBody
                key={`${wall.id}-${segmentIndex}-${sectionIndex}`}
                type="fixed"
                colliders={false}
              >
                <CuboidCollider
                  args={[
                    (width + 0.002) / 2,
                    height / 2,
                    Math.max(wall.thickness / 2, 0.025)
                  ]}
                  position={[
                    (x1 + x2) / 2,
                    elevation + (section.bottom + section.top) / 2,
                    (z1 + z2) / 2
                  ]}
                  rotation={[0, -Math.atan2(z2 - z1, x2 - x1), 0]}
                />
              </RigidBody>
            ];
          })
        )}
      </group>
    );
  }

  if(hasShapedWindowV43(wall,openings)){
    return <group position={[(wall.start.x+wall.end.x)/2,elevation,(wall.start.y+wall.end.y)/2]}
      rotation={[0,-Math.atan2(dz,dx),0]}><ShapedWallColliderV43 wall={wall} openings={openings}/></group>;
  }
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
      <RigidBody type="fixed" colliders={false}>
        {blocks.map((block, index) => (
          <CuboidCollider
            key={index}
            args={[
              block.width / 2,
              block.height / 2,
              Math.max(block.thickness / 2, 0.025),
            ]}
            position={[block.x, block.y, 0]}
          />
        ))}
      </RigidBody>
    </group>
  );
}

// TECHUVO_SHARED_CEILINGS_AND_SLABS_V9
function FloorCollider({space,elevation,floorOpenings,linkedOpenings}:{
  space:ArchitecturalSpace;elevation:number;floorOpenings:FloorRect[];linkedOpenings:FloorOpeningV24[];
}){
  const isVoid=isFloorVoidV73B(space);
  const geometry=useMemo(
    ()=>createLinkedStairSlabV25(space.boundary,floorOpenings,linkedOpenings,STRUCTURAL_SLAB_DEPTH_V67),
    [space.boundary,floorOpenings,linkedOpenings]
  );
  const collider=useMemo(()=>slabColliderData(geometry),[geometry]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  if(!space.visible||space.boundary.length<3||isVoid||collider[1].length===0)return null;
  return <RigidBody type="fixed" colliders={false}>
    <TrimeshCollider args={collider} position={[0,slabTopYV67(elevation),0]}/>
  </RigidBody>;
}

export default function ActiveLevelColliders({
  plan,
}: {
  plan: FloorPlan;
}) {
  // TECHUVO_ACTIVE_FLOOR_PHYSICS_V1
  // Only the active editor floor is handled here.
  // MultiLevelStructure owns the remaining floors.
  const activeLevel = plan.levels?.find(
    level => level.id === plan.activeLevelId
  );

  const levels = plan.levels?.length
    ? activeLevel ? [activeLevel] : []
    : [{
        id: "legacy",
        walls: plan.walls ?? [],
        openings: plan.openings ?? [],
        spaces: plan.spaces ?? [],
        elevation: 0,
      }];

  return (
    <group>
      {levels.map((level) => {
        // The active editor arrays are authoritative during live drawing.
        // A level snapshot can lag one React commit behind these values.
        const isActive = level.id === plan.activeLevelId;
        const walls = isActive ? plan.walls : (level.walls ?? []);
        const openings = isActive ? plan.openings : (level.openings ?? []);
        const assembly=compileLevelSlabAssemblyV73P(plan,level.id);
        const elevation=assembly.elevation;

        return (
          <group key={level.id}>
            {/* V67B: exact same accepted regions as visual floor assemblies.
                Active floor physics stays here; inactive colliders stay in
                MultiLevelStructure. No second collider is created. */}
            {assembly.regions.map(region => (
              <FloorCollider
                key={region.id}
                space={{...region.space,boundary:region.boundary}}
                elevation={elevation}
                floorOpenings={assembly.cutouts.legacy}
                linkedOpenings={assembly.cutouts.linked}
              />
            ))}

            {walls.map((wall) => (
              <WallColliders
                key={wall.id}
                wall={wall}
                openings={openings}
                elevation={elevation}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}
