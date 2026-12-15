import { describe, it } from "vitest";
import { generateLuxuryResidentialHouse } from "./luxuryResidentialGenerator";
import { createBuildingFromFloorPlan } from "../core/architecturalEngine";

describe("Luxury architectural validation audit", () => {
  it("prints every actual building validation issue", () => {
    const plan = generateLuxuryResidentialHouse({
      tier: "deluxe",
      bedrooms: 4,
      bathrooms: 3,
      seed: 42,
    });

    const building = createBuildingFromFloorPlan(plan);
    const validation = building.validation;

    console.log("\n========== TECHUVO LUXURY VALIDATION ==========");
    console.log("Blueprint:", plan.name);
    console.log("Rooms:", validation.roomCount);
    console.log("Walls:", validation.wallCount);
    console.log("Total area:", validation.totalArea);
    console.log("Valid:", validation.valid);

    const errors = validation.issues.filter(
      issue => issue.severity === "error"
    );

    const warnings = validation.issues.filter(
      issue => issue.severity === "warning"
    );

    console.log("\nERRORS:", errors.length);
    console.log("WARNINGS:", warnings.length);

    for (const [index, issue] of validation.issues.entries()) {
      console.log(
        `${index + 1}. [${issue.severity.toUpperCase()}] ` +
        `${issue.code}: ${issue.message}` +
        (issue.elementId ? ` | Element: ${issue.elementId}` : "")
      );
    }

    console.log("\n===============================================");
  });
});
