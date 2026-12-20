// TECHUVO_INTEGRATED_ESTIMATION_V8017

import * as THREE from "three";
import type { FloorPlan, Point2D } from "../../types/architecture";

import { SCENE_ASSETS } from "../../data/sceneAssets";

import {
  projectTakeoffV66
} from "./projectTakeoffV8016B66";

import {
  materialNameV66,
  materialRateV66,
  SQFT_PER_M2_V66
} from "./materialPricingV8016B66";

import {
  geometryAreaV67,
  measureAndDisposeV67
} from "./geometryAreaV8016B67";

import {
  detectPlanarRooms
} from "../geometry/planarRooms";

import {
  compileCeilingEnvelopeV32
} from "../geometry/ceilingEnvelopeV32";

import {
  compileCeilingEnvelopeV41,
  type CeilingZoneV41
} from "../geometry/ceilingEnvelopeV41";

import {
  compileStairCeilingCutoutsV55
} from "../geometry/stairCeilingCutoutsV55";

import {
  getStaircaseOpeningRect
} from "../geometry/stairOpeningGeometry";

import {
  createStairFloorFinishV26
} from "../geometry/stairFloorFinishV26";

import {
  subtractConvexFloorVoidsV24,
  type TriangleV24
} from "../geometry/convexFloorVoidV24";

import {
  approximateOverlapAreaV67B
} from "../geometry/floorRegionsV67B";

import {
  openingWithinWallV71
} from "../geometry/openingPlacementV71";

import {
  siteGroundPatchesV74,
  sitePlanWallsV74
} from "../site/siteModelV74";

export type EstimateUnitV17 = "ft²" | "each" | "ft" | "lot";

export type EstimateLineV17 = {
  key: string;
  category: string;
  name: string;
  quantity: number;
  unit: EstimateUnitV17;
  rate: number | null;
  source?: string;
  note?: string;
  materialIdV19?: string;
  rateOriginV19?: "benchmark"|"family"|"surface"|"allowance";
  defaultWasteV19?: string;
};

export type PriceInputV17 = {
  mode: "installed" | "separate";
  installed: string;
  material: string;
  labor: string;
  waste: string;
  automaticRateV19?: boolean;
  automaticWasteV19?: boolean;
};

export function validNumberV17(value: string | number) {
  if (typeof value === "string" && !value.trim()) return null;

  const n = Number(value);

  return Number.isFinite(n) && n >= 0 && n <= 1e9
    ? n
    : null;
}

export function defaultPriceV17(
  line: EstimateLineV17
): PriceInputV17 {
  return {
    mode: "installed",
    installed: line.rate?.toString() ?? "",
    material: "",
    labor: "",
    waste: line.defaultWasteV19 ?? "0"
  };
}

export function calculateLineV17(
  line: EstimateLineV17,
  input: PriceInputV17
) {
  if(input.automaticRateV19||input.automaticWasteV19){
    const defaults=defaultPriceV17(line);
    input={...input,installed:input.automaticRateV19?defaults.installed:input.installed,
      waste:input.automaticWasteV19?defaults.waste:input.waste};
  }
  const quantity = validNumberV17(line.quantity);

  if (quantity === null) return null;

  if (input.mode === "installed") {
    const rate = validNumberV17(input.installed);

    if (rate === null) return null;

    return {
      material: 0,
      labor: 0,
      combined: quantity * rate,
      total: quantity * rate
    };
  }

  const materialRate = validNumberV17(input.material);
  const laborRate = validNumberV17(input.labor);
  const waste = validNumberV17(input.waste);

  if (
    materialRate === null ||
    laborRate === null ||
    waste === null ||
    waste > 1000
  ) return null;

  const material =
    quantity * materialRate * (1 + waste / 100);

  const labor = quantity * laborRate;

  return {
    material,
    labor,
    combined: 0,
    total: material + labor
  };
}

