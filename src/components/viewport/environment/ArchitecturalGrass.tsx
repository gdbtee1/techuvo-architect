
import { useMemo, useRef, useEffect } from "react";
import { useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";

type Bounds = {
  x: number;
  z: number;
  width: number;
  depth: number;
};

type Exclusion = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} | null;

type Props = {
  bounds: Bounds;
  exclusion: Exclusion;
};

const MODEL_URL =
  import.meta.env.BASE_URL +
  "vegetation/grass_bermuda_01/grass_bermuda_01.gltf";

const COUNT = 6000;
const RADIUS = 35;
const GROUND_Y = -0.073;

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

type GrassVariant = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
};

function GrassInstances({
  variant,
  positions,
}: {
  variant: GrassVariant;
  positions: Array<[number, number, number, number, number]>;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const current = mesh.current;
    if (!current) return;

    const dummy = new THREE.Object3D();

    positions.forEach(([x, y, z, rotation, scale], index) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotation, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      current.setMatrixAt(index, dummy.matrix);
    });

    current.instanceMatrix.needsUpdate = true;
    current.computeBoundingSphere();
  }, [positions]);

  if (!positions.length) return null;

  return (
    <instancedMesh
      ref={mesh}
      args={[variant.geometry, variant.material, positions.length]}
      frustumCulled={false}
      castShadow={false}
      receiveShadow={false}
    />
  );
}

export default function ArchitecturalGrass({
  bounds,
  exclusion,
}: Props) {
  const gltf = useGLTF(MODEL_URL);

  const alphaTexture = useTexture(
    import.meta.env.BASE_URL +
    "vegetation/grass_bermuda_01/textures/grass_bermuda_01_alpha_1k.png"
  );

  alphaTexture.flipY = false;
  alphaTexture.colorSpace = THREE.NoColorSpace;


  const variants = useMemo(() => {
    const result: GrassVariant[] = [];

    gltf.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      if (!object.geometry || !object.material) return;

      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];

      if (materials.length !== 1) return;

      result.push({
        geometry: object.geometry,
        material: (() => {
          const material = materials[0].clone();

          if (material instanceof THREE.MeshStandardMaterial) {
            material.side = THREE.DoubleSide;
            material.alphaMap = alphaTexture;
        material.alphaTest = 0.35;
            material.transparent = false;
            material.depthWrite = true;
            material.needsUpdate = true;
          }

          return material;
        })(),
      });
    });

    return result;
  }, [gltf.scene, alphaTexture]);

  const batches = useMemo(() => {
    const result: Array<
      Array<[number, number, number, number, number]>
    > = variants.map(() => []);

    if (!variants.length) return result;

    const random = seededRandom(20261102);

    let placed = 0;
    let attempts = 0;

    while (placed < COUNT && attempts < COUNT * 20) {
      attempts++;

      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * RADIUS;

      const x = bounds.x + Math.cos(angle) * distance;
      const z = bounds.z + Math.sin(angle) * distance;

      if (
        exclusion &&
        x >= exclusion.minX &&
        x <= exclusion.maxX &&
        z >= exclusion.minZ &&
        z <= exclusion.maxZ
      ) {
        continue;
      }

      const index = Math.floor(random() * variants.length);
      const rotation = random() * Math.PI * 2;
      const scale = 0.85 + random() * 0.5;

      result[index].push([
        x,
        GROUND_Y,
        z,
        rotation,
        scale,
      ]);

      placed++;
    }

    return result;
  }, [bounds.x, bounds.z, exclusion, variants]);

  return (
    <group>
      {variants.map((variant, index) => (
        <GrassInstances
          key={index}
          variant={variant}
          positions={batches[index]}
        />
      ))}
    </group>
  );
}

useGLTF.preload(MODEL_URL);
