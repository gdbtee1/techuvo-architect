import {
  planCompactSuiteWing,
  type SuiteWingPlan,
  type SuiteWingRoom,
} from "./compactSuiteWingPlanner";

export interface SuiteSearchResult {
  baseline: SuiteWingPlan;
  best: SuiteWingPlan;
  baselineCorridorArea: number;
  bestCorridorArea: number;
  improvementPercent: number;
  candidatesEvaluated: number;
}

export function searchSuiteLayouts(
  secondaryBedrooms: number,
  secondaryBathrooms: number,
  deluxe: boolean
): SuiteSearchResult {
  const baseline = planCompactSuiteWing(
    secondaryBedrooms,
    secondaryBathrooms,
    deluxe
  );

  const sideWidth = deluxe ? 5.0 : 5.2;
  const corridorWidth = deluxe ? 1.8 : 1.5;
  const bedroomDepth = deluxe ? 4.6 : 4.2;
  const bathroomDepth = deluxe ? 3.2 : 2.8;

  const assignments = [
    ...Array.from({ length: secondaryBedrooms }, (_, i) => ({
      name: `Bedroom ${i + 2}`,
      zone: "private" as const,
      depth: bedroomDepth,
    })),
    ...Array.from({ length: secondaryBathrooms }, (_, i) => ({
      name: `Bathroom ${i + 2}`,
      zone: "service" as const,
      depth: bathroomDepth,
    })),
  ];

  let best = baseline;
  let candidatesEvaluated = 0;

  function evaluate(order: typeof assignments) {
    candidatesEvaluated++;

    const rooms: SuiteWingRoom[] = [];
    const rightX = sideWidth + corridorWidth;
    const primaryDepth =
      baseline.primary.bedroom.h + baseline.primary.ensuite.h;

    let rightY = 0;
    let index = 0;

    while (
      index < order.length &&
      rightY + order[index].depth <= primaryDepth + 0.00001
    ) {
      const room = order[index++];
      rooms.push({
        name: room.name,
        zone: room.zone,
        x: rightX,
        y: rightY,
        w: sideWidth,
        h: room.depth,
      });
      rightY += room.depth;
    }

    let lowerY = Math.max(primaryDepth, rightY);

    while (index < order.length) {
      const left = order[index++];
      const right = order[index];
      if (right) index++;

      const depth = Math.max(
        left.depth,
        right?.depth ?? left.depth
      );

      rooms.push({
        name: left.name,
        zone: left.zone,
        x: 0,
        y: lowerY,
        w: sideWidth,
        h: depth,
      });

      if (right) {
        rooms.push({
          name: right.name,
          zone: right.zone,
          x: rightX,
          y: lowerY,
          w: sideWidth,
          h: depth,
        });
      }

      lowerY += depth;
    }

    const depth = Math.max(
      primaryDepth,
      rightY,
      lowerY
    );

    const candidate: SuiteWingPlan = {
      rooms,
      corridor: {
        x: sideWidth,
        y: 0,
        w: corridorWidth,
        h: depth,
      },
      width: sideWidth * 2 + corridorWidth,
      depth,
      primary: baseline.primary,
    };

    if (candidate.corridor.h < best.corridor.h) {
      best = candidate;
    }
  }

  function permute(
    remaining: typeof assignments,
    current: typeof assignments
  ) {
    if (remaining.length === 0) {
      evaluate(current);
      return;
    }

    const seen = new Set<string>();

    for (let i = 0; i < remaining.length; i++) {
      const item = remaining[i];
      const key = `${item.zone}:${item.depth}`;

      if (seen.has(key)) continue;
      seen.add(key);

      permute(
        remaining.filter((_, j) => j !== i),
        [...current, item]
      );
    }
  }

  permute(assignments, []);

  const baselineCorridorArea =
    baseline.corridor.w * baseline.corridor.h;

  const bestCorridorArea =
    best.corridor.w * best.corridor.h;

  return {
    baseline,
    best,
    baselineCorridorArea,
    bestCorridorArea,
    improvementPercent:
      baselineCorridorArea > 0
        ? (baselineCorridorArea - bestCorridorArea) /
          baselineCorridorArea * 100
        : 0,
    candidatesEvaluated,
  };
}
