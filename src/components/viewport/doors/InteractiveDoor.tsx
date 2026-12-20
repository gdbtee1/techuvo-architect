import ParametricDoorV8016B48 from "./ParametricDoorV8016B48";
import type {Opening} from "../../../types/architecture";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

export type InteractiveDoorKind = "hinged" | "revolving" | "bookcase";

interface InteractiveDoorProps {
  modelUrl: string;
  kind: InteractiveDoorKind;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  initiallyOpen?: boolean;
  width?: number;
  height?: number;
  disableInteraction?: boolean;
  openingId?:string;
  finish?: Opening["doorFinish"];
  design?: Opening["doorDesignV48"];
}

const CONFIG = {
  hinged: {
    movingNode: "door_leaf",
    angle: -Math.PI / 2,
    hingeSide: "left",
  },
  revolving: {
    movingNode: "revolving-door_wings",
    angle: Math.PI / 2,
    hingeSide: "center",
  },
  bookcase: {
    movingNode: "secret-bookcase-door_door",
    angle: -Math.PI / 2,
    hingeSide: "left",
  },
} as const;

function createHingePivot(
  moving: THREE.Object3D,
  hingeSide: "left" | "center"
) {
  if (!moving.parent) return null;

  const parent = moving.parent;
  const originalPosition = moving.position.clone();
  const originalQuaternion = moving.quaternion.clone();
  const originalScale = moving.scale.clone();

  moving.updateMatrixWorld(true);

  const bounds = new THREE.Box3().setFromObject(moving);
  if (bounds.isEmpty()) return null;

  const hingeWorld = new THREE.Vector3(
    hingeSide === "left"
      ? bounds.min.x
      : (bounds.min.x + bounds.max.x) / 2,
    (bounds.min.y + bounds.max.y) / 2,
    (bounds.min.z + bounds.max.z) / 2
  );

  const hingeLocal = parent.worldToLocal(hingeWorld.clone());

  const pivot = new THREE.Group();
  pivot.name = `${moving.name}_interactive_hinge`;
  pivot.position.copy(hingeLocal);

  parent.add(pivot);

  moving.position.copy(originalPosition.sub(hingeLocal));
  moving.quaternion.copy(originalQuaternion);
  moving.scale.copy(originalScale);

  pivot.add(moving);

  return pivot;
}

function LegacyInteractiveDoor({
  modelUrl,
  kind,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  initiallyOpen = false,
  width,
  height,
  disableInteraction = false,
  openingId,
  finish = "original",
}: InteractiveDoorProps) {
  const { scene } = useGLTF(modelUrl);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    if (finish !== "original") {
      const colors = { white: "#eeeae2", oak: "#b48658", "oak-dark": "#745b47", charcoal: "#31383d", sage: "#859881" };
      const leaf = clone.getObjectByName(CONFIG[kind].movingNode);
      // Clone individual materials: never recolor the shared GLTF cache or hardware.
      leaf?.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return;
        const recolor = (material: THREE.Material) => {
          const own = material.clone();
          if (own instanceof THREE.MeshStandardMaterial) {
            own.color.set(colors[finish]);
            own.map = null;
          }
          return own;
        };
        child.material = Array.isArray(child.material) ? child.material.map(recolor) : recolor(child.material);
      });
    }
    return clone;
  }, [scene, finish, kind]);
  const [open, setOpen] = useState(initiallyOpen);

  useEffect(()=>{
    if(!openingId)return;

    const handler = (event:Event)=>{
      const detail = (event as CustomEvent<{
        id:string
      }>).detail;

      if(detail?.id===openingId){
        setOpen(previous=>!previous);
      }
    };

    window.addEventListener(
      "techuvo:toggle-door-v57",handler
    );

    return ()=>window.removeEventListener(
      "techuvo:toggle-door-v57",handler
    );

  },[openingId]);

  const pivotRef = useRef<THREE.Object3D | null>(null);

  useEffect(() => {
    const config = CONFIG[kind];
    const moving = model.getObjectByName(config.movingNode);

    if (!moving) {
      console.warn("Door component missing:", config.movingNode);
      pivotRef.current = null;
      return;
    }

    if (kind === "revolving") {
      pivotRef.current = moving;
      return;
    }

    // TECHUVO_DOOR_FITTING_V2
    // This GLB already positions its door_leaf origin at the hinge.
    pivotRef.current = kind === "hinged"
      ? moving
      : createHingePivot(
          moving,
          config.hingeSide === "center" ? "center" : "left"
        );
  }, [model, kind]);

  useFrame((_, delta) => {
    const pivot = pivotRef.current;
    if (!pivot) return;

    const target = open ? CONFIG[kind].angle : 0;

    pivot.rotation.y = THREE.MathUtils.damp(
      pivot.rotation.y,
      target,
      6,
      delta
    );
  });

  return (
    <group
      position={position}
      rotation={rotation}
      scale={[
        scale * (width ? width / 1.006 : 1),
        scale * (height ? height / 2.073 : 1),
        scale * (width ? width / 1.006 : 1),
      ]}
      onClick={(event) => {
        if (disableInteraction) return;
        event.stopPropagation();
        setOpen((previous) => !previous);
      }}
    >
      <primitive object={model} />
    </group>
  );
}


export function InteractiveDoor(props:InteractiveDoorProps) {

  const {width,height,design,kind} = props;

  if(
    kind === "hinged" &&
    design && design !== "legacy" &&
    width && height &&
    Number.isFinite(width) && Number.isFinite(height) &&
    width>.25 && height>.5
  ) {
    return <ParametricDoorV8016B48
      design={design}
      finish={props.finish ?? "white"}
      width={width}
      height={height}
      position={props.position}
      rotation={props.rotation}
      scale={props.scale}
      initiallyOpen={props.initiallyOpen}
      openingId={props.openingId}
      disableInteraction={props.disableInteraction}
    />;
  }

  return <LegacyInteractiveDoor {...props}/>;
}