export function calculateTotalV17(
  lines: EstimateLineV17[],
  prices: Record<string, PriceInputV17>,
  taxPercent = 0,
  markupPercent = 0,
  contingencyPercent = 0
) {
  let material = 0;
  let labor = 0;
  let combined = 0;
  let unpriced = 0;

  for (const line of lines) {
    const cost = calculateLineV17(
      line,
      prices[line.key] ?? defaultPriceV17(line)
    );

    if (!cost) {
      unpriced++;
      continue;
    }

    material += cost.material;
    labor += cost.labor;
    combined += cost.combined;
  }

  const percentage = (n: number) =>
    Number.isFinite(n)
      ? Math.max(0, Math.min(n, 1000)) / 100
      : 0;

  const subtotal = material + labor + combined;

  // Tax applies only to explicitly separated material costs.
  const tax = material * percentage(taxPercent);

  const markup =
    (subtotal + tax) * percentage(markupPercent);

  const contingency =
    (subtotal + tax + markup) *
    percentage(contingencyPercent);

  return {
    material,
    labor,
    combined,
    subtotal,
    tax,
    markup,
    contingency,
    total: subtotal + tax + markup + contingency,
    unpriced
  };
}

function ringPathV17(
  path: THREE.Path,
  vertices: readonly Point2D[]
) {
  vertices.forEach((p, i) => {
    if (i === 0) path.moveTo(p.x, p.y);
    else path.lineTo(p.x, p.y);
  });

  path.closePath();
}

export function measureCeilingZoneV17(
  zone: Pick<CeilingZoneV41, "outer" | "holes" | "areaM2">,
  stairs: ReturnType<typeof compileStairCeilingCutoutsV55>
) {
  const shape = new THREE.Shape();

  ringPathV17(shape, zone.outer);

  for (const points of zone.holes) {
    const hole = new THREE.Path();
    ringPathV17(hole, points);
    shape.holes.push(hole);
  }

  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(Math.PI / 2);

  try {
    const original = geometryAreaV67(geometry);

    if (
      Math.abs(original - zone.areaM2) >
      Math.max(0.02, zone.areaM2 * 0.002)
    ) {
      throw new Error("Ceiling triangulation mismatch");
    }

    if (!stairs.length) return original;

    const p = geometry.getAttribute("position");
    const idx = geometry.getIndex();
    const count = idx ? idx.count : p.count;

    const triangles: TriangleV24[] = [];

    for (let i = 0; i + 2 < count; i += 3) {
      const indices = [i, i + 1, i + 2].map(
        n => idx ? idx.getX(n) : n
      );

      triangles.push(
        indices.map(k => ({
          x: p.getX(k),
          y: p.getZ(k)
        })) as TriangleV24
      );
    }

    const remaining = subtractConvexFloorVoidsV24(
      triangles,
      stairs.map(h => h.polygon)
    );

    return remaining.reduce((sum, tri) => {
      const [a,b,c] = tri;

      return sum + Math.abs(
        (b.x-a.x)*(c.y-a.y) -
        (b.y-a.y)*(c.x-a.x)
      ) / 2;
    }, 0);

  } finally {
    geometry.dispose();
  }
}

