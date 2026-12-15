// TECHUVO_FIT_TO_HOUSE_BRIDGE_V1
// Preliminary straight-stair placement based on the customer's own level polygons.
// Not building-code, structural, egress, or 3D-walkthrough certification.
import type {
  ArchitecturalStaircase,
  BuildingLevel,
  FloorPlan,
  Point2D,
  Wall,
} from "../../types/architecture";
import { getStaircaseOpeningRect } from "../geometry/stairOpeningGeometry";
import {
  generateStaircaseCandidates,
  type Polygon,
  type StaircaseCandidate,
} from "./StaircaseFitEngine";
import { validateStaircaseConnection } from "./StaircaseConnectionValidator";
import { polygonsOverlap } from "./stairGeometryPredicates";

export type StaircaseFitOption = {
  id: string;
  changes: Pick<ArchitecturalStaircase,
    "position" | "rotation" | "width" | "length" | "stepCount" | "totalRise" | "fitMode">;
  footprint: Polygon;
  lowerLanding: Polygon;
  upperLanding: Polygon;
  riserHeight: number;
  treadDepth: number;
  distanceFromCurrent: number;
};

export type StaircaseFitReport = {
  options: StaircaseFitOption[];
  message: string;
  evaluated: number;
  preliminary: true;
};

function rectangle(minX: number, minY: number, maxX: number, maxY: number): Polygon {
  return { points: [
    { x: minX, y: minY }, { x: maxX, y: minY },
    { x: maxX, y: maxY }, { x: minX, y: maxY },
  ] };
}

function centroid(poly: Polygon): Point2D {
  const n = poly.points.length;
  return {
    x: poly.points.reduce((s, p) => s + p.x, 0) / n,
    y: poly.points.reduce((s, p) => s + p.y, 0) / n,
  };
}

function availableSpaces(plan: FloorPlan, level: BuildingLevel): Polygon[] {
  const spaces = (level.spaces?.length ? level.spaces :
    level.id === plan.activeLevelId ? plan.spaces ?? [] : []);

  return spaces
    .filter(space => space.visible && (space.kind === "interior" || space.kind === "garage"))
    .filter(space => space.boundary.length >= 3 && space.boundary.every(p =>
      Number.isFinite(p.x) && Number.isFinite(p.y),
    ))
    .map(space => ({ points: space.boundary.map(p => ({ x: p.x, y: p.y })) }));
}

// Conservative obstacle envelopes: walls (including curved walls) and other stairs.
// Door swings and furniture geometry still require future 3D checks.
function wallObstacles(walls: Wall[]): Polygon[] {
  const result: Polygon[] = [];
  for (const wall of walls) {
    const samples: Point2D[] = [];
    const segments = wall.curveControl ? 12 : 1;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      if (wall.curveControl) {
        const u = 1 - t;
        samples.push({
          x: u*u*wall.start.x + 2*u*t*wall.curveControl.x + t*t*wall.end.x,
          y: u*u*wall.start.y + 2*u*t*wall.curveControl.y + t*t*wall.end.y,
        });
      } else {
        samples.push({
          x: wall.start.x + t * (wall.end.x - wall.start.x),
          y: wall.start.y + t * (wall.end.y - wall.start.y),
        });
      }
    }
    const radius = Math.max(0.07, wall.thickness / 2 + 0.08);
    for (let i = 0; i + 1 < samples.length; i++) {
      const a = samples[i], b = samples[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 1e-5) continue;
      const nx = -(b.y - a.y) * radius / len;
      const ny = (b.x - a.x) * radius / len;
      result.push({ points: [
        { x: a.x + nx, y: a.y + ny },
        { x: b.x + nx, y: b.y + ny },
        { x: b.x - nx, y: b.y - ny },
        { x: a.x - nx, y: a.y - ny },
      ] });
    }
  }
  return result;
}

function floorObstacles(level: BuildingLevel, excludedStairId: string): Polygon[] {
  return [
    ...wallObstacles(level.walls),
    ...(level.staircases ?? [])
      .filter(s => s.id !== excludedStairId && s.visible)
      .flatMap(s => {
        const rect = getStaircaseOpeningRect(s);
        return rect ? [rectangle(rect.minX, rect.minZ, rect.maxX, rect.maxZ)] : [];
      }),
  ];
}

// Candidate search uses the bottom-center; saved staircases use their center.
// The 3D renderer and floor-opening engine consume the saved centered position.
function toSavedChanges(
  stair: ArchitecturalStaircase,
  candidate: StaircaseCandidate,
  rise: number,
): StaircaseFitOption["changes"] {
  const half = candidate.run / 2;
  return {
    position: {
      x: candidate.position.x - Math.sin(candidate.rotation) * half,
      y: candidate.position.y + Math.cos(candidate.rotation) * half,
    },
    rotation: candidate.rotation * 180 / Math.PI,
    width: stair.width,
    length: candidate.run,
    stepCount: candidate.riserCount,
    totalRise: rise,
    fitMode: "straight-v1",
  };
}

