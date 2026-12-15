import type { SuiteWingPlan, SuiteWingRoom } from "./optimizedSuiteWingPlanner";
import type { FeasibilityCheck } from "./architecturalFeasibility";

const EPS = 0.001;
const MIN_WINDOW_WALL = 1.6;

export interface ExteriorExposure {
  room: string;
  exteriorWallLength: number;
  eligibleWalls: number;
  potentialWindow: boolean;
}

export function measureExteriorExposure(
  plan: SuiteWingPlan
): ExteriorExposure[] {
  const rooms = [
    ...plan.rooms,
    plan.primary.bedroom,
    plan.primary.ensuite,
    plan.primary.closet,
  ];

  return rooms.map((room: SuiteWingRoom) => {
    const lengths = [
      Math.abs(room.x) < EPS ? room.h : 0,
      Math.abs(room.x + room.w - plan.width) < EPS ? room.h : 0,
      Math.abs(room.y) < EPS ? room.w : 0,
      Math.abs(room.y + room.h - plan.depth) < EPS ? room.w : 0,
    ];

    return {
      room: room.name,
      exteriorWallLength: lengths.reduce((a, b) => a + b, 0),
      eligibleWalls: lengths.filter(n => n >= MIN_WINDOW_WALL).length,
      potentialWindow: lengths.some(n => n >= MIN_WINDOW_WALL),
    };
  });
}

export function validateDaylightPotential(
  plan: SuiteWingPlan
): FeasibilityCheck {
  const exposures = measureExteriorExposure(plan);
  const bedrooms = exposures.filter(e =>
    /bedroom/i.test(e.room)
  );

  const violations = bedrooms
    .filter(e => !e.potentialWindow)
    .map(e => e.room + ": insufficient exterior wall for a window");

  return {
    category: "daylight",
    status: violations.length ? "fail" : "unverified",
    violations: violations.length
      ? violations
      : ["Exterior exposure passes; actual windows and daylight remain unverified"],
  };
}
