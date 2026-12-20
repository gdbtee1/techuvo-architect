import {
  addRoofQuantitiesV68,
  addExteriorQuantitiesV68,
  type FloorFootprintV68
} from "./additionalSurfacesV8016B68";

// TECHUVO_NET_QUANTITIES_V8016B67

import * as THREE from "three";

import {
  measureAndDisposeV67
} from "./geometryAreaV8016B67";

import {
  createStairFloorFinishV26
} from "../geometry/stairFloorFinishV26";

import {
  finishUsesWallFacesV8016B5
} from "../geometry/floorFinishBoundsV8016B5";

import {
  hasShapedWindowV43,
  buildShapedWallGeometryV43,
  buildShapedWallOutlineV73O
} from "../geometry/shapedWallGeometryV73OR3";

import {
  wallCoreFinishV34
} from "../lighting/wallFinishContinuityV8016B34";

import type { FloorPlan } from "../../types/architecture";

import {
  approximateOverlapAreaV67B
} from "../geometry/floorRegionsV67B";


import { rectangularWallSections } from "../geometry/rectangularWallSections";
import { compileLevelSlabAssemblyV73P } from "../geometry/slabConstructionV73P";

import {
  SQFT_PER_M2_V66,
  type SurfaceV66
} from "./materialPricingV8016B66";

export type QuantityV66 = {
  key: string;
  materialId: string;
  surface: SurfaceV66;
  sqft: number;
};

export function projectTakeoffV66(plan: FloorPlan) {

  const quantities = new Map<string, QuantityV66>();
  const warnings: string[] = [];
  const floorFootprints: FloorFootprintV68[] = [];

  function add(
    surface: SurfaceV66,
    materialId: string,
    squareMeters: number
  ) {
    if (!Number.isFinite(squareMeters) || squareMeters <= 0) return;

    const key = `${surface}:${materialId}`;

    const current = quantities.get(key) ?? {
      key,
      surface,
      materialId,
      sqft: 0
    };

    current.sqft += squareMeters * SQFT_PER_M2_V66;
    quantities.set(key, current);
  }

  const levels = plan.levels ?? [];
  const hasLevels = levels.length > 0;

  const activeId = plan.activeLevelId ?? levels[0]?.id;

  const measurementLevels = hasLevels
    ? levels.map(level => ({
        id: level.id,
        name: level.name,
        elevation: level.elevation,
        walls: level.id === activeId ? plan.walls : level.walls,
        openings: level.id === activeId
          ? plan.openings
          : level.openings,
        spaces: level.id === activeId
          ? (plan.spaces ?? level.spaces ?? [])
          : (level.spaces ?? [])
      }))
    : [{
        id: "ground",
        name: "Ground floor",
        elevation: 0,
        walls: plan.walls,
        openings: plan.openings,
        spaces: plan.spaces ?? []
      }];

  for (const level of measurementLevels) {

    // Read the same accepted floor regions as the building.
    try {
      const assembly = compileLevelSlabAssemblyV73P(
        plan,
        hasLevels ? level.id : "legacy"
      );

      const regions = assembly.regions;

      for (const region of regions) {
        floorFootprints.push({
          elevation: assembly.elevation,
          boundary: [...region.boundary]
        });
      }

      for (const issue of assembly.issues) {
        warnings.push(`${level.name}: ${issue}`);
      }

      for (const region of regions) {

        const overlaps = regions.some(other =>
          other !== region &&
          approximateOverlapAreaV67B(
            region.boundary,
            other.boundary
          ) > 0.00001
        );

        if (overlaps) {
          warnings.push(
            `${level.name}: overlapping floor ${region.id} excluded.`
          );
          continue;
        }

        try {
          const geometry = createStairFloorFinishV26(
            region.boundary,
            assembly.cutouts.legacy,
            assembly.cutouts.linked,
            1,
            finishUsesWallFacesV8016B5(region.space)
              ? assembly.finishMasks
              : []
          );

          const netArea = measureAndDisposeV67(geometry);

          add(
            "floor",
            region.space.floor.materialId,
            netArea
          );

        } catch {
          warnings.push(
            `${level.name}: floor ${region.id} could not be measured.`
          );
        }
      }

    } catch {
      warnings.push(`${level.name}: floor quantity requires review.`);
    }

    // Measure visible wall faces rather than wall volume.
    for (const wall of level.walls) {

      const openings = level.openings.filter(
        opening => opening.wallId === wall.id
      );

      // Curved wall visual segments require separate parity validation.
      if (wall.curveControl) {
        warnings.push(
          `${level.name}: curved wall ${wall.id} requires quantity review.`
        );
        continue;
      }

      try {

        let faceArea: number;

        if (hasShapedWindowV43(wall, level.openings)) {

          const solid = buildShapedWallGeometryV43(
            wall,
            level.openings
          );

          if (!solid) {
            throw new Error("Wall solid could not be constructed.");
          }

          solid.dispose();

          const outline = buildShapedWallOutlineV73O(
            wall,
            level.openings
          );

          if (!outline) {
            throw new Error("Wall finish outline unavailable.");
          }

          const geometry = new THREE.ShapeGeometry(outline);

          faceArea = measureAndDisposeV67(geometry);

        } else {

          if (
            wall.sculptCutsV73Q7?.length ||
            openings.some(o => o.shapePoints?.length)
          ) {
            throw new Error("Unresolved custom opening.");
          }

          const sections = rectangularWallSections(
            wall,
            level.openings
          );

          faceArea = sections.reduce(
            (sum, section) =>
              sum + section.width * section.height,
            0
          );
        }

        // Both sides can have independent finishes.
        for (const side of ["positive", "negative"] as const) {

          const material =
            wall.faceFinishesV73O?.[side] ??
            wallCoreFinishV34(wall);

          add("wall", material, faceArea);
        }

      } catch {
        warnings.push(`${level.name}: wall ${wall.id} requires review.`);
      }
    }
  }

  addRoofQuantitiesV68(
    plan,
    add,
    warnings
  );

  addExteriorQuantitiesV68(
    plan,
    floorFootprints,
    add,
    warnings
  );

  return {
    quantities: Array.from(quantities.values()),
    warnings: Array.from(new Set(warnings))
  };
}
