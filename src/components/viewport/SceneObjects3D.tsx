import { Suspense, useMemo, useRef, useEffect } from "react";
import type { ThreeEvent } from "@react-three/fiber"; // TECHUVO_RESPONSIVE_2D_AND_FURNITURE_3D_V1
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { SCENE_ASSETS } from "../../data/sceneAssets";
import { useArchitectStore } from "../../store/useArchitectStore";
import type { SceneAssetId } from "../../types/sceneObjects";

type Part = {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
};

function getParts(assetId: SceneAssetId): Part[] {
  const asset = SCENE_ASSETS[assetId];
  const { width: w, depth: d, height: h } = asset.dimensions;
  const color = asset.previewColor;

  switch (assetId) {
    case "modern-sofa":
      return [
        { position: [0, 0.24, 0], size: [w, 0.38, d], color },
        { position: [0, 0.62, d / 2 - 0.12], size: [w, 0.46, 0.24], color },
        { position: [-w / 2 + 0.12, 0.48, 0], size: [0.24, 0.48, d], color },
        { position: [w / 2 - 0.12, 0.48, 0], size: [0.24, 0.48, d], color },
      ];

    case "queen-bed":
      return [
        { position: [0, 0.20, 0], size: [w, 0.40, d], color: "#A88D76" },
        { position: [0, 0.46, 0], size: [w - 0.08, 0.18, d - 0.12], color },
        { position: [0, 0.62, d / 2 - 0.10], size: [w, 0.55, 0.20], color: "#8B796B" },
        { position: [-0.40, 0.59, d / 2 - 0.42], size: [0.62, 0.12, 0.38], color: "#F2EEE8" },
        { position: [0.40, 0.59, d / 2 - 0.42], size: [0.62, 0.12, 0.38], color: "#F2EEE8" },
      ];

    case "dining-table":
      return [
        { position: [0, h - 0.05, 0], size: [w, 0.10, d], color },
        ...[-1, 1].flatMap((x): Part[] =>
          [-1, 1].map((z): Part => ({
            position: [x * (w / 2 - 0.16), (h - 0.10) / 2, z * (d / 2 - 0.14)],
            size: [0.10, h - 0.10, 0.10],
            color: "#554437",
          }))
        ),
      ];

    case "kitchen-island":
      return [
        { position: [0, h / 2 - 0.04, 0], size: [w - 0.10, h - 0.08, d - 0.10], color },
        { position: [0, h - 0.02, 0], size: [w, 0.04, d], color: "#EAE7E1" },
      ];

    case "bathroom-vanity":
      return [
        { position: [0, h / 2 - 0.05, 0], size: [w, h - 0.10, d], color },
        { position: [0, h - 0.025, 0], size: [w + 0.05, 0.05, d + 0.04], color: "#F0EEE9" },
      ];

    case "modern-suv":
      return [
        { position: [0, 0.65, 0], size: [w, 0.70, d], color },
        { position: [0, 1.23, 0.15], size: [w - 0.20, 0.55, d * 0.56], color: "#4C5964" },
        ...[-1, 1].flatMap((x): Part[] =>
          [-1, 1].map((z): Part => ({
            position: [x * (w / 2 - 0.12), 0.35, z * (d / 2 - 0.75)],
            size: [0.22, 0.70, 0.70],
            color: "#24272A",
          }))
        ),
      ];

    case "landscape-tree":
      return [
        { position: [0, 1.25, 0], size: [0.28, 2.5, 0.28], color: "#79583C" },
        { position: [0, 3.6, 0], size: [2.4, 2.8, 2.4], color },
      ];
  }
  return [];
}



