import {
  ROOM_STANDARDS,
  classifyRoom,
  validateRoomDimensions,
} from "./roomDimensionStandards";

export interface ScalableRoom {
  name: string;
  w: number;
  h: number;
  zone: string;
}

export interface ScalingDecision {
  requestedScale: number;
  minimumScale: number;
  appliedScale: number;
  requestedAreaSqFt: number;
  achievableAreaSqFt: number;
  targetFeasible: boolean;
  violations: string[];
}

const SQFT_PER_SQM = 10.7639104;
const EPS = 0.000001;

export function calculateConstraintAwareScale(
  rooms: ScalableRoom[],
  requestedAreaSqFt: number
): ScalingDecision {
  if (!rooms.length || !Number.isFinite(requestedAreaSqFt) ||
      requestedAreaSqFt <= 0) {
    throw new Error("Invalid rooms or requested area");
  }

  const conditionedArea = rooms
    .filter(r => r.zone !== "garage")
    .reduce((sum, r) => sum + r.w * r.h, 0);

  if (!Number.isFinite(conditionedArea) || conditionedArea <= 0) {
    throw new Error("Invalid conditioned floor area");
  }

  const requestedScale = Math.sqrt(
    requestedAreaSqFt / SQFT_PER_SQM / conditionedArea
  );

  let minimumScale = 0;

  for (const room of rooms) {
    if (!Number.isFinite(room.w) || !Number.isFinite(room.h) ||
        room.w <= 0 || room.h <= 0) {
      throw new Error("Invalid room geometry: " + room.name);
    }

    const standard = ROOM_STANDARDS[classifyRoom(room.name)];
    const shorter = Math.min(room.w, room.h);
    const longer = Math.max(room.w, room.h);

    const requiredShort = Math.min(
      standard.minimumWidth,
      standard.minimumDepth
    );
    const requiredLong = Math.max(
      standard.minimumWidth,
      standard.minimumDepth
    );

    minimumScale = Math.max(
      minimumScale,
      requiredShort / shorter,
      requiredLong / longer,
      Math.sqrt(standard.minimumArea / (room.w * room.h))
    );

    if (longer / shorter > standard.maximumAspectRatio + EPS) {
      throw new Error(
        "Scaling cannot repair room aspect ratio: " + room.name
      );
    }
  }

  const appliedScale = Math.max(requestedScale, minimumScale);
  const violations = rooms.flatMap(room =>
    validateRoomDimensions(
      room.name,
      room.w * appliedScale,
      room.h * appliedScale
    ).violations.map(message => room.name + ": " + message)
  );

  const achievableAreaSqFt =
    conditionedArea * appliedScale * appliedScale * SQFT_PER_SQM;

  return {
    requestedScale,
    minimumScale,
    appliedScale,
    requestedAreaSqFt,
    achievableAreaSqFt,
    targetFeasible: requestedScale + EPS >= minimumScale,
    violations,
  };
}