export function constructionTakeoffV17(plan: FloorPlan) {
  const original = projectTakeoffV66(plan);
  const warnings = [...original.warnings];

  const lines = new Map<string, EstimateLineV17>();

  function add(line: EstimateLineV17) {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) return;

    const existing = lines.get(line.key);

    if (existing) {
      existing.quantity += line.quantity;
    } else {
      lines.set(line.key, { ...line });
    }
  }

  // Existing floor, wall, roof and exterior quantities.
  for (const row of original.quantities) {
    const benchmark = materialRateV66(
      row.materialId,
      row.surface
    );

    add({
      key: row.key,
      category: row.surface,
      name: materialNameV66(row.materialId),
      materialIdV19: row.materialId,
      quantity: row.sqft,
      unit: "ft²",
      rate: benchmark?.rate ?? null,
      source: benchmark?.source,
      note: benchmark?.description
    });
  }

  const activeId =
    plan.activeLevelId ?? plan.levels?.[0]?.id;

  const levels = plan.levels?.length
    ? plan.levels.map(level => ({
        id: level.id,
        name: level.name,
        walls: level.id === activeId
          ? plan.walls : level.walls,
        openings: level.id === activeId
          ? plan.openings : level.openings,
        objects: level.id === activeId
          ? plan.sceneObjects : level.sceneObjects
      }))
    : [{
        id: "legacy",
        name: "Ground floor",
        walls: plan.walls,
        openings: plan.openings,
        objects: plan.sceneObjects
      }];

  function addCeiling(levelId: string, area: number) {
    const level = plan.levels?.find(l => l.id === levelId);

    const material =
      `ceiling:${level?.ceilingFinishV44 ?? "paint-white"}`;

    const benchmark = materialRateV66(material, "ceiling");

    add({
      key: `ceiling:${material}`,
      category: "ceiling",
      name: materialNameV66(material),
      quantity: area * SQFT_PER_M2_V66,
      unit: "ft²",
      rate: benchmark?.rate ?? null,
      source: benchmark?.source,
      note: benchmark?.description
    });
  }

  // Match the actual production ceiling renderer.
  try {
    const liveRooms: Record<
      string, ReturnType<typeof detectPlanarRooms>
    > = {};

    for (const level of levels) {
      liveRooms[level.id] = detectPlanarRooms(level.walls);
    }

    const preview = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("roofPreview")
      : null;

    let fallbackIds: readonly string[] | undefined;

    if (preview === "v41") {
      const coverage = compileCeilingEnvelopeV41(plan);

      if (coverage.ok) {
        fallbackIds = coverage.fallbackLevelIds;

        for (const zone of coverage.zones) {
          try {
            const source = plan.levels?.find(
              l => l.id === zone.levelId
            );

            const stairs = source
              ? compileStairCeilingCutoutsV55(
                  plan, source, zone.elevation
                )
              : [];

            addCeiling(
              zone.levelId,
              measureCeilingZoneV17(zone, stairs)
            );

          } catch {
            warnings.push(
              `Ceiling zone ${zone.id} requires measurement review.`
            );
          }
        }
      } else {
        warnings.push(
          "V41 ceiling coverage rejected; using production ceiling fallback."
        );
      }
    }

    const layers = compileCeilingEnvelopeV32(
      plan,
      liveRooms,
      getStaircaseOpeningRect
    );

    for (const layer of layers) {
      if (fallbackIds && !fallbackIds.includes(layer.levelId)) {
        continue;
      }

      const source = plan.levels?.find(
        l => l.id === layer.levelId
      );

      const stairs = source
        ? compileStairCeilingCutoutsV55(
            plan, source, layer.elevation
          )
        : [];

      for (const room of layer.rooms) {
        if (layer.rooms.some(other =>
          other !== room &&
          approximateOverlapAreaV67B(
            room.boundary, other.boundary
          ) > 0.00001
        )) {
          warnings.push(
            `Overlapping ceiling region ${room.id} excluded.`
          );
          continue;
        }

        try {
          const geometry = createStairFloorFinishV26(
            room.boundary,
            layer.legacyOpenings,
            [...layer.linkedOpenings, ...stairs]
          );

          addCeiling(
            layer.levelId,
            measureAndDisposeV67(geometry)
          );
        } catch {
          warnings.push(
            `Ceiling ${room.id} requires measurement review.`
          );
        }
      }
    }

  } catch {
    warnings.push("Automatic ceiling measurement requires review.");
  }

  // Door, window and object inventories.
  for (const level of levels) {
    const seenOpenings = new Set<string>();

    for (const wall of level.walls) {
      if (wall.curveControl) {
        if (level.openings.some(o => o.wallId === wall.id)) {
          warnings.push(
            `${level.name}: curved wall openings require manual review.`
          );
        }
        continue;
      }

      const length = Math.hypot(
        wall.end.x-wall.start.x,
        wall.end.y-wall.start.y
      );

      const openings = level.openings
        .filter(o => o.wallId === wall.id)
        .sort((a,b) => a.offset-b.offset);

      let cursor = 0;

      for (const opening of openings) {
        if (seenOpenings.has(opening.id)) continue;
        seenOpenings.add(opening.id);

        const left = opening.offset-opening.width/2;
        const right = opening.offset+opening.width/2;

        if (
          !openingWithinWallV71(length,wall.height,opening) ||
          left < cursor-0.001
        ) {
          warnings.push(
            `${level.name}: invalid or overlapping opening ${opening.id} excluded.`
          );
          continue;
        }

        cursor = right;

        const door = opening.type === "door";

        const style = door
          ? opening.doorDesignV48 ?? "classic"
          : opening.windowDivisions ?? "single";

        const finish = door
          ? opening.doorFinish ?? "original"
          : opening.glazing ?? "clear";

        const dimensions =
          `${opening.width.toFixed(3)} × ${opening.height.toFixed(3)} m`;

        const custom = Boolean(opening.shapePoints?.length);

        const key = [
          opening.type,
          style,
          finish,
          dimensions,
          opening.trimProfile,
          opening.trimFinish,
          custom ? opening.id : "standard"
        ].join(":");

        add({
          key,
          category: door ? "doors" : "windows",
          name: `${style} ${opening.type} · ${finish} · ${dimensions}`,
          quantity: 1,
          unit: "each",
          rate: null,
          note: custom
            ? "Custom aperture: supplier quote required."
            : "Confirm product specification and installed price."
        });
      }
    }

    for (const opening of level.openings) {
      if (!level.walls.some(w => w.id === opening.wallId)) {
        warnings.push(
          `${level.name}: orphan opening ${opening.id} excluded.`
        );
      }
    }

    const seenObjects = new Set<string>();

    for (const object of level.objects ?? []) {
      if (seenObjects.has(object.id)) continue;
      seenObjects.add(object.id);

      const asset = SCENE_ASSETS[object.assetId];

      if (asset?.category === "vehicle") continue;

      const size = asset
        ? [
            asset.dimensions.width * object.scale.x,
            asset.dimensions.depth * object.scale.y,
            asset.dimensions.height * object.scale.z
          ].map(n => Number.isFinite(n)
            ? n.toFixed(2) : "?").join(" × ")
        : "";

      add({
        key: `object:${object.assetId}:${size}`,
        category: asset?.category === "landscape"
          ? "landscaping"
          : "furnishings",
        name: `${asset?.name ?? object.assetId}${size ? ` · ${size} m` : ""}`,
        quantity: 1,
        unit: "each",
        rate: null,
        note: "Supply and installation price required."
      });
    }
  }

  // Site scenery is not automatically treated as paid landscaping.
  let siteGroundSqft: number | null = null;

  if (plan.siteV74) {
    try {
      siteGroundSqft = siteGroundPatchesV74(
        plan.siteV74,
        sitePlanWallsV74(plan)
      ).reduce((sum,p) => sum+p.w*p.d, 0)
        * SQFT_PER_M2_V66;
    } catch {
      warnings.push("Site ground area requires review.");
    }
  }

  warnings.push(
    "Procedural scenery and unassigned parcel ground are not billed automatically.",
    "Foundation, structural framing, MEP, stairs and other unmeasured assemblies require separate estimates.",
    "Tax is applied only to separately entered material costs. Confirm the applicable tax treatment."
  );

  return {
    lines: [...lines.values()],
    warnings: [...new Set(warnings)],
    siteGroundSqft
  };
}