// TECHUVO_LUXURY_BED_V1: built from softened upholstery geometry, not a Gothic model.
// World dimensions match the queen-bed footprint in sceneAssets.ts.
function LuxuryUpholsteredBed({ selected }: { selected: boolean }) {
  const highlight = selected ? "#D8A55D" : "#E8E0D6";
  return (
    <group>
      {/* Low walnut plinth and upholstered frame */}
      <mesh position={[0, 0.105, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.76, 0.21, 2.19]} />
        <meshStandardMaterial color="#604A3C" roughness={0.64} />
      </mesh>
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.91, 0.23, 2.24]} />
        <meshStandardMaterial color="#B6A99B" roughness={0.94} />
      </mesh>
      {/* Mattress and duvet, gently rounded by overlapping forms */}
      <mesh position={[0, 0.44, -0.025]} castShadow receiveShadow>
        <boxGeometry args={[1.79, 0.18, 2.10]} />
        <meshStandardMaterial color="#F3F0EB" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.545, -0.32]} castShadow receiveShadow>
        <boxGeometry args={[1.82, 0.095, 1.40]} />
        <meshStandardMaterial color={highlight} roughness={0.99} />
      </mesh>
      <mesh position={[0, 0.59, 0.38]} castShadow>
        <boxGeometry args={[1.77, 0.035, 0.12]} />
        <meshStandardMaterial color="#D1C7BC" roughness={1} />
      </mesh>
      {/* Two soft pillows */}
      {[-0.45, 0.45].map((x) => (
        <mesh key={x} position={[x, 0.64, 0.68]} scale={[0.38, 0.12, 0.25]} castShadow>
          <sphereGeometry args={[1, 20, 12]} />
          <meshStandardMaterial color="#FFFDF9" roughness={1} />
        </mesh>
      ))}
      {/* Full-height upholstered headboard, centered at the head (+Z). */}
      <mesh position={[0, 0.79, 1.02]} castShadow receiveShadow>
        <boxGeometry args={[2.02, 1.18, 0.18]} />
        <meshStandardMaterial color="#9B887A" roughness={0.96} />
      </mesh>
      {[-0.68, -0.34, 0, 0.34, 0.68].map((x) => (
        <mesh key={x} position={[x, 0.79, 0.925]} castShadow>
          <boxGeometry args={[0.30, 1.09, 0.045]} />
          <meshStandardMaterial color="#B9A89B" roughness={0.98} />
        </mesh>
      ))}
    </group>
  );
}

