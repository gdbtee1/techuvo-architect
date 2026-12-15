
import * as THREE from "three";
import type { FloorRect } from "./stairOpeningGeometry";

// TECHUVO_FLOOR_SURFACE_CUTOUTS_V1
// Subtract rectangular openings from horizontal triangle meshes.
// Operates on triangles rather than entire polygons, allowing
// openings to intersect irregular room boundaries.

type Vertex = {
  x: number;
  y: number;
  z: number;
  u: number;
  v: number;
};

const EPS = 1e-7;

function interpolate(a: Vertex, b: Vertex, t: number): Vertex {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    u: a.u + (b.u - a.u) * t,
    v: a.v + (b.v - a.v) * t,
  };
}

function clip(
  polygon: Vertex[],
  axis: "x" | "z",
  value: number,
  keepLess: boolean
): Vertex[] {
  if (!polygon.length) return [];

  const inside = (p: Vertex) =>
    keepLess
      ? p[axis] <= value + EPS
      : p[axis] >= value - EPS;

  const output: Vertex[] = [];

  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[(i + polygon.length - 1) % polygon.length];
    const b = polygon[i];

    const aInside = inside(a);
    const bInside = inside(b);

    if (aInside !== bInside) {
      const delta = b[axis] - a[axis];
      const t = Math.abs(delta) < EPS
        ? 0
        : Math.max(0, Math.min(1, (value - a[axis]) / delta));

      output.push(interpolate(a, b, t));
    }

    if (bInside) output.push(b);
  }

  return output;
}

function subtract(
  polygon: Vertex[],
  hole: FloorRect
): Vertex[][] {
  const pieces: Vertex[][] = [];

  // Partition into disjoint strips around the opening.
  pieces.push(clip(polygon, "x", hole.minX, true));

  let remaining = clip(polygon, "x", hole.minX, false);

  pieces.push(clip(remaining, "x", hole.maxX, false));
  remaining = clip(remaining, "x", hole.maxX, true);

  pieces.push(clip(remaining, "z", hole.minZ, true));
  remaining = clip(remaining, "z", hole.minZ, false);

  pieces.push(clip(remaining, "z", hole.maxZ, false));

  // The final remaining polygon is inside the hole and discarded.
  return pieces.filter(piece => piece.length >= 3);
}

export function subtractFloorSurfaceOpenings(
  source: THREE.BufferGeometry,
  openings: readonly FloorRect[]
): THREE.BufferGeometry {
  const position = source.getAttribute("position");
  const uv = source.getAttribute("uv");

  if (!position || position.itemSize < 3) {
    throw new Error("INVALID_FLOOR_SURFACE_GEOMETRY");
  }

  const validOpenings = openings.filter(rect =>
    [
      rect.minX, rect.maxX,
      rect.minZ, rect.maxZ,
    ].every(Number.isFinite) &&
    rect.maxX > rect.minX &&
    rect.maxZ > rect.minZ
  );

  const index = source.getIndex();
  const count = index ? index.count : position.count;

  const vertices: number[] = [];
  const uvs: number[] = [];

  const read = (i: number): Vertex => {
    const n = index ? index.getX(i) : i;
    const x = position.getX(n);
    const y = position.getY(n);
    const z = position.getZ(n);

    return {
      x, y, z,
      u: uv ? uv.getX(n) : x,
      v: uv ? uv.getY(n) : z,
    };
  };

  for (let i = 0; i + 2 < count; i += 3) {
    let polygons: Vertex[][] = [[
      read(i),
      read(i + 1),
      read(i + 2),
    ]];

    for (const opening of validOpenings) {
      polygons = polygons.flatMap(poly =>
        subtract(poly, opening)
      );
      if (!polygons.length) break;
    }

    for (const polygon of polygons) {
      const a = polygon[0];

      for (let j = 1; j + 1 < polygon.length; j++) {
        const b = polygon[j];
        const c = polygon[j + 1];

        const signedArea =
          (b.x - a.x) * (c.z - a.z) -
          (b.z - a.z) * (c.x - a.x);

        if (Math.abs(signedArea) < EPS) continue;

        for (const p of [a, b, c]) {
          vertices.push(p.x, p.y, p.z);
          uvs.push(p.u, p.v);
        }
      }
    }
  }

  const result = new THREE.BufferGeometry();

  result.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3)
  );

  result.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(uvs, 2)
  );

  result.computeVertexNormals();
  result.computeBoundingBox();
  result.computeBoundingSphere();

  return result;
}
