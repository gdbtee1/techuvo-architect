// TECHUVO_STAIRWELL_ENCLOSURE_V11
// Optional sloping plaster half-walls along a straight staircase.
// No transverse wall is generated at the entrance or upper exit.
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import type { ArchitecturalStaircase } from "../../types/architecture";

function SideWall({
  x,
  thickness,
  run,
  rise,
}: {
  x: number;
  thickness: number;
  run: number;
  rise: number;
}) {
  const geometry = useMemo(() => {
    const x0 = x - thickness / 2;
    const x1 = x + thickness / 2;
    const z0 = -run / 2;
    const z1 = run / 2;
    const guard = 0.95;
    const bottom = -0.035;
    const vertices = new Float32Array([
      x0, bottom, z0, x0, bottom, z1, x0, rise + guard, z1, x0, guard, z0,
      x1, bottom, z0, x1, bottom, z1, x1, rise + guard, z1, x1, guard, z0,
    ]);
    const indices = new Uint32Array([
      0,1,2, 0,2,3, 4,6,5, 4,7,6,
      3,2,6, 3,6,7, 0,5,1, 0,4,5,
      0,3,7, 0,7,4, 1,5,6, 1,6,2,
    ]);
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    mesh.setIndex(new THREE.BufferAttribute(indices, 1));
    mesh.computeVertexNormals();
    return mesh;
  }, [x, thickness, run, rise]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const collider = useMemo(() => {
    const position = geometry.getAttribute("position") as THREE.BufferAttribute;
    return [new Float32Array(position.array),
      new Uint32Array(geometry.getIndex()!.array)] as const;
  }, [geometry]);

  return (
    <RigidBody type="fixed" colliders={false}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial color="#d5d0c4" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <TrimeshCollider args={[collider[0], collider[1]]} />
    </RigidBody>
  );
}

export default function StairwellSideWallsV11({ stair }: { stair: ArchitecturalStaircase }) {
  if (stair.type !== "straight" || stair.enclosure === "open") return null;
  const x = stair.width / 2 + 0.085;
  const run = stair.length;
  const rise = stair.totalRise;
  if (!(run > 0 && rise > 0 && stair.width > 0)) return null;
  return <group>
    <SideWall x={-x} thickness={0.11} run={run} rise={rise} />
    <SideWall x={x} thickness={0.11} run={run} rise={rise} />
  </group>;
}
