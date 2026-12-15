import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Wall } from "../../../types/architecture";
import { buildAdaptiveFootprint } from "../../../engine/roof/adaptiveFootprint";
import { buildGableInfill } from "../../../engine/roof/gableInfill";

type Props = {
  walls: Wall[];
  eave: number;
  pitch: number;
  direction: "x" | "z";
  color?: string;
};

export default function AdaptiveGableWalls({
  walls,
  eave,
  pitch,
  direction,
  color = "#a6a49e"
}: Props) {
  const geometry = useMemo(() => {
    const footprint = buildAdaptiveFootprint(walls);
    const vertices: number[] = [];

    for (const outline of footprint.outlines) {
      const values = outline.map(
        p => direction === "x" ? p.x : p.y
      );

      const min = Math.min(...values);
      const max = Math.max(...values);

      const options = {
        eave,
        pitch,
        axis: direction,
        ridge: (min + max) / 2,
        halfSpan: (max - min) / 2
      };

      for (let i = 0; i < outline.length; i++) {
        const a = outline[i];
        const b = outline[(i + 1) % outline.length];

        const triangles = buildGableInfill(a, b, options);

        for (const triangle of triangles) {
          for (const vertex of triangle) {
            vertices.push(...vertex);
          }
        }
      }
    }

    const result = new THREE.BufferGeometry();

    result.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3)
    );

    result.computeVertexNormals();

    return result;
  }, [walls, eave, pitch, direction]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        color={color}
        roughness={0.9}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