export function fitStraightStaircaseToPlan(
  plan: FloorPlan,
  stair: ArchitecturalStaircase,
): StaircaseFitReport {
  const empty = (message: string, evaluated = 0): StaircaseFitReport => ({
    options: [], message, evaluated, preliminary: true,
  });

  if (stair.type !== "straight") return empty(
    "Automatic fitting currently supports straight flights only. Curved, U-shaped and branched stairs need path-based validation.",
  );

  const levels = plan.levels ?? [];
  const lower = levels.find(l => l.id === stair.sourceLevelId);
  const upper = levels.find(l => l.id === stair.destinationLevelId);
  if (!lower || !upper || upper.elevation <= lower.elevation) {
    return empty("This staircase must connect two existing levels with increasing elevations.");
  }
  const rise = upper.elevation - lower.elevation;
  const lowerRegions = availableSpaces(plan, lower);
  const upperRegions = availableSpaces(plan, upper);
  if (!lowerRegions.length || !upperRegions.length) {
    return empty("Both floors need editable interior floor polygons before Fit to House can evaluate placements.");
  }

  const lowerObstacles = floorObstacles(lower, stair.id);
  const upperObstacles = floorObstacles(upper, stair.id);
  const landingDepth = Math.max(1.0, stair.landingDepth);
  const width = Math.max(0.8, stair.width);
  const current = stair.position;

  const nearest = (poly: Polygon) => {
    const p = centroid(poly);
    return Math.hypot(p.x - current.x, p.y - current.y);
  };
  // Bound UI work on huge custom plans; never claim this sampled search is exhaustive.
  const lowerCandidates = [...lowerRegions].sort((a, b) => nearest(a) - nearest(b)).slice(0, 3);
  const upperCandidates = [...upperRegions].sort((a, b) => nearest(a) - nearest(b)).slice(0, 5);
  const options: StaircaseFitOption[] = [];
  let evaluated = 0;

  for (const lowerFloor of lowerCandidates) {
    let scannedHere = 0;
    generateStaircaseCandidates({
      sourceElevation: lower.elevation,
      destinationElevation: upper.elevation,
      availableRegion: lowerFloor,
      obstacles: lowerObstacles,
      minWidth: width,
      preferredTreadDepth: 0.28,
      minRiserHeight: 0.15,
      maxRiserHeight: 0.19,
    }, candidate => {
      if (++scannedHere > 900) return false;
      evaluated++;
      const changes = toSavedChanges(stair, candidate, rise);
      const proposedStair: ArchitecturalStaircase = { ...stair, ...changes };
      const opening = getStaircaseOpeningRect(proposedStair);
      if (!opening) return false;
      const proposedOpening = rectangle(opening.minX, opening.minZ, opening.maxX, opening.maxZ);
      // Do not punch holes through upper-level walls or other staircases.
      if (upperObstacles.some(obstacle => polygonsOverlap(obstacle, proposedOpening))) return false;

      for (const upperFloor of upperCandidates) {
        const connection = validateStaircaseConnection(candidate, {
          lowerFloor,
          upperFloor,
          lowerElevation: lower.elevation,
          upperElevation: upper.elevation,
          slabThickness: 0.24, // Preliminary estimate only; actual slab must be verified.
          minimumHeadroom: 2.1,
          landingDepth,
          lowerObstacles,
          upperObstacles,
          // Preview the opening that would be derived from this saved staircase.
          upperOpenings: [proposedOpening],
        });
        if (!connection.valid) continue;
        const distanceFromCurrent = Math.hypot(
          changes.position.x - current.x,
          changes.position.y - current.y,
        );
        options.push({
          id: `${candidate.position.x.toFixed(3)}:${candidate.position.y.toFixed(3)}:${candidate.rotation.toFixed(3)}:${candidate.riserCount}`,
          changes,
          footprint: connection.flight,
          lowerLanding: connection.lowerLanding,
          upperLanding: connection.upperLanding,
          riserHeight: candidate.riserHeight,
          treadDepth: candidate.treadDepth,
          distanceFromCurrent,
        });
        break;
      }
      return false; // Collect and rank all checked placements rather than the search engine's hash-first 100.
    });
  }

  options.sort((a, b) => a.distanceFromCurrent - b.distanceFromCurrent);
  const unique: StaircaseFitOption[] = [];
  for (const option of options) {
    if (unique.some(p =>
      Math.hypot(p.changes.position.x - option.changes.position.x,
        p.changes.position.y - option.changes.position.y) < 0.65 &&
      p.changes.rotation === option.changes.rotation,
    )) continue;
    unique.push(option);
    if (unique.length === 5) break;
  }

  return {
    options: unique,
    evaluated,
    preliminary: true,
    message: unique.length
      ? "Preliminary placements found. Check the 2D preview, upstairs floor support and actual 3D walkthrough before construction use."
      : "No placement passed this limited straight-stair search. Try moving the staircase, adding floor surfaces or adjusting clearances; this does not prove the building cannot fit stairs.",
  };
}
