
import { useMemo,useRef,useState } from "react";
import type {ThreeEvent} from "@react-three/fiber";
import {useArchitectStore} from "../../store/useArchitectStore";
import LinkedStairAssemblyV47 from "./LinkedStairAssemblyV47";
import CurvedStaircase3D from "./CurvedStaircase3D";
import type { StairPathSpecification } from "../../engine/geometry/stairPathEngine";
import type { CurvedTreadSpecification } from "../../engine/geometry/curvedStairTreads";

import ParametricStairRailings from "./ParametricStairRailings";
import StairwellSideWallsV11 from "./StairwellSideWallsV11";
import { getStraightStairTopBridgeV11 } from "../../engine/geometry/stairTransitionGeometryV11"; // TECHUVO_UNIFIED_STAIR_CORE_V11
import { generateEditableStairGeometry } from "../../engine/geometry/editableStairAdapter";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import type {
  ArchitecturalStaircase,
  BuildingLevel,
  FloorPlan,
} from "../../types/architecture";

// TECHUVO_EDITABLE_STAIRS_3D_V1

type Segment = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
};

type Flight = {
  x: number;
  z: number;
  angle: number;
  length: number;
  width: number;
  startRise: number;
  endRise: number;
  steps: number;
};

const FINISHES: Record<
  string,
  { color: string; roughness: number; metalness: number }
> = {
  oak: {
    color: "#b48a56",
    roughness: 0.55,
    metalness: 0,
  },
  walnut: {
    color: "#593927",
    roughness: 0.45,
    metalness: 0,
  },
  concrete: {
    color: "#aaa9a5",
    roughness: 0.88,
    metalness: 0,
  },
  marble: {
    color: "#e5e0d7",
    roughness: 0.22,
    metalness: 0,
  },
  steel: {
    color: "#777d82",
    roughness: 0.35,
    metalness: 0.85,
  },
};

function StairMaterial({ finish }: { finish: string }) {
  const preset = FINISHES[finish] ?? FINISHES.oak;

  return (
    <meshStandardMaterial
      color={preset.color}
      roughness={preset.roughness}
      metalness={preset.metalness}
    />
  );
}

function StairBlock({
  segment,
  finish,
}: {
  segment: Segment;
  finish: string;
}) {
  return (
    <RigidBody type="fixed" colliders={false}>
      <mesh
        position={[segment.x, segment.y, segment.z]}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[segment.w, segment.h, segment.d]}
        />
        <StairMaterial finish={finish} />
      </mesh>

      <CuboidCollider
        args={[
          segment.w / 2,
          segment.h / 2,
          segment.d / 2,
        ]}
        position={[
          segment.x,
          segment.y,
          segment.z,
        ]}
      />
    </RigidBody>
  );
}

