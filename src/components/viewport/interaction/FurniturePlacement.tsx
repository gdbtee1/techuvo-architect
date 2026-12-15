import { useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useArchitectStore } from "../../../store/useArchitectStore";
import { SCENE_ASSETS } from "../../../data/sceneAssets";
import type { SceneAssetId } from "../../../types/sceneObjects";

interface Props {
  assetId: SceneAssetId | null;
  onPlaced: () => void;
  onCancel: () => void;
}

export default function FurniturePlacement({
  assetId,
  onPlaced,
  onCancel,
}: Props) {
  const { raycaster, camera, pointer } = useThree();

  const [position, setPosition] = useState<
    [number, number, number]
  >([0, 0, 0]);

  const addSceneObject = useArchitectStore(
    (state) => state.addSceneObject
  );

  const plane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    []
  );

  const preview = assetId ? SCENE_ASSETS[assetId] : null;

  function updatePosition() {
    raycaster.setFromCamera(pointer, camera);

    const hit = new THREE.Vector3();

    if (raycaster.ray.intersectPlane(plane, hit)) {
      setPosition([
        Math.round(hit.x * 10) / 10,
        0.04,
        Math.round(hit.z * 10) / 10,
      ]);
    }
  }

  function placeObject(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();

    if (!assetId) return;

    const hit = new THREE.Vector3();

    raycaster.setFromCamera(pointer, camera);

    if (!raycaster.ray.intersectPlane(plane, hit)) return;

    addSceneObject(assetId, {
      x: Math.round(hit.x * 10) / 10,
      y: Math.round(hit.z * 10) / 10,
    });

    onPlaced();
  }

  if (!preview) return null;

  return (
    <group>
      <mesh
        position={[0, -0.02, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={updatePosition}
        onClick={placeObject}
        onContextMenu={(event) => {
          event.stopPropagation();
          onCancel();
        }}
      >
        <planeGeometry args={[500, 500]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh position={position}>
        <boxGeometry
          args={[
            preview.dimensions.width,
            0.08,
            preview.dimensions.depth,
          ]}
        />
        <meshStandardMaterial
          color="#4F8065"
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
