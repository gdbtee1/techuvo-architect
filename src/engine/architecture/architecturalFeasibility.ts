export type FeasibilityCategory =
  | "dimensions"
  | "geometry"
  | "connectivity"
  | "privacy"
  | "daylight"
  | "furniture"
  | "stairs";

export type CheckStatus = "pass" | "fail" | "unverified" | "not-applicable";

export interface FeasibilityCheck {
  category: FeasibilityCategory;
  status: CheckStatus;
  violations: string[];
}

export interface ArchitecturalFeasibility {
  valid: boolean;
  checks: FeasibilityCheck[];
  violations: string[];
}

export const REQUIRED_CHECKS: readonly FeasibilityCategory[] = [
  "dimensions",
  "geometry",
  "connectivity",
  "privacy",
  "daylight",
  "furniture",
  "stairs",
];

export function evaluateFeasibility(
  checks: FeasibilityCheck[],
  stories: number
): ArchitecturalFeasibility {
  const results: FeasibilityCheck[] = REQUIRED_CHECKS.map(category => {
    const matches = checks.filter(check => check.category === category);

    if (matches.length !== 1) {
      return {
        category,
        status: "unverified",
        violations: [matches.length === 0
          ? "Required check was not performed"
          : "Duplicate check results"],
      };
    }

    const check = matches[0];

    if (check.status === "not-applicable" &&
        !(category === "stairs" && stories === 1)) {
      return {
        category,
        status: "fail",
        violations: ["Check cannot be marked not applicable"],
      };
    }

    if (check.status === "fail" && check.violations.length === 0) {
      return {
        category,
        status: "fail",
        violations: ["Failed check provided no explanation"],
      };
    }

    return check;
  });

  const violations = results.flatMap(check =>
    check.status === "pass" ||
    (check.category === "stairs" &&
     stories === 1 &&
     check.status === "not-applicable")
      ? []
      : check.violations.length
        ? check.violations.map(message => check.category + ": " + message)
        : [check.category + ": " + check.status]
  );

  if (!Number.isInteger(stories) || stories < 1) {
    violations.push("Invalid story count");
  }

  return {
    valid: violations.length === 0,
    checks: results,
    violations,
  };
}
