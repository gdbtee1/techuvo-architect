export type BlueprintWall = {
  start: { x: number; y: number };
  end: { x: number; y: number };
  confidence?: number;
};

export type ScaleEstimate = {
  pixelsPerMeter: number;
  estimatedWidthMeters: number;
  confidence: "low" | "medium";
  method: string;
  approximate: true;
};

export type BlueprintScaleInput = {
  imageWidth: number;
  imageHeight: number;
  walls?: BlueprintWall[];
  footprintWidthPixels?: number;
  footprintHeightPixels?: number;
  doorwayWidthsPixels?: number[];
};

export function estimateBlueprintScale(
  input: BlueprintScaleInput
): ScaleEstimate {
  const walls = (input.walls ?? []).filter(wall =>
    Number.isFinite(wall.start.x) &&
    Number.isFinite(wall.start.y) &&
    Number.isFinite(wall.end.x) &&
    Number.isFinite(wall.end.y) &&
    (wall.confidence ?? 1) >= 0.5
  );

  let width = input.footprintWidthPixels;
  let height = input.footprintHeightPixels;

  if (walls.length >= 4) {
    const points = walls.flatMap(wall => [
      wall.start,
      wall.end,
    ]);

    const xs = points.map(point => point.x);
    const ys = points.map(point => point.y);

    const detectedWidth = Math.max(...xs) - Math.min(...xs);
    const detectedHeight = Math.max(...ys) - Math.min(...ys);

    if (detectedWidth > 0 && detectedHeight > 0) {
      width ??= detectedWidth;
      height ??= detectedHeight;
    }
  }

  width ??= input.imageWidth * 0.8;
  height ??= input.imageHeight * 0.8;

  const doorways = (input.doorwayWidthsPixels ?? [])
    .filter(value => Number.isFinite(value) && value > 4)
    .sort((a, b) => a - b);

  if (doorways.length >= 2) {
    const middle = Math.floor(doorways.length / 2);

    const median = doorways.length % 2
      ? doorways[middle]
      : (doorways[middle - 1] + doorways[middle]) / 2;

    const pixelsPerMeter = median / 0.9;

    return {
      pixelsPerMeter,
      estimatedWidthMeters: width / pixelsPerMeter,
      confidence: "medium",
      method: "Estimated from doorway geometry",
      approximate: true,
    };
  }

  const shorterSide = Math.min(width, height);

  // Fallback assumption, not a measured building dimension.
  const assumedShorterSideMeters = 12;
  const pixelsPerMeter = shorterSide / assumedShorterSideMeters;

  return {
    pixelsPerMeter,
    estimatedWidthMeters: width / pixelsPerMeter,
    confidence: "low",
    method: walls.length >= 4
      ? "Estimated from detected wall footprint"
      : "Estimated from image proportions",
    approximate: true,
  };
}
