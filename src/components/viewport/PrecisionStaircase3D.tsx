import { useMemo } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import {
  generateStairPath,
  type StairPathSpecification,
} from "../../engine/geometry/stairPathEngine";

export interface PrecisionStaircase3DProps {
  specification: StairPathSpecification;
  width: number;
  baseElevation?: number;
  color?: string;
}

/**
 * Experimental precision staircase renderer.
 *
 * Path X/Y coordinates map to world X/Z.
 * Both the mesh and Rapier collider share one transform.
 *
 * This renderer is intentionally not connected to the editor yet.
 */
export default function PrecisionStaircase3D({
  specification,
  width,
  baseElevation = 0,
  color = "#e8e3d9",
}: PrecisionStaircase3DProps) {
  const geometry = useMemo(
    () => generateStairPath(specification),
    [specification]
  );

  if (
    !Number.isFinite(width) ||
    width <= 0 ||
    !Number.isFinite(baseElevation)
  ) {
    throw new Error("INVALID_PRECISION_STAIR_RENDER_DIMENSIONS");
  }

  return (
    <group>
      {geometry.steps.map(step => {
        const depth = specification.treadDepth;
        const height = step.elevation;
        const angle = Math.atan2(
          step.tangent.x,
          step.tangent.y
        );

        const position: [number, number, number] = [
          step.position.x,
          baseElevation + height / 2,
          step.position.y,
        ];

        const rotation: [number, number, number] = [
          0,
          angle,
          0,
        ];

        return (
          <RigidBody
            key={step.index}
            type="fixed"
            colliders={false}
            position={position}
            rotation={rotation}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[width, height, depth]} />
              <meshStandardMaterial
                color={color}
                roughness={0.35}
                metalness={0.02}
              />
            </mesh>

            <CuboidCollider
              args={[
                width / 2,
                height / 2,
                depth / 2,
              ]}
            />
          </RigidBody>
        );
      })}
    </group>
  );
}
