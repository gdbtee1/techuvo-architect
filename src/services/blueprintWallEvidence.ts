import type { Wall } from "../types/architecture";
import { findMissingWallCandidates } from "../engine/geometry/missingWallCandidates";

// TECHUVO_BLUEPRINT_WALL_EVIDENCE_CLIENT_V1

export type BlueprintWallEvidence = {
  edge_coverage: number;
  longest_edge_run: number;
  dark_coverage: number;
  confidence: number;
  classification:
    | "visible_linear_evidence"
    | "little_linear_evidence"
    | "ambiguous"
    | "insufficient_length";
};

export type EvaluatedWallCandidate = {
  start: { x: number; y: number };
  end: { x: number; y: number };
  firstWallId?: string;
  secondWallId?: string;
  confidence?: number;
  image_evidence: BlueprintWallEvidence;
};

export type WallEvidenceResponse = {
  image_width: number;
  image_height: number;
  total_candidates: number;
  visually_supported: number;
  candidates: EvaluatedWallCandidate[];
};

export type BlueprintEvidenceInput = {
  walls: Wall[];
  imageBase64: string;
  imageWidth: number;
  imageHeight: number;
  pixelsPerMeter: number;
  maxGapMeters?: number;
};

function metersToPixels(
  point: { x: number; y: number },
  imageWidth: number,
  imageHeight: number,
  pixelsPerMeter: number
) {
  return {
    x: point.x * pixelsPerMeter + imageWidth / 2,
    y: point.y * pixelsPerMeter + imageHeight / 2,
  };
}

export async function evaluateMissingWallsAgainstBlueprint({
  walls,
  imageBase64,
  imageWidth,
  imageHeight,
  pixelsPerMeter,
  maxGapMeters = 2.5,
}: BlueprintEvidenceInput): Promise<WallEvidenceResponse> {
  if (
    !Number.isFinite(pixelsPerMeter) ||
    pixelsPerMeter <= 0 ||
    imageWidth <= 0 ||
    imageHeight <= 0
  ) {
    throw new Error("Invalid blueprint calibration or image dimensions.");
  }

  const candidates = findMissingWallCandidates(
    walls,
    maxGapMeters
  );

  const pixelCandidates = candidates
    .map((candidate) => ({
      start: metersToPixels(
        candidate.start,
        imageWidth,
        imageHeight,
        pixelsPerMeter
      ),
      end: metersToPixels(
        candidate.end,
        imageWidth,
        imageHeight,
        pixelsPerMeter
      ),
      firstWallId: candidate.firstWallId,
      secondWallId: candidate.secondWallId,
      confidence: candidate.confidence,
    }))
    .filter((candidate) =>
      [candidate.start, candidate.end].every(
        (point) =>
          Number.isFinite(point.x) &&
          Number.isFinite(point.y) &&
          point.x >= 0 &&
          point.x < imageWidth &&
          point.y >= 0 &&
          point.y < imageHeight
      )
    );

  if (pixelCandidates.length === 0) {
    return {
      image_width: imageWidth,
      image_height: imageHeight,
      total_candidates: 0,
      visually_supported: 0,
      candidates: [],
    };
  }

  const response = await fetch(
    "/api/reconstruction/wall-evidence",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_base64: imageBase64,
        candidates: pixelCandidates,
      }),
    }
  );

  if (!response.ok) {
    const message = await response.text();
    throw new Error(
      `Blueprint wall evidence failed (${response.status}): ${message}`
    );
  }

  return (await response.json()) as WallEvidenceResponse;
}
