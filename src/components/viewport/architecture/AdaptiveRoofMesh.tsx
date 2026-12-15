import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Wall } from "../../../types/architecture";
import {
  buildAdaptiveFootprint,
  triangulateFootprint
} from "../../../engine/roof/adaptiveFootprint";
import {
  buildAdaptivePitchedRoof
} from "../../../engine/roof/adaptivePitchedRoof";
import { buildAdaptiveHipRoof } from "../../../engine/roof/adaptiveHipRoof";

type Props = {
  walls: Wall[];
  elevation: number;
  color?: string;
  visible?: boolean;
  style?: "flat" | "gable" | "shed" | "hip";
  pitch?: number;
  direction?: "x" | "z";
};

export default function AdaptiveRoofMesh({
  walls,
  elevation,
  color = "#34383e",
  visible = true,
  style = "flat",
  pitch = 30,
  direction = "x"
}: Props) {
  const footprint = useMemo(
    () => buildAdaptiveFootprint(walls),
    [walls]
  );

  const geometry = useMemo(() => {
    const vertices: number[] = [];

    for (const outline of footprint.outlines) {
      const triangles =
        style === "flat"
          ? triangulateFootprint(outline).map(triangle =>
              triangle.map(point =>
                [point.x, elevation, point.y] as [number, number, number]
              )
            )
          : style === "hip"
            ? buildAdaptiveHipRoof(outline, {
                eave: elevation,
                pitch,
                subdivisions: 3
              })
            : buildAdaptivePitchedRoof(outline, {
              style,
              pitch,
              eave: elevation,
              direction
            });

      for (const triangle of triangles) {
        const [a, b, c] = triangle;

        // Determine projected winding in the XZ plane.
        const signedArea =
          (b[0] - a[0]) * (c[2] - a[2]) -
          (b[2] - a[2]) * (c[0] - a[0]);

        if (Math.abs(signedArea) < 1e-9) continue;

        // In Three.js X/Y/Z coordinates, an upward-facing
        // triangle has negative signed XZ area.
        const ordered =
          signedArea < 0
            ? [a, b, c]
            : [a, c, b];

        for (const vertex of ordered) {
          vertices.push(vertex[0], vertex[1], vertex[2]);
        }
      }
    }

    const result = new THREE.BufferGeometry();

    result.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3)
    );

    // Weld coincident vertices to avoid faceted shading.
    const smoothGeometry = mergeVertices(result, 1e-5);
    result.dispose();
    smoothGeometry.computeVertexNormals();

    return smoothGeometry;
  }, [footprint, elevation, style, pitch, direction]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  if (!visible || !footprint.outlines.length) return null;

  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        color={color}
        roughness={0.88}
        metalness={0.04}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
