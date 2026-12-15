import { findMissingWallCandidates } from "../engine/geometry/missingWallCandidates";
import { repairWallTopology } from "../engine/geometry/repairWallTopology";
import { analyzeWallConnectivity } from "../engine/geometry/wallConnectivity";
import { analyzeExteriorFootprint } from "./analyzeExteriorFootprint";
import { repairWallJunctions } from "./repairWallJunctions";
import { analyzeRoomBoundaries } from "./aiRoomBoundaries";
import type { DetectedRoomBoundary } from "./aiRoomBoundaries";
import { snapReconstructedWalls } from "./snapReconstructedWalls";
import type { FloorPlan, Wall, Opening } from "../types/architecture";


// TECHUVO_AI_EDITABLE_SPACES_V1

import type {
  ArchitecturalSpace,
  ArchitecturalSpaceKind,
  FloorMaterialId,
} from "../types/architecture";

type AIRoomInput = {
  name?: string;
  kind?: string;
  confidence?: number;
  boundary?: Array<{ x: number; y: number }>;
};

function classifyAISpace(
  name: string,
  kind: string
): ArchitecturalSpaceKind {
  const value = `${name} ${kind}`.toLowerCase();

  if (value.includes("pool")) return "pool";
  if (value.includes("garage")) return "garage";
  if (value.includes("terrace")) return "terrace";
  if (value.includes("patio")) return "patio";
  if (value.includes("balcony")) return "balcony";
  if (value.includes("garden") || value.includes("yard")) {
    return "garden";
  }

  return "interior";
}

function defaultFloorMaterial(
  name: string,
  kind: ArchitecturalSpaceKind
): FloorMaterialId {
  const value = name.toLowerCase();

  if (kind === "pool") return "pool-water";

  if (
    kind === "terrace" ||
    kind === "patio" ||
    kind === "balcony" ||
    kind === "garden"
  ) {
    return "outdoor-pavers";
  }

  if (kind === "garage") return "concrete-polished";

  if (
    value.includes("bath") ||
    value.includes("laundry")
  ) {
    return "ceramic-tile";
  }

  if (
    value.includes("kitchen") ||
    value.includes("wine")
  ) {
    return "stone-travertine";
  }

  return "oak-natural";
}

export function convertAIRoomsToSpaces(
  rooms: AIRoomInput[],
  imageWidth: number,
  imageHeight: number,
  pixelsPerMeter: number
): ArchitecturalSpace[] {
  if (
    !Number.isFinite(imageWidth) ||
    !Number.isFinite(imageHeight) ||
    !Number.isFinite(pixelsPerMeter) ||
    imageWidth <= 0 ||
    imageHeight <= 0 ||
    pixelsPerMeter <= 0
  ) {
    return [];
  }

  return rooms.flatMap((room, index) => {
    if (
      !Array.isArray(room.boundary) ||
      room.boundary.length < 3
    ) {
      return [];
    }

    const boundary = room.boundary.map(point => ({
      x: (point.x - imageWidth / 2) / pixelsPerMeter,
      y: (point.y - imageHeight / 2) / pixelsPerMeter,
    }));

    if (
      boundary.some(
        point =>
          !Number.isFinite(point.x) ||
          !Number.isFinite(point.y)
      )
    ) {
      return [];
    }

    const area = Math.abs(
      boundary.reduce((sum, point, i) => {
        const next = boundary[(i + 1) % boundary.length];

        return sum +
          point.x * next.y -
          next.x * point.y;
      }, 0) / 2
    );

    if (area < 0.2) return [];

    const name = room.name || `Space ${index + 1}`;
    const kind = classifyAISpace(
      name,
      room.kind || ""
    );

    return [{
      id: `ai-space-${index}-${crypto.randomUUID()}`,
      name,
      kind,
      boundary,
      floor: {
        materialId: defaultFloorMaterial(name, kind),
        rotation: 0,
        scale: 1,
      },
      elevation: 0,
      visible: true,
      source: "ai" as const,
      confidence: room.confidence ?? 0.5,
    }];
  });
}


type Point = { x: number; y: number };

type AIWall = {
  start: Point;
  end: Point;
  kind?: string;
  thickness_px?: number | null;
  confidence: number;
};

type AIOpening = {
  kind: string;
  center: Point;
  width_px?: number | null;
  confidence: number;
};

type AIAnalysis = {
  image_width: number;
  image_height: number;
  walls: AIWall[];
  rooms?: DetectedRoomBoundary[];
  openings?: AIOpening[];
};

export type SavedAIAnalysis = {
  analysis: AIAnalysis;
  pixelsPerMeter: number;
  filename?: string;
};

