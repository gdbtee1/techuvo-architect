// TECHUVO UNIVERSAL STAIRCASE EVALUATOR V1
// Combines horizontal footprint screening with floor connections.
// Preliminary geometry screening, not code certification.

import {
  generateStaircaseCandidates,
  type StaircaseCandidate,
  type StaircaseConstraints,
} from "./StaircaseFitEngine";

import {
  validateStaircaseConnection,
  type StaircaseConnectionContext,
  type StaircaseConnectionResult,
} from "./StaircaseConnectionValidator";

export interface EvaluatedStaircase {
  candidate: StaircaseCandidate;
  connection: StaircaseConnectionResult;
}

export interface StaircaseEvaluationReport {
  accepted: EvaluatedStaircase[];
  rejected: EvaluatedStaircase[];
  evaluatedCount: number;
  sampleMayBeIncomplete: boolean;
  rejectionCounts: Record<string, number>;
}

export function evaluateStaircaseCandidates(
  footprintConstraints: StaircaseConstraints,
  connectionContext: StaircaseConnectionContext
): StaircaseEvaluationReport {
  const generated = generateStaircaseCandidates(
    footprintConstraints
  );

  const accepted: EvaluatedStaircase[] = [];
  const rejected: EvaluatedStaircase[] = [];
  const rejectionCounts: Record<string, number> = {};

  for (const original of generated) {
    const connection = validateStaircaseConnection(
      original,
      connectionContext
    );

    // Replace footprint-only feasibility with the
    // combined preliminary connection result.
    const candidate: StaircaseCandidate = {
      ...original,
      feasible: connection.valid,
      reasons: [...connection.issues],
    };

    const evaluated = { candidate, connection };

    if (connection.valid) {
      accepted.push(evaluated);
    } else {
      rejected.push(evaluated);

      for (const issue of connection.issues) {
        rejectionCounts[issue] =
          (rejectionCounts[issue] ?? 0) + 1;
      }
    }
  }

  return {
    accepted,
    rejected,
    evaluatedCount: generated.length,

    // The footprint generator currently returns at
    // most 100 candidates. An empty accepted list
    // does NOT prove no valid design exists.
    sampleMayBeIncomplete: generated.length >= 100,

    rejectionCounts,
  };
}


// TECHUVO_CONNECTION_AWARE_SEARCH_V1
// Screens floor connections during candidate discovery.
// The search remains sampled, not mathematically exhaustive.

export interface ConnectionAwareSearchReport {
  accepted: EvaluatedStaircase[];
  evaluatedCount: number;
  rejectedCount: number;
  rejectionCounts: Record<string, number>;
  searchMayBeIncomplete: true;
}

export function evaluateConnectionAwareStaircases(
  footprintConstraints: StaircaseConstraints,
  connectionContext: StaircaseConnectionContext
): ConnectionAwareSearchReport {
  const rejectionCounts: Record<string, number> = {};
  let evaluatedCount = 0;
  let rejectedCount = 0;

  // Limit expensive connection tests so very large
  // customer plans do not trigger unbounded work.
  const MAX_CONNECTION_CHECKS = 3000;

  const candidates = generateStaircaseCandidates(
    footprintConstraints,
    candidate => {
      if (evaluatedCount >= MAX_CONNECTION_CHECKS) {
        return false;
      }

      evaluatedCount++;

      const connection = validateStaircaseConnection(
        candidate,
        connectionContext
      );

      if (connection.valid) {
        return true;
      }

      rejectedCount++;

      for (const issue of connection.issues) {
        rejectionCounts[issue] =
          (rejectionCounts[issue] ?? 0) + 1;
      }

      return false;
    }
  );

  const accepted: EvaluatedStaircase[] =
    candidates.map(candidate => {
      const connection = validateStaircaseConnection(
        candidate,
        connectionContext
      );

      return {
        candidate: {
          ...candidate,
          feasible: connection.valid,
          reasons: [...connection.issues],
        },
        connection,
      };
    });

  return {
    accepted,
    evaluatedCount,
    rejectedCount,
    rejectionCounts,
    // Sampling and work limits prevent proving
    // that an entire building has no valid solution.
    searchMayBeIncomplete: true,
  };
}
