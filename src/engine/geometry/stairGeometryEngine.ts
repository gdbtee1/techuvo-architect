// TECHUVO_PARAMETRIC_STAIRS_V1
// Pure geometry: no React, Three.js or Rapier dependencies.
// Coordinates use meters. Y is vertical.

export type StairLayout = "straight" | "u-shaped";

export interface StairSpecification {
  id: string;
  layout: StairLayout;
  floorToFloorHeight: number;
  targetRiserHeight: number;
  treadDepth: number;
  flightWidth: number;
  landingDepth: number;
  origin: { x: number; z: number };
}

export interface StairStep {
  index: number;
  flight: number;
  center: { x: number; y: number; z: number };
  width: number;
  depth: number;
  topElevation: number;
  bottomElevation: number;
}

export interface StairLanding {
  center: { x: number; y: number; z: number };
  width: number;
  depth: number;
  elevation: number;
}

export interface StairGeometry {
  specificationId: string;
  riserCount: number;
  riserHeight: number;
  treadDepth: number;
  totalHeight: number;
  steps: StairStep[];
  landings: StairLanding[];
  footprint: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  entry: { x: number; y: number; z: number };
  exit: { x: number; y: number; z: number };
}

export function generateStairGeometry(
  spec: StairSpecification
): StairGeometry {
  const {
    floorToFloorHeight: height,
    targetRiserHeight,
    treadDepth,
    flightWidth,
    landingDepth,
    origin
  } = spec;

  for (const [name, value] of Object.entries({
    height,
    targetRiserHeight,
    treadDepth,
    flightWidth,
    landingDepth,
    originX: origin.x,
    originZ: origin.z
  })) {
    if (!Number.isFinite(value)) {
      throw new Error(`Invalid staircase ${name}`);
    }
  }

  if (
    height <= 0 ||
    targetRiserHeight <= 0 ||
    treadDepth <= 0 ||
    flightWidth <= 0 ||
    landingDepth <= 0
  ) {
    throw new Error("Staircase dimensions must be positive");
  }

  const riserCount = Math.max(
    2,
    Math.ceil(height / targetRiserHeight)
  );

  const riserHeight = height / riserCount;
  const steps: StairStep[] = [];
  const landings: StairLanding[] = [];

  if (spec.layout === "straight") {
    for (let i = 0; i < riserCount; i++) {
      const top = (i + 1) * riserHeight;

      steps.push({
        index: i,
        flight: 0,
        center: {
          x: origin.x,
          y: top - riserHeight / 2,
          z: origin.z + (i + 0.5) * treadDepth
        },
        width: flightWidth,
        depth: treadDepth,
        topElevation: top,
        bottomElevation: top - riserHeight
      });
    }

    return {
      specificationId: spec.id,
      riserCount,
      riserHeight,
      treadDepth,
      totalHeight: height,
      steps,
      landings,
      footprint: {
        minX: origin.x - flightWidth / 2,
        maxX: origin.x + flightWidth / 2,
        minZ: origin.z,
        maxZ: origin.z + riserCount * treadDepth
      },
      entry: { x: origin.x, y: 0, z: origin.z },
      exit: {
        x: origin.x,
        y: height,
        z: origin.z + riserCount * treadDepth
      }
    };
  }

  if (spec.layout !== "u-shaped") {
    throw new Error(`Unsupported staircase layout: ${spec.layout}`);
  }

  // TECHUVO_CONNECTED_U_STAIR_V2
  // Two parallel flights joined by a full-width intermediate landing.
  // Each step's topElevation is its walkable upper surface.

  const firstCount = Math.floor(riserCount / 2);
  const secondCount = riserCount - firstCount;

  const firstRun = firstCount * treadDepth;
  const secondRun = secondCount * treadDepth;
  const run = Math.max(firstRun, secondRun);

  const leftX = origin.x - flightWidth / 2;
  const rightX = origin.x + flightWidth / 2;

  const landingStartZ = origin.z + run;
  const landingEndZ = landingStartZ + landingDepth;

  const middleElevation = firstCount * riserHeight;

  // Flight one: ground floor toward the intermediate landing.
  for (let i = 0; i < firstCount; i++) {
    const top = (i + 1) * riserHeight;

    steps.push({
      index: i,
      flight: 0,
      center: {
        x: leftX,
        y: top - riserHeight / 2,
        z: landingStartZ - (firstCount - i - 0.5) * treadDepth
      },
      width: flightWidth,
      depth: treadDepth,
      topElevation: top,
      bottomElevation: top - riserHeight
    });
  }

  // Landing joins the two flights at the same elevation.
  landings.push({
    center: {
      x: origin.x,
      y: middleElevation,
      z: landingStartZ + landingDepth / 2
    },
    width: flightWidth * 2,
    depth: landingDepth,
    elevation: middleElevation
  });

  // Flight two: return toward the upper floor.
  for (let i = 0; i < secondCount; i++) {
    const top = (firstCount + i + 1) * riserHeight;

    steps.push({
      index: firstCount + i,
      flight: 1,
      center: {
        x: rightX,
        y: top - riserHeight / 2,
        z: landingStartZ - (i + 0.5) * treadDepth
      },
      width: flightWidth,
      depth: treadDepth,
      topElevation: top,
      bottomElevation: top - riserHeight
    });
  }

  return {
    specificationId: spec.id,
    riserCount,
    riserHeight,
    treadDepth,
    totalHeight: height,
    steps,
    landings,
    footprint: {
      minX: origin.x - flightWidth,
      maxX: origin.x + flightWidth,
      minZ: landingStartZ - run,
      maxZ: landingEndZ
    },
    entry: {
      x: leftX,
      y: 0,
      z: landingStartZ - firstRun
    },
    exit: {
      x: rightX,
      y: height,
      z: landingStartZ - secondRun
    }
  };
}