function LibraryModel({
  url,
  dimensions,
  selected,
  rotationY = 0,
}: {
  url: string;
  dimensions: {
    width: number;
    depth: number;
    height: number;
  };
  selected: boolean;
  rotationY?: number;
}) {
  const { scene } = useGLTF(url);
  const clone = useMemo(() => {
    const copy = scene.clone(true);

    // Remove the decorative cloth from this dining table only.
    // Never modify the original cached GLTF scene.
    if (url.includes("/dining_table/dining_table_1k.gltf")) {
      copy.traverse((child) => {
        if (child.name === "dining_table_cloth") {
          child.visible = false;
        }
      });
    }

    copy.rotation.y += rotationY;
    copy.updateMatrixWorld(true);
    return copy;
  }, [scene, rotationY, url]);

  const bounds = useMemo(() => {
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();

    box.getSize(size);
    box.getCenter(center);

    // Preserve model proportions while matching the declared width.
    // This is a visual sizing adjustment; depth/height still require
    // verification against the asset's physical footprint.
    const scale = dimensions.width / Math.max(size.x, 0.001);

    return {
      scale,
      position: [
        -center.x * scale,
        -box.min.y * scale,
        -center.z * scale,
      ] as [number, number, number],
    };
  }, [clone, dimensions.width, dimensions.depth, dimensions.height]);

  useMemo(() => {
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [clone]);

  return (
    <group>
      <primitive
        object={clone}
        scale={bounds.scale}
        position={bounds.position}
      />
      {selected && (
        <mesh position={[0, dimensions.height / 2, 0]}>
          <boxGeometry
            args={[
              dimensions.width * 1.04,
              dimensions.height * 1.04,
              dimensions.depth * 1.04,
            ]}
          />
          <meshBasicMaterial
            color="#D8A55D"
            wireframe
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

type FurnitureDrag = {
  id: string;
  pointerId: number;
  startX: number;
  startZ: number;
  originX: number;
  originZ: number;
  nextX: number;
  nextZ: number;
  moved: boolean;
};

export default function SceneObjects3D({ editable = true }: { editable?: boolean } = {}) {
  // TECHUVO_RESPONSIVE_2D_AND_FURNITURE_3D_V1
  const drag = useRef<FurnitureDrag | null>(null);
  const updateObject = useArchitectStore((state) => state.updateSceneObject);

  const setOrbitLocked = (active: boolean) => {
    window.dispatchEvent(new CustomEvent("techuvo:furniture-drag", { detail: { active } }));
  };

  useEffect(() => () => {
    window.dispatchEvent(new CustomEvent("techuvo:furniture-drag", { detail: { active: false } }));
  }, []);

  const rayOnHeight = (event: ThreeEvent<PointerEvent>, height: number) => {
    const hit = new THREE.Vector3();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -height);
    return event.ray.intersectPlane(plane, hit) ? hit : null;
  };

  const endDrag = (event: ThreeEvent<PointerEvent>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    event.stopPropagation();
    drag.current = null;
    setOrbitLocked(false);
    try {
      (event.target as unknown as { releasePointerCapture?: (id: number) => void })
        .releasePointerCapture?.(event.pointerId);
    } catch { /* Pointer capture may have ended when the canvas resized. */ }
    if (current.moved) {
      updateObject(current.id, { position: { x: current.nextX, y: current.nextZ } });
    }
  };

  const objects = useArchitectStore(
    (state) => state.plan.sceneObjects ?? []
  );

  const selectedId = useArchitectStore(
    (state) => state.selectedObjectId
  );

  const selectObject = useArchitectStore(
    (state) => state.selectSceneObject
  );

  const walls = useArchitectStore((state) => state.plan.walls);
  const ceilingHeight = useMemo(() => {
    const heights = walls.map((wall) => wall.height).filter((height) => Number.isFinite(height) && height > 1.7);
    return heights.length ? Math.min(...heights) : 2.7;
  }, [walls]);

  const rendered = useMemo(
    () =>
      objects
        .filter((object) => Boolean(SCENE_ASSETS[object.assetId]))
        .map((object) => ({
          object,
          asset: SCENE_ASSETS[object.assetId],
          parts: SCENE_ASSETS[object.assetId].modelUrl
            ? []
            : getParts(object.assetId),
        })),
    [objects]
  );

  return (
    <group>
      {rendered.map(({ object, parts, asset }) => {
        const isCeilingFixture = /chandelier|pendant|ceiling[ _-]?(?:fan|lamp|light)|hanging[ _-]?light/i.test(asset.name);
        const isLightFixture = /chandelier|pendant|lantern|light|sconce|lamp/i.test(asset.name);
        const mountedHeight = isCeilingFixture
          ? Math.max(0, ceilingHeight - asset.dimensions.height * object.scale.z)
          : 0;
        // One real light per fixture, capped across the room to protect interactive framerate.
        const lightIndex = rendered.filter(({ asset: candidate }) =>
          /chandelier|pendant|lantern|light|sconce|lamp/i.test(candidate.name)
        ).findIndex(({ object: candidate }) => candidate.id === object.id);
        return (
        <group
          key={object.id}
          position={[object.position.x, mountedHeight, object.position.y]}
          rotation={[0, -object.rotation, 0]}
          scale={[object.scale.x, object.scale.z, object.scale.y]}
          onClick={(event) => {
            event.stopPropagation();
            selectObject(object.id);
          }}
          onPointerDown={(event) => {
            if (!editable || event.button !== 0) return;
            event.stopPropagation();
            const hit = rayOnHeight(event, mountedHeight);
            if (!hit) return;
            selectObject(object.id);
            drag.current = {
              id: object.id, pointerId: event.pointerId,
              startX: hit.x, startZ: hit.z,
              originX: object.position.x, originZ: object.position.y,
              nextX: object.position.x, nextZ: object.position.y,
              moved: false,
            };
            setOrbitLocked(true);
            try {
              (event.target as unknown as { setPointerCapture?: (id: number) => void })
                .setPointerCapture?.(event.pointerId);
            } catch { /* Selection still works if capture is unsupported. */ }
          }}
          onPointerMove={(event) => {
            const current = drag.current;
            if (!editable || !current || current.id !== object.id || current.pointerId !== event.pointerId) return;
            event.stopPropagation();
            const hit = rayOnHeight(event, mountedHeight);
            if (!hit) return;
            const nextX = Math.round((current.originX + hit.x - current.startX) * 100) / 100;
            const nextZ = Math.round((current.originZ + hit.z - current.startZ) * 100) / 100;
            if (!Number.isFinite(nextX) || !Number.isFinite(nextZ)) return;
            current.nextX = nextX;
            current.nextZ = nextZ;
            current.moved ||= Math.hypot(nextX - current.originX, nextZ - current.originZ) > 0.02;
            if (current.moved) event.eventObject.position.set(nextX, mountedHeight, nextZ);
          }}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {isLightFixture && lightIndex >= 0 && lightIndex < 8 && (
            <pointLight
              position={[0, Math.min(asset.dimensions.height * object.scale.z, 1.8), 0]}
              color="#fff0d4"
              intensity={5}
              distance={5}
              decay={2}
            />
          )}
          {object.assetId === "queen-bed" && (
            <LuxuryUpholsteredBed selected={selectedId === object.id} />
          )}
          {asset.modelUrl && (
            <Suspense fallback={null}>
              <LibraryModel
                url={asset.modelUrl}
                rotationY={asset.modelRotationY}
                dimensions={asset.dimensions}
                selected={selectedId === object.id}
              />
            </Suspense>
          )}
          {parts.map((part, index) => (
            <mesh
              key={index}
              position={part.position}
              castShadow
              receiveShadow
            >
              <boxGeometry args={part.size} />
              <meshStandardMaterial
                color={
                  selectedId === object.id
                    ? "#D8A55D"
                    : part.color
                }
                roughness={0.65}
              />
            </mesh>
          ))}
        </group>
        );
      })}
    </group>
  );
}
