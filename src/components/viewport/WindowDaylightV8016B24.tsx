import {resolveLightingStudioV45}
  from "../../engine/lighting/lightingStudioV8016B45";

import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";

// TECHUVO_WINDOW_DAYLIGHT_V8016B24
import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type {
  FloorPlan,
  Opening,
  Point2D
} from "../../types/architecture";

import {
  detectPlanarRooms
} from "../../engine/geometry/planarRooms";


// TECHUVO_AREA_DAYLIGHT_V8016B25
RectAreaLightUniformsLib.init();

function contains(
  poly: Point2D[],
  p: Point2D
): boolean {
  let inside = false;

  for (
    let i = 0, j = poly.length - 1;
    i < poly.length;
    j = i++
  ) {
    const a = poly[i];
    const b = poly[j];

    if (
      (a.y > p.y) !== (b.y > p.y) &&
      p.x <
        (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x
    ) inside = !inside;
  }

  return inside;
}

export default function WindowDaylightV8016B24({
  plan,
  enabled
}: {
  plan: FloorPlan;
  enabled: boolean;
}) {
  const lightingV45 = resolveLightingStudioV45(
    plan.siteV74?.visualsV75?.lightingStudioV45
  );

  const active = enabled && lightingV45.daylightMode !== "off";
  const areaMode = lightingV45.daylightMode === "area";
  const power = lightingV45.daylightPower;
  const isolated = lightingV45.roomOnly;

  const [owner, setOwner] = useState("");

  const ownerRef = useRef("");
  const sampleTime = useRef(0);

  const rooms = useMemo(() => {
    const levels = plan.levels?.length
      ? plan.levels
      : [{
          id: plan.activeLevelId ?? "ground",
          elevation: 0,
          walls: plan.walls
        }];

    return levels.flatMap(level =>
      detectPlanarRooms(level.walls).map(room => ({
        id: level.id + "/" + room.id,
        elevation: level.elevation,
        points: room.points,
        height: Math.max(
          2.7,
          ...level.walls.map(w => w.height)
        )
      }))
    );
  }, [plan]);

  useFrame(({camera}, delta) => {
    if (!active || !isolated) return;

    sampleTime.current += delta;

    if (sampleTime.current < 0.25) return;

    sampleTime.current = 0;

    const p = camera.position;

    const room = rooms
      .filter(r =>
        p.y >= r.elevation &&
        p.y < r.elevation + r.height &&
        contains(r.points,{x:p.x,y:p.z})
      )
      .sort((a,b) => b.elevation-a.elevation)[0];

    const next = room?.id ?? "";

    if (ownerRef.current !== next) {
      ownerRef.current = next;
      setOwner(next);
    }
  });

  const lights = useMemo(() => {
    if (!active) return [];

    const levels = plan.levels?.length
      ? plan.levels
      : [{
          id: plan.activeLevelId ?? "ground",
          elevation: 0,
          walls: plan.walls,
          spaces: plan.spaces,
          openings: plan.openings
        }];

    const result: {
      id: string;
      position: [number, number, number];
      target: THREE.Object3D;
      area: number;
      roomId: string;
      width: number;
      height: number;
      rotationY: number;
      centerY: number;
      intensity: number;
    }[] = [];

    for (const level of levels) {
      const detectedRooms =
        detectPlanarRooms(level.walls);

      const polygons =
        detectedRooms.map(room => room.points);

      const openings: Opening[] =
        "openings" in level &&
        Array.isArray(level.openings)
          ? level.openings
          : level.id === plan.activeLevelId
            ? plan.openings
            : [];

      for (const opening of openings) {
        if (opening.type !== "window") continue;

        const wall = level.walls.find(
          w => w.id === opening.wallId
        );

        // Curved and shaped openings require
        // their canonical aperture geometry.
        if (!wall || wall.curveControl ||
            opening.shapePoints?.length) continue;

        const dx = wall.end.x-wall.start.x;
        const dz = wall.end.y-wall.start.y;
        const length = Math.hypot(dx,dz);

        if (length < 0.01) continue;

        if (
          opening.width <= 0 ||
          opening.height <= 0 ||
          opening.offset-opening.width/2 < 0 ||
          opening.offset+opening.width/2 > length ||
          opening.sillHeight < 0 ||
          opening.sillHeight+opening.height >
            wall.height
        ) continue;

        const cx =
          wall.start.x + dx/length*opening.offset;

        const cz =
          wall.start.y + dz/length*opening.offset;

        const nx = -dz/length;
        const nz = dx/length;

        const inset = wall.thickness/2 + 0.10;

        const left = {
          x:cx+nx*inset,
          y:cz+nz*inset
        };

        const right = {
          x:cx-nx*inset,
          y:cz-nz*inset
        };

        const leftInside = polygons.some(
          p => contains(p,left)
        );

        const rightInside = polygons.some(
          p => contains(p,right)
        );

        // Only accept unambiguous room-facing sides.
        if (leftInside === rightInside) continue;

        const direction = leftInside ? 1 : -1;

        const room = detectedRooms.find(r =>
          contains(
            r.points,
            leftInside ? left : right
          )
        );

        if (!room) continue;

        const roomId = level.id + "/" + room.id;

        const px = cx+nx*inset*direction;
        const pz = cz+nz*inset*direction;

        const target = new THREE.Object3D();

        target.position.set(
          px+nx*direction*2.5,
          level.elevation+0.15,
          pz+nz*direction*2.5
        );

        const area =
          opening.width*opening.height;

        result.push({
          id: level.id+"/"+opening.id,
          roomId,
          position: [
            px,
            level.elevation+
              opening.sillHeight+
              opening.height*0.65,
            pz
          ],
          target,
          area,
          width: opening.width,
          height: opening.height,
          rotationY: Math.atan2(
            -nx*direction,
            -nz*direction
          ),
          centerY: level.elevation +
            opening.sillHeight +
            opening.height/2,
          intensity: Math.min(24, 5+area*3)
        });
      }
    }

    // Bound GPU cost: prioritize larger apertures.
    return result
      .sort((a,b) => b.area-a.area);

  }, [plan,active]);

  const visibleLights = useMemo(() => {
    if (!isolated) return lights.slice(0,3);

    if (!owner) return [];

    return lights
      .filter(light => light.roomId === owner)
      .slice(0,3);
  }, [lights,isolated,owner]);

  if (!active) return null;

  return (
    <group name="Techuvo window daylight V24">
      {visibleLights.map(light => (
        <group key={light.id}>
          <primitive object={light.target}/>
          {areaMode ? (
          <rectAreaLight
            position={[
              light.position[0],
              light.centerY,
              light.position[2]
            ]}
            rotation={[0, light.rotationY, 0]}
            width={light.width}
            height={light.height}
            color="#fff8ef"
            intensity={power}
          />
        ) : (
          <spotLight
            position={light.position}
            target={light.target}
            color="#fff8ed"
            intensity={light.intensity*power}
            distance={9}
            decay={2}
            angle={Math.PI/3}
            penumbra={1}
            castShadow
            shadow-mapSize-width={512}
            shadow-mapSize-height={512}
            shadow-bias={-0.0002}
            shadow-normalBias={0.025}
          />
        )}
        </group>
      ))}
    </group>
  );
}