function StairFlight({
  flight,
  finish,
  railingLeft,
  railingRight,
}: {
  flight: Flight;
  finish: string;
  railingLeft: boolean;
  railingRight: boolean;
}) {
  const stepCount = Math.max(1, flight.steps);
  const treadDepth = flight.length / stepCount;
  const rise = (flight.endRise - flight.startRise) / stepCount;

  const steps = useMemo(() => {
    const result: Segment[] = [];

    for (let i = 0; i < stepCount; i++) {
      const top = flight.startRise + (i + 1) * rise;

      result.push({
        x: 0,
        // TECHUVO_STRUCTURAL_STAIR_STEPS_V2
        // Continuous structural support beneath each tread.
        y: (flight.startRise + top) / 2,
        z: -flight.length / 2 +
          (i + 0.5) * treadDepth,
        w: flight.width,
        h: Math.max(0.08, top - flight.startRise),
        d: treadDepth,
      });
    }

    return result;
  }, [
    flight.length,
    flight.width,
    flight.startRise,
    flight.endRise,
    stepCount,
    treadDepth,
    rise,
  ]);

  return (
    <group
      position={[flight.x, 0, flight.z]}
      rotation={[0, flight.angle, 0]}
    >
      {steps.map((step, index) => (
        <StairBlock
          key={index}
          segment={step}
          finish={finish}
        />
      ))}

      {[railingLeft, railingRight].map((enabled, side) => {
        if (!enabled) return null;

        const sideX = (
          side === 0 ? -1 : 1
        ) * (flight.width / 2 + 0.035);

        return (
          <group key={side}>
            {steps.filter((_, i) =>
              i % Math.max(1, Math.floor(stepCount / 5)) === 0
            ).map((step, index) => (
              <mesh
                key={index}
                position={[
                  sideX,
                  step.y + step.h / 2 + 0.45,
                  step.z,
                ]}
                castShadow
              >
                <cylinderGeometry args={[0.025, 0.025, 0.9, 8]} />
                <meshStandardMaterial
                  color="#363b40"
                  metalness={0.85}
                  roughness={0.25}
                />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

// TECHUVO_SHARED_EDITABLE_STAIR_RENDERER_V1
// Straight and U-shaped stairs use the same parametric geometry engine
// as generated architectural staircases.

function SharedEditableStaircase({
  stair,
  elevation,
}: {
  stair: ArchitecturalStaircase;
  elevation: number;
}) {
  const geometry = useMemo(
    () => generateEditableStairGeometry(stair),
    [stair]
  );

  const finish = stair.design?.finishes?.treadMaterial ?? stair.material;
  const middle = geometry.landings[0]?.elevation ?? 0;
  const bridge = stair.type === "straight" ? getStraightStairTopBridgeV11(stair) : null;
  const halfWalls = stair.type === "straight" && stair.enclosure !== "open";

  return (
    <group
      position={[
        stair.position.x,
        elevation,
        stair.position.y,
      ]}
      rotation={[0, -THREE.MathUtils.degToRad(stair.rotation), 0]}
    >
      {geometry.steps.map(step => {
        const base = step.flight === 0 ? 0 : middle;
        const height = step.topElevation - base;

        return (
          <StairBlock
            key={step.index}
            segment={{
              x: step.center.x - stair.position.x,
              y: base + height / 2,
              z: step.center.z - stair.position.y,
              w: step.width,
              h: height,
              d: step.depth,
            }}
            finish={finish}
          />
        );
      })}

      {/* Half-walls replace the exposed metal flight rails; entrance and exit remain open. */}
      {!halfWalls && <ParametricStairRailings stair={stair} geometry={geometry} />}
      {halfWalls && <StairwellSideWallsV11 stair={stair} />}
      {/* Bridge only the narrow slab cutout margin, not the entire landing.
          The actual upper level provides the walkable 1.5m+ landing. */}
      {bridge && <StairBlock
        segment={{
          x: bridge.centerX - stair.position.x,
          y: bridge.topElevation - bridge.thickness / 2,
          z: bridge.centerZ - stair.position.y,
          w: bridge.width,
          h: bridge.thickness,
          d: bridge.depth,
        }}
        finish={stair.design?.finishes?.landingMaterial ?? stair.material}
      />}

      {geometry.landings.map((landing, index) => {
        const thickness =
          stair.design?.construction?.landingThickness ?? 0.2;

        return (
          <StairBlock
            key={`landing-${index}`}
            segment={{
              x: landing.center.x - stair.position.x,
              y: landing.elevation - thickness / 2,
              z: landing.center.z - stair.position.y,
              w: landing.width,
              h: thickness,
              d: landing.depth,
            }}
            finish={
              stair.design?.finishes?.landingMaterial ?? stair.material
            }
          />
        );
      })}
    </group>
  );
}

function EditableStaircase({
  stair,
  elevation,
}: {
  stair: ArchitecturalStaircase;
  elevation: number;
}) {
  const width = Math.max(0.7, stair.width);
  const length = Math.max(1.8, stair.length);
  const rise = Math.max(0.3, stair.totalRise);
  const count = Math.max(3, stair.stepCount);

  const layout = useMemo(() => {
    const flights: Flight[] = [];
    const landings: Segment[] = [];

    if (stair.type === "straight") {
      flights.push({
        x: 0,
        z: 0,
        angle: 0,
        length,
        width,
        startRise: 0,
        endRise: rise,
        steps: count,
      });
    } else if (stair.type === "l-shaped") {
      const half = Math.max(1.2, (length - width) / 2);
      const landingDepth = Math.max(
        width,
        stair.landingDepth
      );

      flights.push({
        x: 0,
        z: -half / 2 - landingDepth / 2,
        angle: 0,
        length: half,
        width,
        startRise: 0,
        endRise: rise / 2,
        steps: Math.max(2, Math.floor(count / 2)),
      });

      flights.push({
        x: half / 2 + landingDepth / 2,
        z: 0,
        angle: -Math.PI / 2,
        length: half,
        width,
        startRise: rise / 2,
        endRise: rise,
        steps: Math.max(2, Math.ceil(count / 2)),
      });

      landings.push({
        x: 0,
        y: rise / 2 - 0.09,
        z: 0,
        w: landingDepth,
        h: 0.18,
        d: landingDepth,
      });
    } else {
      const landingDepth = Math.max(
        width,
        stair.landingDepth
      );

      const flightLength = Math.max(
        1.2,
        length - landingDepth
      );

      flights.push({
        x: -width / 2,
        z: -flightLength / 2,
        angle: 0,
        length: flightLength,
        width,
        startRise: 0,
        endRise: rise / 2,
        steps: Math.max(2, Math.floor(count / 2)),
      });

      flights.push({
        x: width / 2,
        z: flightLength / 2 + landingDepth,
        angle: Math.PI,
        length: flightLength,
        width,
        startRise: rise / 2,
        endRise: rise,
        steps: Math.max(2, Math.ceil(count / 2)),
      });

      landings.push({
        x: 0,
        y: rise / 2 - 0.09,
        z: landingDepth / 2,
        w: width * 2,
        h: 0.18,
        d: landingDepth,
      });
    }

    return { flights, landings };
  }, [
    stair.type,
    stair.landingDepth,
    width,
    length,
    rise,
    count,
  ]);

  return (
    <group
      position={[
        stair.position.x,
        elevation,
        stair.position.y,
      ]}
      rotation={[
        0,
        -THREE.MathUtils.degToRad(stair.rotation),
        0,
      ]}
    >
      {layout.flights.map((flight, index) => (
        <StairFlight
          key={index}
          flight={flight}
          finish={stair.material}
          railingLeft={stair.railingLeft}
          railingRight={stair.railingRight}
        />
      ))}

      {layout.landings.map((landing, index) => (
        <StairBlock
          key={`landing-${index}`}
          segment={landing}
          finish={stair.material}
        />
      ))}
    </group>
  );
}


// TECHUVO_LIVE_CURVED_STAIRCASE_V1
function LiveCurvedStaircase({
  stair,
  elevation,
}: {
  stair: ArchitecturalStaircase;
  elevation: number;
}) {
  const radius = stair.shape?.curveRadius ?? 4;
  const sweep = stair.shape?.sweepAngle ?? Math.PI / 2;
  const clockwise = stair.shape?.clockwise ?? false;

  const count = Math.max(2, Math.floor(stair.stepCount));
  const rise = stair.totalRise;
  const width = stair.width;

  const direction = clockwise ? -1 : 1;

  const availableRun = radius * sweep;
  const treadDepth = availableRun / count;

  const valid =
    [radius, sweep, rise, width, treadDepth].every(Number.isFinite) &&
    radius > width / 2 &&
    width > 0 &&
    rise > 0 &&
    sweep > 0 &&
    sweep <= Math.PI * 2 &&
    treadDepth >= 0.22 &&
    rise / count <= 0.22;

  const path: StairPathSpecification = {
    curve: {
      type: "Arc",
      center: { x: 0, y: 0 },
      radius,
      startAngle: 0,
      endAngle: direction * sweep,
    },
    treadDepth,
    totalRise: rise,
    targetRiserHeight: rise / count,
  };

  const treads: CurvedTreadSpecification = {
    center: { x: 0, z: 0 },
    innerRadius: radius - width / 2,
    outerRadius: radius + width / 2,
    startAngle: 0,
    endAngle: direction * sweep,
    baseElevation: 0,
    thickness: 0.12,
  };

  if (!valid) {
    return null;
  }

  return (
    <group
      position={[
        stair.position.x,
        elevation,
        stair.position.y,
      ]}
      rotation={[
        0,
        -THREE.MathUtils.degToRad(stair.rotation),
        0,
      ]}
    >
      <CurvedStaircase3D
        path={path}
        treads={treads}
        color={
          FINISHES[
            stair.design?.finishes?.treadMaterial ??
            stair.material
          ]?.color ?? "#e8e3d9"
        }
      />
    </group>
  );
}

function EditableLinkedStairV47({stair,sourceLevel,destinationLevel,editEnabled}:{stair:ArchitecturalStaircase;sourceLevel:BuildingLevel;destinationLevel:BuildingLevel;editEnabled:boolean}){
  const elevation=sourceLevel.elevation;
  const selected=useArchitectStore(s=>s.selectedStairId===stair.id);
  const select=useArchitectStore(s=>s.selectStaircase);
  const update=useArchitectStore(s=>s.updateStaircase);
  const drag=useRef<{x:number;y:number}|null>(null);
  const [draft,setDraft]=useState<ArchitecturalStaircase['position']|null>(null);
  const actual=draft?{...stair,position:draft}:stair;
  const move=(e:ThreeEvent<PointerEvent>)=>{
    if(!drag.current)return;
    e.stopPropagation();
    const point=e.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-elevation),new THREE.Vector3());
    if(point)setDraft({x:point.x-drag.current.x,y:point.z-drag.current.y});
  };
  const release=(e:ThreeEvent<PointerEvent>)=>{
    if(!drag.current)return;
    e.stopPropagation();
    const next=draft;
    drag.current=null;setDraft(null);
    const target=e.target as unknown as {hasPointerCapture?:(id:number)=>boolean;releasePointerCapture?:(id:number)=>void};
    if(target?.hasPointerCapture?.(e.pointerId))target.releasePointerCapture?.(e.pointerId);
    if(next)update(stair.id,{position:next});
  };
  return <group onClick={e=>{if(!editEnabled)return;e.stopPropagation();select(stair.id);}}>
    <LinkedStairAssemblyV47 stair={actual} elevation={elevation} sourceLevel={sourceLevel} destinationLevel={destinationLevel}/>
    {selected&&editEnabled&&<mesh position={[actual.position.x,elevation+.45,actual.position.y]}
      onPointerDown={e=>{e.stopPropagation();select(stair.id);const hit=e.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-elevation),new THREE.Vector3());
       drag.current={x:(hit?.x??stair.position.x)-stair.position.x,y:(hit?.z??stair.position.y)-stair.position.y};
       const target=e.target as unknown as {setPointerCapture?:(id:number)=>void};target?.setPointerCapture?.(e.pointerId);
      }} onPointerMove={move} onPointerUp={release}>
      <sphereGeometry args={[.26,12,10]}/><meshBasicMaterial color="#00cfe5" transparent opacity={.86} depthTest={false}/>
    </mesh>}
  </group>;
}
export default function EditableStaircases3D({plan,editEnabled=false}:{plan:FloorPlan;editEnabled?:boolean}){
  const levels=plan.levels??[];
  const select=useArchitectStore(s=>s.selectStaircase);
  return <group>{levels.flatMap(level=>(level.staircases??[]).filter(stair=>stair.visible).map(stair=>
    stair.assemblyVersion===47? <EditableLinkedStairV47 key={stair.id} stair={stair} sourceLevel={level} destinationLevel={levels.find(l=>l.id===stair.destinationLevelId)??level} editEnabled={editEnabled}/>
    :<group key={stair.id} onClick={e=>{if(editEnabled){e.stopPropagation();select(stair.id);}}}>
     {stair.type==='curved'?<LiveCurvedStaircase stair={stair} elevation={level.elevation}/>
     :stair.type==='straight'||stair.type==='u-shaped'?<SharedEditableStaircase stair={stair} elevation={level.elevation}/>
     :<EditableStaircase stair={stair} elevation={level.elevation}/>}
    </group>
  ))}</group>;
}
