import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Wall } from "../../../types/architecture";
import { buildAdaptiveFootprint } from "../../../engine/roof/adaptiveFootprint";
import { buildShedInfill } from "../../../engine/roof/shedInfill";

type Props = {
  walls: Wall[];
  eave: number;
  pitch: number;
  direction: "x" | "z";
  color?: string;
};

export default function AdaptiveShedWalls({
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
      if (outline.length < 3) continue;

      const values = outline.map(
        p => direction === "x" ? p.x : p.y
      );

      const options = {
        eave,
        pitch,
        axis: direction,
        minimum: Math.min(...values)
      };

      for (let i = 0; i < outline.length; i++) {
        const a = outline[i];
        const b = outline[(i + 1) % outline.length];

        for (const triangle of buildShedInfill(a, b, options)) {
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

  useEffect(() => () => geometry.dispose(), [geometry]);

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
