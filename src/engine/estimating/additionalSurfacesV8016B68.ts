import { Vector3, type BufferGeometry } from "three";
import type { FloorPlan, Point2D } from "../../types/architecture";

import { buildRoofEnvelopeV19 } from "../geometry/roofOrthogonalV19";
import { prepareRoofInputV64B } from "../geometry/roofLevelCoverageV64B";
import { buildEnvelopeV40 } from "../geometry/roofEnvelopeV40";
import { buildEnvelopeV41 } from "../geometry/roofEnvelopeV41";
import { approximateOverlapAreaV67B } from "../geometry/floorRegionsV67B";

import { getPlatformSizeV76 } from "../exterior/outdoorPlatformsV76";
import { ROOF_PBR_FINISHES } from "../../data/roofPbrFinishes";

import type { SurfaceV66 } from "./materialPricingV8016B66";

type AddQuantity = (
  surface: SurfaceV66,
  materialId: string,
  squareMeters: number
) => void;

export type FloorFootprintV68 = {
  elevation: number;
  boundary: Point2D[];
};

export function upwardSurfaceAreaV68(
  geometry: BufferGeometry
): number {
  const positions = geometry.getAttribute("position");
  const index = geometry.getIndex();

  if (!positions) return 0;

  const count = index ? index.count : positions.count;

  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const ab = new Vector3();
  const ac = new Vector3();
  const normal = new Vector3();

  let area = 0;

  for (let i = 0; i + 2 < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;

    a.fromBufferAttribute(positions, ia);
    b.fromBufferAttribute(positions, ib);
    c.fromBufferAttribute(positions, ic);

    ab.subVectors(b, a);
    ac.subVectors(c, a);
    normal.crossVectors(ab, ac);

    const length = normal.length();

    if (!Number.isFinite(length) || length < 1e-10) continue;

    // Exclude downward-facing undersides and vertical fascia.
    if (normal.y / length <= 0.0001) continue;

    area += length / 2;
  }

  return area;
}

export function roofMaterialIdV68(plan: FloorPlan): string {
  if (plan.roof?.style === "flat") {
    return "roof:flat-system";
  }

  const scanned = ROOF_PBR_FINISHES.find(
    item => item.id === plan.roof?.pbrMaterialId
  );

  return `roof:${scanned?.id ?? plan.roof?.finish ?? "shingle-charcoal"}`;
}

export function addRoofQuantitiesV68(
  plan: FloorPlan,
  add: AddQuantity,
  warnings: string[]
) {
  const preview = typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("roofPreview")
    : null;

  const owned = new Set<BufferGeometry>();

  try {
    let roof: BufferGeometry | null = null;

    if (preview === "v40" || preview === "v41") {
      const result = preview === "v41"
        ? buildEnvelopeV41(plan)
        : buildEnvelopeV40(plan);

      for (const geometry of [
        result.roof,
        result.wallInfill,
        result.upperFlashing,
        result.junctionMetal,
        ...result.materialWallInfill.map(item => item.geometry)
      ]) {
        if (geometry) owned.add(geometry);
      }

      if (!result.report.accepted) {
        warnings.push(
          "Roof preview rejected: roofing quantity requires review."
        );
        return;
      }

      roof = result.roof;

      warnings.push(
        "Roof quantity is based on the active preview assembly; verify before ordering."
      );
    } else if (preview) {
      warnings.push(
        `Roof preview ${preview}: automatic roofing quantity not yet supported.`
      );
      return;
    } else {
      roof = buildRoofEnvelopeV19(
        prepareRoofInputV64B(plan).plan
      );

      if (roof) owned.add(roof);

      if (roof && !roof.userData.techuvoRoofLevelRangesV8012) {
        warnings.push(
          "Roof uses an alternate geometry path; measured surface requires review."
        );
      }
    }

    if (!roof) {
      if (plan.walls.length || plan.levels?.some(l => l.walls.length)) {
        warnings.push(
          "Roof quantity unavailable; manual measurement required."
        );
      }
      return;
    }

    const area = upwardSurfaceAreaV68(roof);

    if (area <= 0) {
      warnings.push("No measurable upward-facing roof surfaces.");
      return;
    }

    add("roof", roofMaterialIdV68(plan), area);

    if (plan.roof?.style === "flat") {
      warnings.push(
        "Flat roof requires a specified waterproof roofing system and custom rate."
      );
    }

    warnings.push(
      "Roof flashing, gutters, insulation and structural framing are excluded."
    );

  } catch {
    warnings.push("Roof measurement failed; manual review required.");
  } finally {
    owned.forEach(geometry => geometry.dispose());
  }
}

export function addExteriorQuantitiesV68(
  plan: FloorPlan,
  floors: FloorFootprintV68[],
  add: AddQuantity,
  warnings: string[]
) {
  const platforms = (plan.outdoorSlabs ?? []).filter(slab => {
    const { width, depth } = getPlatformSizeV76(slab);

    return Number.isFinite(width) &&
      Number.isFinite(depth) &&
      width > 0.2 &&
      depth > 0.2;
  });

  for (const slab of platforms) {
    const { width, depth } = getPlatformSizeV76(slab);
    const [[x0, z0], [x1, z1]] = slab.bounds;

    const elevation = Number.isFinite(slab.elevation)
      ? slab.elevation
      : 0;

    const boundary = [
      { x: x0, y: z0 },
      { x: x1, y: z0 },
      { x: x1, y: z1 },
      { x: x0, y: z1 }
    ];

    const overlapsPlatform = platforms.some(other => {
      if (other === slab) return false;
      if (Math.abs((other.elevation || 0) - elevation) > 0.25) {
        return false;
      }

      const [[a,z],[b,w]] = other.bounds;

      return Math.min(x1,b) - Math.max(x0,a) > 0.001 &&
        Math.min(z1,w) - Math.max(z0,z) > 0.001;
    });

    const overlapsFloor = floors.some(floor =>
      Math.abs(floor.elevation - elevation) < 0.5 &&
      approximateOverlapAreaV67B(
        boundary,
        floor.boundary
      ) > 0.001
    );

    if (overlapsPlatform || overlapsFloor) {
      warnings.push(
        `${slab.name}: overlapping platform excluded to avoid double billing.`
      );
      continue;
    }

    const material = slab.material.toLowerCase();

    const customStructure =
      slab.kind === "deck" ||
      Math.abs(elevation) > 0.25;

    const id = customStructure
      ? `exterior:custom-${material}`
      : slab.kind==="driveway"||slab.kind==="walkway"
        ? `exterior:${slab.kind}-${slab.material}`
        : `exterior:${slab.authoredV76&&(slab.material==="brick-pavers"||slab.material==="asphalt")?slab.material:material}`;

    add("exterior", id, width * depth);

    if (slab.covered || slab.columns || customStructure) {
      warnings.push(
        `${slab.name}: covers, columns and supporting structures require separate estimates.`
      );
    }
  }
}
