import { planCompactSuiteWing } from "./compactSuiteWingPlanner";
import type { SuiteWingPlan, SuiteWingRoom } from "./compactSuiteWingPlanner";
import { validateSuiteGeometry } from "./roomConnectivityValidator";

export function planPairedBathroomWing(
  secondaryBedrooms: number,
  secondaryBathrooms: number,
  deluxe: boolean
): SuiteWingPlan {
  const original = planCompactSuiteWing(
    secondaryBedrooms,
    secondaryBathrooms,
    deluxe
  );

  if (!deluxe || secondaryBathrooms < 2) {
    return original;
  }

  const rightX = original.corridor.x + original.corridor.w;
  const primaryDepth =
    original.primary.bedroom.h + original.primary.ensuite.h;

  const bedrooms = original.rooms.filter(r =>
    r.name.startsWith("Bedroom")
  );

  const bathrooms = original.rooms.filter(r =>
    r.name.startsWith("Bathroom")
  );

  const rooms: SuiteWingRoom[] = [];
  let leftY = primaryDepth;
  let rightY = 0;

  for (const bedroom of bedrooms) {
    if (rightY <= leftY - 4.6) {
      rooms.push({ ...bedroom, x: rightX, y: rightY });
      rightY += bedroom.h;
    } else {
      rooms.push({ ...bedroom, x: 0, y: leftY });
      leftY += bedroom.h;
    }
  }

  for (let i = 0; i < bathrooms.length; i += 2) {
    const first = bathrooms[i];
    const second = bathrooms[i + 1];
    const useRight = rightY <= leftY;
    const x = useRight ? rightX : 0;
    const y = useRight ? rightY : leftY;
    const firstHeight = second ? 2.3 : 3.2;

    rooms.push({
      ...first, x, y, w: 5, h: firstHeight
    });

    if (second) {
      rooms.push({
        ...second, x, y: y + 2.3, w: 5, h: 2.3
      });
    }

    if (useRight) rightY += second ? 4.6 : 3.2;
    else leftY += second ? 4.6 : 3.2;
  }

  const depth = Math.max(primaryDepth, leftY, rightY);

  const candidate: SuiteWingPlan = {
    ...original,
    rooms,
    depth,
    corridor: { ...original.corridor, h: depth }
  };

  const failures = validateSuiteGeometry(candidate)
    .filter(check => check.status === "fail");

  if (failures.length) {
    throw new Error(
      "Paired wing geometry invalid: " +
      failures.flatMap(check => check.violations).join("; ")
    );
  }

  return candidate;
}
