import {
  planCompactSuiteWing,
  type SuiteWingPlan,
} from "./compactSuiteWingPlanner";

export interface CirculationResearchResult {
  configuration: string;
  existingCorridorLength: number;
  existingCorridorArea: number;
  proposedLength: number;
  proposedArea: number;
  potentialAreaSavings: number;
  potentialSavingsPercent: number;
  feasibility: "unverified";
}

export function researchCirculation(
  secondaryBedrooms: number,
  secondaryBathrooms: number,
  deluxe: boolean,
  reductionFraction = 0.2
): CirculationResearchResult {
  if (!Number.isFinite(reductionFraction) ||
      reductionFraction < 0 ||
      reductionFraction >= 1) {
    throw new Error("Invalid corridor reduction fraction");
  }

  const plan: SuiteWingPlan = planCompactSuiteWing(
    secondaryBedrooms,
    secondaryBathrooms,
    deluxe
  );

  const existingCorridorLength = plan.corridor.h;
  const existingCorridorArea =
    plan.corridor.w * existingCorridorLength;

  const proposedLength =
    existingCorridorLength * (1 - reductionFraction);

  const proposedArea = plan.corridor.w * proposedLength;

  const potentialAreaSavings =
    existingCorridorArea - proposedArea;

  return {
    configuration:
      `${secondaryBedrooms + 1}BR/${secondaryBathrooms + 1}BA`,
    existingCorridorLength,
    existingCorridorArea,
    proposedLength,
    proposedArea,
    potentialAreaSavings,
    potentialSavingsPercent:
      existingCorridorArea > 0
        ? potentialAreaSavings / existingCorridorArea * 100
        : 0,
    feasibility: "unverified",
  };
}
