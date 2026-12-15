import type { SuiteWingPlan, SuiteWingRoom } from "./optimizedSuiteWingPlanner";

export interface LayoutScore {
  valid: boolean;
  total: number;
  corridorArea: number;
  corridorLength: number;
  boundingArea: number;
  unusedArea: number;
  reasons: string[];
}

const overlaps = (a: SuiteWingRoom, b: SuiteWingRoom): boolean =>
  Math.min(a.x + a.w, b.x + b.w) -
    Math.max(a.x, b.x) > 0.0001 &&
  Math.min(a.y + a.h, b.y + b.h) -
    Math.max(a.y, b.y) > 0.0001;

export function scoreSuiteLayout(plan: SuiteWingPlan): LayoutScore {
  const reasons: string[] = [];
  const rooms = [
    ...plan.rooms,
    plan.primary.bedroom,
    plan.primary.ensuite,
    plan.primary.closet,
  ];

  const corridor = plan.corridor;
  const corridorRoom: SuiteWingRoom = {
    name: "Corridor",
    zone: "service",
    ...corridor,
  };

  const all = [...rooms, corridorRoom];

  for (const room of all) {
    if (
      !Number.isFinite(room.x) ||
      !Number.isFinite(room.y) ||
      !Number.isFinite(room.w) ||
      !Number.isFinite(room.h) ||
      room.w <= 0 ||
      room.h <= 0
    ) {
      reasons.push(`Invalid geometry: ${room.name}`);
    }
  }

  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      if (overlaps(all[i], all[j])) {
        reasons.push(`Overlap: ${all[i].name} / ${all[j].name}`);
      }
    }
  }

  const corridorArea = corridor.w * corridor.h;
  const corridorLength = corridor.h;
  const occupiedArea = all.reduce(
    (sum, room) => sum + room.w * room.h,
    0
  );
  const boundingArea = plan.width * plan.depth;
  const unusedArea = Math.max(0, boundingArea - occupiedArea);

  if (occupiedArea > boundingArea + 0.01) {
    reasons.push("Occupied area exceeds layout boundary");
  }

  const valid = reasons.length === 0;

  const total = valid
    ? 1000 -
      corridorArea * 2 -
      corridorLength * 3 -
      unusedArea * 1.5 -
      boundingArea * 0.05
    : Number.NEGATIVE_INFINITY;

  return {
    valid,
    total,
    corridorArea,
    corridorLength,
    boundingArea,
    unusedArea,
    reasons,
  };
}
