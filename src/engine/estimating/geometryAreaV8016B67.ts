// TECHUVO_GEOMETRY_AREA_V8016B67

import type { BufferGeometry } from "three";

export function geometryAreaV67(
  geometry: BufferGeometry
): number {

  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();

  if (!position) {
    throw new Error("Missing geometry position attribute.");
  }

  const count = index ? index.count : position.count;

  if (count % 3 !== 0) {
    throw new Error("Invalid triangle geometry.");
  }

  let area = 0;

  for (let i = 0; i < count; i += 3) {

    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const c = index ? index.getX(i + 2) : i + 2;

    const abx = position.getX(b) - position.getX(a);
    const aby = position.getY(b) - position.getY(a);
    const abz = position.getZ(b) - position.getZ(a);

    const acx = position.getX(c) - position.getX(a);
    const acy = position.getY(c) - position.getY(a);
    const acz = position.getZ(c) - position.getZ(a);

    const x = aby * acz - abz * acy;
    const y = abz * acx - abx * acz;
    const z = abx * acy - aby * acx;

    const triangleArea = Math.hypot(x, y, z) * 0.5;

    if (!Number.isFinite(triangleArea)) {
      throw new Error("Invalid surface area.");
    }

    area += triangleArea;
  }

  return area;
}

export function measureAndDisposeV67(
  geometry: BufferGeometry
): number {

  try {
    return geometryAreaV67(geometry);
  } finally {
    geometry.dispose();
  }

}
