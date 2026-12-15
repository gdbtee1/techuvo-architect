import {
  PrecisionCurveEvaluator,
  ProductionArcLengthSampler,
  type CurvePrimitive,
  type Vector2D,
} from "./precisionGeometry";

export interface StairPathSpecification {
  curve: CurvePrimitive;
  treadDepth: number;
  totalRise: number;
  targetRiserHeight: number;
}

export interface StairPathStep {
  index: number;
  distance: number;
  position: Vector2D;
  elevation: number;
  tangent: Vector2D;
}

export interface StairPathResult {
  length: number;
  riserCount: number;
  riserHeight: number;
  steps: StairPathStep[];
}

export function generateStairPath(
  spec: StairPathSpecification
): StairPathResult {
  const { treadDepth, totalRise, targetRiserHeight } = spec;

  if (
    ![treadDepth, totalRise, targetRiserHeight].every(Number.isFinite) ||
    treadDepth <= 0 ||
    totalRise <= 0 ||
    targetRiserHeight <= 0
  ) {
    throw new Error("INVALID_STAIR_PATH_DIMENSIONS");
  }

  const sampler = new ProductionArcLengthSampler(spec.curve, {
    chordalTolerance: 0.001,
    arcLengthTolerance: 0.001,
    maxDepth: 24,
  });

  const riserCount = Math.max(
    2,
    Math.ceil(totalRise / targetRiserHeight)
  );

  const riserHeight = totalRise / riserCount;
  const requiredRun = riserCount * treadDepth;

  if (sampler.totalLength + 0.000001 < requiredRun) {
    throw new Error("STAIR_PATH_TOO_SHORT");
  }

  const steps: StairPathStep[] = [];

  for (let i = 0; i < riserCount; i++) {
    const distance = (i + 0.5) * treadDepth;
    const parameter = sampler.getParamAtLength(distance);

    const position = PrecisionCurveEvaluator.evaluate(
      spec.curve,
      parameter
    );

    const delta = 0.0001;
    const before = PrecisionCurveEvaluator.evaluate(
      spec.curve,
      Math.max(0, parameter - delta)
    );
    const after = PrecisionCurveEvaluator.evaluate(
      spec.curve,
      Math.min(1, parameter + delta)
    );

    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const magnitude = Math.hypot(dx, dy);

    if (magnitude < 1e-10) {
      throw new Error("DEGENERATE_STAIR_TANGENT");
    }

    steps.push({
      index: i,
      distance,
      position,
      elevation: (i + 1) * riserHeight,
      tangent: {
        x: dx / magnitude,
        y: dy / magnitude,
      },
    });
  }

  return {
    length: sampler.totalLength,
    riserCount,
    riserHeight,
    steps,
  };
}