export function convertAIAnalysisToPlan(
  saved: SavedAIAnalysis
): FloorPlan {
  const { analysis, pixelsPerMeter } = saved;

  if (
    !Number.isFinite(pixelsPerMeter) ||
    pixelsPerMeter <= 0
  ) {
    throw new Error("Blueprint calibration is invalid.");
  }

  if (
    !Number.isFinite(analysis.image_width) ||
    !Number.isFinite(analysis.image_height) ||
    analysis.image_width <= 0 ||
    analysis.image_height <= 0
  ) {
    throw new Error("AI image dimensions are invalid.");
  }

  if (!Array.isArray(analysis.walls) || !analysis.walls.length) {
    throw new Error("AI did not detect any walls.");
  }

  const halfWidth = analysis.image_width / 2;
  const halfHeight = analysis.image_height / 2;

  function toMeters(point: Point): Point {
    return {
      x: (point.x - halfWidth) / pixelsPerMeter,
      y: (point.y - halfHeight) / pixelsPerMeter,
    };
  }

  const detectedWalls: Wall[] = analysis.walls
    .filter((wall) => {
      if (
        !wall.start ||
        !wall.end ||
        !Number.isFinite(wall.start.x) ||
        !Number.isFinite(wall.start.y) ||
        !Number.isFinite(wall.end.x) ||
        !Number.isFinite(wall.end.y)
      ) return false;

      if (wall.confidence < 0.5) return false;

      const dx = wall.end.x - wall.start.x;
      const dy = wall.end.y - wall.start.y;

      return Math.hypot(dx, dy) / pixelsPerMeter >= 0.25;
    })
    .map((wall) => ({
      id: crypto.randomUUID(),
      start: toMeters(wall.start),
      end: toMeters(wall.end),
      thickness: wall.thickness_px
        ? Math.max(
            0.08,
            Math.min(0.5, wall.thickness_px / pixelsPerMeter)
          )
        : wall.kind === "exterior"
          ? 0.25
          : 0.12,
      height: 2.8,
    }));

  // Connect nearby detected endpoints and remove duplicates.
  // TECHUVO_JUNCTION_REPAIR_CONNECTED_V1
  const snappedWalls = snapReconstructedWalls(
    detectedWalls,
    0.15
  );

  // TECHUVO_TOPOLOGY_REPAIR_INTEGRATION_V1
  const junctionWalls = repairWallJunctions(
    snappedWalls,
    0.22
  );

  // TECHUVO_VALIDATED_TOPOLOGY_V2
  // Repair observed junctions, but do not invent missing walls.
  const walls = repairWallTopology(junctionWalls, 0.12);

  const missingWallCandidates = findMissingWallCandidates(
    walls,
    2.5
  );

  console.info(
    "[Techuvo Architect] Unverified wall candidates:",
    missingWallCandidates.length
  );

  console.info(
    "[Techuvo Architect] Wall junction repair:",
    {
      originalWalls: detectedWalls.length,
      afterSnapping: snappedWalls.length,
      afterJunctionRepair: walls.length,
    }
  );


  // TECHUVO_WALL_CONNECTIVITY_AUDIT_V1
  const connectivity = analyzeWallConnectivity(
    walls,
    0.08,
    0.75
  );

  console.info(
    "[Techuvo Architect] Wall connectivity:",
    {
      totalWalls: connectivity.wallCount,
      totalEndpoints: connectivity.endpointCount,
      connectedEndpoints:
        connectivity.connectedEndpointCount,
      danglingEndpoints:
        connectivity.danglingEndpoints.length,
      candidateGaps:
        connectivity.candidateGaps.length,
    }
  );

  console.table(
    connectivity.candidateGaps.slice(0, 20).map(
      (gap) => ({
        firstWall: gap.first.wallId,
        firstSide: gap.first.side,
        secondWall: gap.second.wallId,
        secondSide: gap.second.side,
        gapMeters: Number(gap.distance.toFixed(3)),
      })
    )
  );

  // TECHUVO_RECONSTRUCTION_AUDIT_V1
  const reconstructionAudit = {
    aiDetectedWalls: analysis.walls.length,
    passedConfidenceAndLength: detectedWalls.length,
    afterEndpointSnapping: walls.length,
    removedByFiltering:
      analysis.walls.length - detectedWalls.length,
    removedBySnapping:
      detectedWalls.length - walls.length,
    aiDetectedRooms: analysis.rooms?.length ?? 0,
    aiDetectedOpenings: analysis.openings?.length ?? 0,
  };

  console.table(reconstructionAudit);


  if (!walls.length) {
    throw new Error("No sufficiently confident walls were detected.");
  }


  // TECHUVO_AI_OPENINGS_V1
  // Attach confident AI-detected openings to nearby wall segments.
  const openings: Opening[] = [];

  for (const detected of analysis.openings ?? []) {
    const kind = detected.kind.toLowerCase();

    const type =
      kind.includes("window") ? "window" :
      kind.includes("door") ? "door" :
      null;

    if (!type || detected.confidence < 0.65) continue;

    if (
      !detected.center ||
      !Number.isFinite(detected.center.x) ||
      !Number.isFinite(detected.center.y)
    ) continue;

    const center = toMeters(detected.center);

    const requestedWidth =
      detected.width_px &&
      Number.isFinite(detected.width_px) &&
      detected.width_px > 0
        ? detected.width_px / pixelsPerMeter
        : type === "door" ? 0.9 : 1.2;

    const width = Math.max(
      0.6,
      Math.min(2.4, requestedWidth)
    );

    let best:
      | { wall: Wall; offset: number; distance: number }
      | null = null;

    for (const wall of walls) {
      const dx = wall.end.x - wall.start.x;
      const dy = wall.end.y - wall.start.y;
      const length = Math.hypot(dx, dy);

      if (length < width + 0.2) continue;

      const ux = dx / length;
      const uy = dy / length;

      const projected =
        (center.x - wall.start.x) * ux +
        (center.y - wall.start.y) * uy;

      if (
        projected < width / 2 + 0.1 ||
        projected > length - width / 2 - 0.1
      ) continue;

      const closestX = wall.start.x + ux * projected;
      const closestY = wall.start.y + uy * projected;

      const distance = Math.hypot(
        center.x - closestX,
        center.y - closestY
      );

      // Avoid assigning an opening to a distant wall.
      if (distance > 0.35) continue;

      if (!best || distance < best.distance) {
        best = { wall, offset: projected, distance };
      }
    }

    if (!best) continue;

    const overlaps = openings.some((existing) =>
      existing.wallId === best.wall.id &&
      Math.abs(existing.offset - best.offset) <
        (existing.width + width) / 2 + 0.1
    );

    if (overlaps) continue;

    openings.push({
      id: crypto.randomUUID(),
      wallId: best.wall.id,
      type,
      offset: best.offset,
      width,
      height: type === "door" ? 2.1 : 1.3,
      sillHeight: type === "door" ? 0 : 0.9,
    });
  }


  // TECHUVO_ROOM_ANALYSIS_V1
  // Analyze detected rooms without converting uncertain edges to walls.
  const roomAnalysis = analyzeRoomBoundaries(
    analysis.rooms ?? []
  );

  const roomSummary = {
    indoorRooms: roomAnalysis.indoorRooms.length,
    outdoorRooms: roomAnalysis.outdoorRooms.length,
    boundaryEdges: roomAnalysis.edges.length,
    sharedEdges: roomAnalysis.edges.filter(
      edge => edge.shared
    ).length,
  };

  console.info(
    "[Techuvo Architect] AI room-boundary analysis:",
    roomSummary
  );


  // TECHUVO_FOOTPRINT_DIAGNOSTIC_V1
  const footprint = analyzeExteriorFootprint(
    analysis.walls,
    analysis.rooms ?? [],
    pixelsPerMeter
  );

  const footprintSummary = {
    exteriorWallSegments: footprint.exteriorSegments.length,
    indoorRooms: footprint.indoorRoomCount,
    outdoorRooms: footprint.outdoorRoomCount,
    unresolvedEndpoints: footprint.unresolvedEndpoints.length,
    perimeterClosed: footprint.closed,
  };

  console.info(
    "[Techuvo Architect] Exterior footprint:",
    footprintSummary
  );


  const now = new Date().toISOString();
  const levelId = crypto.randomUUID();

  return {
    // TECHUVO_PLAN_SPACES_INTEGRATION_V2
    spaces: convertAIRoomsToSpaces(
      saved.analysis.rooms ?? [],
      saved.analysis.image_width,
      saved.analysis.image_height,
      saved.pixelsPerMeter
    ),

    id: crypto.randomUUID(),
    name: saved.filename
      ? `AI Reconstruction — ${saved.filename}`
      : "AI Reconstructed Building",
    units: "meters",
    walls,
    openings,
    sceneObjects: [],
    levels: [
      {
        id: levelId,
        name: "Ground Floor",
        index: 0,
        elevation: 0,
        height: 2.8,
        walls,
        openings,
        sceneObjects: [],
      },
    ],
    activeLevelId: levelId,
    createdAt: now,
    updatedAt: now,
  };
}
