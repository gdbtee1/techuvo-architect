import { useMemo } from "react";
import * as THREE from "three";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import {
  generateStairPath,
  type StairPathSpecification,
} from "../../engine/geometry/stairPathEngine";
import {
  generateCurvedTreads,
  type CurvedTreadSpecification,
} from "../../engine/geometry/curvedStairTreads";

export interface CurvedStaircase3DProps {
  path: StairPathSpecification;
  treads: CurvedTreadSpecification;
  color?: string;
}

function CurvedTread({
  vertices,
  indices,
  color,
}: {
  vertices: Float32Array;
  indices: Uint32Array;
  color: string;
}) {
  const geometry = useMemo(() => {
    const mesh = new THREE.BufferGeometry();

    mesh.setAttribute(
      "position",
      new THREE.BufferAttribute(vertices, 3)
    );

    mesh.setIndex(
      new THREE.BufferAttribute(indices, 1)
    );

    mesh.computeVertexNormals();
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();

    return mesh;
  }, [vertices, indices]);

  return (
    <RigidBody type="fixed" colliders={false}>
      <mesh
        geometry={geometry}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={color}
          roughness={0.35}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>

      <TrimeshCollider
        args={[vertices, indices]}
      />
    </RigidBody>
  );
}

/**
 * Experimental curved staircase.
 *
 * Visual meshes and fixed physics colliders use
 * identical vertex and triangle data.
 *
 * Not connected to the architectural editor yet.
 */
export default function CurvedStaircase3D({
  path,
  treads,
  color = "#e8e3d9",
}: CurvedStaircase3DProps) {
  const geometry = useMemo(() => {
    const stairPath = generateStairPath(path);

    return generateCurvedTreads(stairPath, treads);
  }, [path, treads]);

  return (
    <group>
      {geometry.map((tread, index) => (
        <CurvedTread
          key={index}
          vertices={tread.vertices}
          indices={tread.indices}
          color={color}
        />
      ))}
    </group>
  );
}
