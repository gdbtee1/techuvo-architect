// TECHUVO_ROOF_RECOMMENDATION_V10
// Whitelisted roof/material IDs, never arbitrary generated mesh or account charges.
// Can be used for local suggestion parsing or to validate a backend LLM response.
import type { RoofConfig } from "../../types/architecture";
import { ROOF_PBR_FINISHES } from "../../data/roofPbrFinishes";
export type RoofProposalV10 = {
  summary: string;
  changes: Partial<RoofConfig>;
  warnings: string[];
};
export function validateRoofProposalV10(input: unknown): RoofProposalV10 {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("INVALID_ROOF_PROPOSAL");
  const proposal = input as Record<string, unknown>;
  const change = proposal.changes;
  if (!change || typeof change !== "object" || Array.isArray(change)) throw new Error("INVALID_ROOF_CHANGES");
  const raw = change as Record<string, unknown>;
  const allowed = new Set(["style", "pitch", "overhang", "ridgeDirection", "finish", "pbrMaterialId"]);
  for (const key of Object.keys(raw)) if (!allowed.has(key)) throw new Error("UNSUPPORTED_ROOF_EDIT:" + key);
  const result: Partial<RoofConfig> = {};
  const styles: RoofConfig["style"][] = ["gable", "hip", "shed", "flat"];
  const directions: RoofConfig["ridgeDirection"][] = ["auto", "x", "z"];
  const finishes: RoofConfig["finish"][] = ["shingle-charcoal", "shingle-weathered", "metal-black", "metal-bronze", "clay-terracotta", "slate-gray"];
  if (raw.style !== undefined) {
    if (!styles.includes(raw.style as RoofConfig["style"])) throw new Error("UNSUPPORTED_ROOF_STYLE");
    result.style = raw.style as RoofConfig["style"];
  }
  if (raw.pitch !== undefined) {
    if (typeof raw.pitch !== "number" || !Number.isFinite(raw.pitch) || raw.pitch < 2 || raw.pitch > 55) throw new Error("INVALID_ROOF_PITCH");
    result.pitch = raw.pitch;
  }
  if (raw.overhang !== undefined) {
    if (typeof raw.overhang !== "number" || !Number.isFinite(raw.overhang) || raw.overhang < 0 || raw.overhang > 1.2) throw new Error("INVALID_OVERHANG");
    result.overhang = raw.overhang;
  }
  if (raw.ridgeDirection !== undefined) {
    if (!directions.includes(raw.ridgeDirection as RoofConfig["ridgeDirection"])) throw new Error("INVALID_RIDGE_DIRECTION");
    result.ridgeDirection = raw.ridgeDirection as RoofConfig["ridgeDirection"];
  }
  if (raw.finish !== undefined) {
    if (!finishes.includes(raw.finish as RoofConfig["finish"])) throw new Error("UNKNOWN_ROOF_FINISH_ID");
    result.finish = raw.finish as RoofConfig["finish"];
  }
  if (raw.pbrMaterialId !== undefined) {
    if (typeof raw.pbrMaterialId !== "string" || !ROOF_PBR_FINISHES.some(p => p.id === raw.pbrMaterialId)) throw new Error("UNKNOWN_PBR_MATERIAL_ID");
    result.pbrMaterialId = raw.pbrMaterialId as RoofConfig["pbrMaterialId"];
  }
  if (!Object.keys(result).length) throw new Error("EMPTY_ROOF_CHANGE");
  return {
    summary: typeof proposal.summary === "string" ? proposal.summary.slice(0, 500) : "Roof change recommendation",
    changes: result,
    warnings: ["Concept visualization only: ridge/valley joins, overhangs, structure and drainage need engineering review."],
  };
}
export function suggestRoofFromTextV10(text: string): RoofProposalV10 {
  const prompt = text.toLowerCase().trim();
  if (!prompt || prompt.length > 1000) throw new Error("DESCRIBE_A_ROOF_CHANGE");
  const style: RoofConfig["style"] = /\bhip\b|hipped/.test(prompt) ? "hip" :
    /\bshed\b|lean.to/.test(prompt) ? "shed" : /\bflat\b/.test(prompt) ? "flat" : "gable";
  const finish: RoofConfig["finish"] = /terracotta|clay/.test(prompt) ? "clay-terracotta" :
    /bronze/.test(prompt) ? "metal-bronze" : /slate/.test(prompt) ? "slate-gray" :
    /metal|standing.seam/.test(prompt) ? "metal-black" : "shingle-charcoal";
  const angle = prompt.match(/(\d{1,2}(?:\.\d+)?)\s*(?:°|degrees?)/);
  const pitch = angle ? Math.min(55, Math.max(2, Number(angle[1]))) : undefined;
  return validateRoofProposalV10({
    summary: `Preview ${style} roof with ${finish.replace(/-/g, " ")}${pitch ? ` at ${pitch}°` : ""}.`,
    changes: {style, finish, ...(pitch ? {pitch} : {})},
  });
}
