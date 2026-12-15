// TECHUVO_RAILING_INFILL_V2
import * as THREE from "three";
import type { ArchitecturalStaircase } from "../../types/architecture";
import type { StairGeometry } from "../../engine/geometry/stairGeometryEngine";

type Point = { x: number; y: number; z: number };

function Beam({
  start, end, radius, color,
}: {
  start: Point;
  end: Point;
  radius: number;
  color: string;
}) {
  const a = new THREE.Vector3(start.x, start.y, start.z);
  const b = new THREE.Vector3(end.x, end.y, end.z);
  const direction = b.clone().sub(a);
  const length = direction.length();

  if (length < 0.001) return null;

  const midpoint = a.clone().add(b).multiplyScalar(0.5);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize()
  );

  return (
    <mesh position={midpoint} quaternion={quaternion} castShadow>
      <cylinderGeometry args={[radius, radius, length, 10]} />
      <meshStandardMaterial
        color={color}
        metalness={0.55}
        roughness={0.3}
      />
    </mesh>
  );
}

function GlassPanel({
  start, end, height,
}: {
  start: Point;
  end: Point;
  height: number;
}) {
  const a = new THREE.Vector3(start.x, start.y, start.z);
  const b = new THREE.Vector3(end.x, end.y, end.z);
  const distance = Math.hypot(b.x - a.x, b.z - a.z);

  if (distance < 0.05) return null;

  const angle = Math.atan2(b.x - a.x, b.z - a.z);
  const rise = b.y - a.y;
  const slope = Math.atan2(rise, distance);

  return (
    <mesh
      position={[
        (a.x + b.x) / 2,
        (a.y + b.y) / 2 - height / 2,
        (a.z + b.z) / 2,
      ]}
      rotation={[slope, angle, 0]}
    >
      <boxGeometry args={[0.025, height - 0.12, distance]} />
      <meshPhysicalMaterial
        color="#b9e4ec"
        metalness={0}
        roughness={0.08}
        transmission={0.72}
        transparent
        opacity={0.78}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

export default function ParametricStairRailings({
  stair, geometry,
}: {
  stair: ArchitecturalStaircase;
  geometry: StairGeometry;
}) {
  const config = stair.design?.railing;
  const style = config?.style ?? "steel";

  if (style === "none") return null;

  const height = Math.max(0.7, config?.height ?? 0.95);
  const spacing = Math.max(0.2, config?.postSpacing ?? 0.9);

  const color =
    style === "timber" ? "#866344" :
    style === "wrought-iron" ? "#24282b" :
    style === "glass" ? "#b2bcc4" :
    style === "cable" ? "#9ba3aa" :
    "#727b82";

  const leftEnabled = config?.leftEnabled ?? stair.railingLeft;
  const rightEnabled = config?.rightEnabled ?? stair.railingRight;
  const flights = [...new Set(geometry.steps.map(s => s.flight))];

  return (
    <group>
      {flights.flatMap(flight => {
        const steps = geometry.steps
          .filter(s => s.flight === flight)
          .sort((a, b) => a.topElevation - b.topElevation);

        if (!steps.length) return [];

        return [leftEnabled, rightEnabled].flatMap((enabled, side) => {
          if (!enabled) return [];

          const sign = side === 0 ? -1 : 1;
          const xOffset = sign * (steps[0].width / 2 + 0.035);

          const first = steps[0];
          const last = steps[steps.length - 1];

          const start = {
            x: first.center.x + xOffset - stair.position.x,
            y: first.topElevation + height,
            z: first.center.z - stair.position.y,
          };

          const end = {
            x: last.center.x + xOffset - stair.position.x,
            y: last.topElevation + height,
            z: last.center.z - stair.position.y,
          };

          const length = Math.hypot(
            end.x - start.x,
            end.z - start.z
          );

          const count = Math.max(1, Math.ceil(length / spacing));

          const posts = Array.from({ length: count + 1 }, (_, i) => {
            const t = i / count;
            const nearest = steps[Math.min(
              steps.length - 1,
              Math.round(t * (steps.length - 1))
            )];

            const bottom = {
              x: nearest.center.x + xOffset - stair.position.x,
              y: nearest.topElevation,
              z: nearest.center.z - stair.position.y,
            };

            return {
              bottom,
              top: { ...bottom, y: bottom.y + height },
            };
          });

          const railStart = posts[0].top;
          const railEnd = posts[posts.length - 1].top;

          return [
            <group key={`${flight}-${side}`}>
              <Beam
                start={railStart}
                end={railEnd}
                radius={style === "timber" ? 0.035 : 0.023}
                color={color}
              />

              {style === "glass" && (
                <GlassPanel
                  start={railStart}
                  end={railEnd}
                  height={height}
                />
              )}

              {style === "cable" && [0.25, 0.45, 0.65].map(fraction => (
                <Beam
                  key={fraction}
                  start={{
                    ...railStart,
                    y: railStart.y - height * fraction,
                  }}
                  end={{
                    ...railEnd,
                    y: railEnd.y - height * fraction,
                  }}
                  radius={0.006}
                  color={color}
                />
              ))}

              {(style === "timber" || style === "steel") &&
                [0.4, 0.7].map(fraction => (
                  <Beam
                    key={fraction}
                    start={{
                      ...railStart,
                      y: railStart.y - height * fraction,
                    }}
                    end={{
                      ...railEnd,
                      y: railEnd.y - height * fraction,
                    }}
                    radius={0.012}
                    color={color}
                  />
                ))}

              {posts.map((post, i) => (
                <Beam
                  key={i}
                  start={post.bottom}
                  end={post.top}
                  radius={style === "timber" ? 0.025 : 0.014}
                  color={color}
                />
              ))}
            </group>
          ];
        });
      })}
    </group>
  );
}
