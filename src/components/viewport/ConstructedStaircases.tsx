import { createConstructedStairSpecification } from "../../engine/geometry/constructedStairSpecification";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type {
  FloorPlan,
  ArchitecturalSpace
} from "../../types/architecture";
import {
  generateStairGeometry,
  type StairGeometry
} from "../../engine/geometry/stairGeometryEngine";

// TECHUVO_PARAMETRIC_CONSTRUCTED_STAIRS_V1
// Visual meshes and Rapier colliders use identical dimensions.

function StairBlock({
  x, y, z, width, height, depth
}: {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
}) {
  return (
    <RigidBody type="fixed" colliders={false}>
      <mesh
        position={[x, y, z]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width, height, depth]} />
        {/* TECHUVO_LUXURY_STAIR_FINISH_V1 */}
        <meshStandardMaterial
          color="#e8e3d9"
          roughness={0.24}
          metalness={0.02}
        />
      </mesh>
      <CuboidCollider
        args={[width / 2, height / 2, depth / 2]}
        position={[x, y, z]}
      />
    </RigidBody>
  );
}

function StairGeometryView({
  geometry,
  elevation
}: {
  geometry: StairGeometry;
  elevation: number;
}) {
  const middle = geometry.landings[0]?.elevation ?? 0;

  return (
    <group>
      {geometry.steps.map(step => {
        const base = step.flight === 0 ? 0 : middle;
        const height = step.topElevation - base;

        return (
          <StairBlock
            key={step.index}
            x={step.center.x}
            y={elevation + base + height / 2}
            z={step.center.z}
            width={step.width}
            height={height}
            depth={step.depth}
          />
        );
      })}

      {geometry.landings.map((landing, index) => {
        const thickness = 0.2;

        return (
          <StairBlock
            key={`landing-${index}`}
            x={landing.center.x}
            y={elevation + landing.elevation - thickness / 2}
            z={landing.center.z}
            width={landing.width}
            height={thickness}
            depth={landing.depth}
          />
        );
      })}
    </group>
  );
}

function StairAssembly({
  space,
  height,
  elevation
}: {
  space: ArchitecturalSpace;
  height: number;
  elevation: number;
}) {
  if (space.boundary.length < 3) return null;

  const xs = space.boundary.map(p => p.x);
  const zs = space.boundary.map(p => p.y);

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);

  const width = maxX - minX;
  const depth = maxZ - minZ;

  if (width < 3 || depth < 4 || height <= 0) {
    return null;
  }

  const specification = createConstructedStairSpecification(
    space.id, minX, maxX, minZ, maxZ, height
  );
  if (!specification) return null;
  const geometry = generateStairGeometry(specification);

  const fits =
    geometry.footprint.minX >= minX - 0.001 &&
    geometry.footprint.maxX <= maxX + 0.001 &&
    geometry.footprint.minZ >= minZ - 0.001 &&
    geometry.footprint.maxZ <= maxZ + 0.001;

  if (!fits) {
    console.warn(
      "Techuvo: staircase does not fit stairwell",
      space.name,
      geometry.footprint
    );
    return null;
  }

  return (
    <StairGeometryView
      geometry={geometry}
      elevation={elevation}
    />
  );
}

export default function ConstructedStaircases({
  plan
}: {
  plan: FloorPlan;
}) {
  const levels = plan.levels ?? [];

  return (
    <group>
      {levels.slice(0, -1).flatMap(level =>
        (level.spaces ?? [])
          .filter(space =>
            /stair core|grand stairwell/i.test(space.name)
          )
          .map(space => (
            <StairAssembly
              key={`${level.id}-${space.id}`}
              space={space}
              height={level.height}
              elevation={level.elevation}
            />
          ))
      )}
    </group>
  );
}
