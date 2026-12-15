import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Wall } from "../../../types/architecture";
import { buildAdaptiveFootprint, triangulateFootprint } from "../../../engine/roof/adaptiveFootprint";
import { buildAdaptivePitchedRoof } from "../../../engine/roof/adaptivePitchedRoof";
import { buildAdaptiveHipRoof, hipRoofHeight } from "../../../engine/roof/adaptiveHipRoof";

type RoofStyle = "flat" | "gable" | "shed" | "hip";

type Props = {
  walls: Wall[];
  elevation: number;
  style: RoofStyle;
  pitch: number;
  direction: "x" | "z";
  thickness?: number;
  color?: string;
};

type Vertex = [number, number, number];
type Triangle = [Vertex, Vertex, Vertex];

function roofTriangles(
  walls: Wall[],
  elevation: number,
  style: RoofStyle,
  pitch: number,
  direction: "x" | "z"
): Triangle[] {
  const footprint = buildAdaptiveFootprint(walls);
  const triangles: Triangle[] = [];

  for (const outline of footprint.outlines) {
    if (style === "flat") {
      for (const [a, b, c] of triangulateFootprint(outline)) {
        triangles.push([
          [a.x, elevation, a.y],
          [b.x, elevation, b.y],
          [c.x, elevation, c.y]
        ]);
      }
    } else if (style === "hip") {
        triangles.push(...buildAdaptiveHipRoof(outline, {
          eave: elevation,
          pitch,
          subdivisions: 3
        }));
      } else {
        triangles.push(...buildAdaptivePitchedRoof(outline, {
        style,
        pitch,
        eave: elevation,
        direction
      }));
    }
  }

  return triangles;
}

export default function AdaptiveRoofShell({
  walls,
  elevation,
  style,
  pitch,
  direction,
  thickness = 0.18,
  color = "#34383e"
}: Props) {
  const geometry = useMemo(() => {
    const triangles = roofTriangles(
      walls, elevation, style, pitch, direction
    );

    const vertices: number[] = [];

    function addTriangle(a: Vertex, b: Vertex, c: Vertex) {
      vertices.push(...a, ...b, ...c);
    }

    for (const [a, b, c] of triangles) {
      const signedArea =
        (b[0] - a[0]) * (c[2] - a[2]) -
        (b[2] - a[2]) * (c[0] - a[0]);

      const top: Triangle =
        signedArea < 0 ? [a, b, c] : [a, c, b];

      const bottom: Triangle = top.map(
        v => [v[0], v[1] - thickness, v[2]] as Vertex
      ) as Triangle;

      // TECHUVO_ROOF_SHELL_UNDERSIDE_V1
      // The adaptive roof mesh renders the visible top surface.
      // The shell provides the underside and perimeter fascia only.
      addTriangle(bottom[0], bottom[2], bottom[1]);
    }

    // Add vertical fascia faces along the exterior outline.
    const footprint = buildAdaptiveFootprint(walls);

    for (const outline of footprint.outlines) {
      if (outline.length < 3) continue;

      const axisValues = outline.map(
        p => direction === "x" ? p.x : p.y
      );

      const min = Math.min(...axisValues);
      const max = Math.max(...axisValues);
      const ridge = (min + max) / 2;
      const slope = Math.tan(pitch * Math.PI / 180);

      function height(x: number, z: number) {
        if (style === "flat") return elevation;
          if (style === "hip") {
            return hipRoofHeight(
              { x, y: z }, outline, { eave: elevation, pitch }
            );
          }

        const value = direction === "x" ? x : z;

        if (style === "shed") {
          return elevation + (value - min) * slope;
        }

        return elevation +
          Math.max(0, (max - min) / 2 - Math.abs(value - ridge)) * slope;
      }

      for (let i = 0; i < outline.length; i++) {
        const a = outline[i];
        const b = outline[(i + 1) % outline.length];

        const topA: Vertex = [a.x, height(a.x, a.y), a.y];
        const topB: Vertex = [b.x, height(b.x, b.y), b.y];

        const bottomA: Vertex = [
          topA[0], topA[1] - thickness, topA[2]
        ];

        const bottomB: Vertex = [
          topB[0], topB[1] - thickness, topB[2]
        ];

        addTriangle(topA, bottomA, topB);
        addTriangle(topB, bottomA, bottomB);
      }
    }

    const result = new THREE.BufferGeometry();

    result.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3)
    );

    result.computeVertexNormals();

    return result;
  }, [walls, elevation, style, pitch, direction, thickness]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        color={color}
        roughness={0.85}
        metalness={0.04}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
