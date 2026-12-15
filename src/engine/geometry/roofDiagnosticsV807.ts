/** TECHUVO V80.7 — read-only comparison of currently shipped roof generators.
 * No roof values are committed; candidates and probe geometries are disposed.
 * This diagnostic is NOT a building envelope acceptance or engineering approval.
 */
import type { FloorPlan } from '../../types/architecture';
import { prepareRoofInputV64B } from './roofLevelCoverageV64B';
import { roofV19Status, buildRoofEnvelopeV19, auditRoofMeshV19 } from './roofOrthogonalV19';
import { buildRoofWallClosureV20 } from './roofWallClosureV20';
import { buildEnvelopeV41 } from './roofEnvelopeV41';
import { compileBuildingTopologyV30A } from './buildingTopologyV30A';
import { assessRoofAssemblyV8010, type RoofAcceptanceV8010 } from './roofAssemblyContractV8010';

export type RoofComparisonV807 = {
  diagnosticVersion: '80.7';
  project: { id: string; name: string; updatedAt: string; activeLevelId?: string };
  roofSettings: { style: string; pitchDegrees: number | null; overhangMeters: number | null };
  runtimeSelection: { requestedPreview: string | null; ordinaryRoute: string;
    estimatedActiveRoute: string; note: string };
  inputV64B: { levels: { levelId: string; reason: string; rooms: number }[];
    wallDerivedLevels: number; inputPathsDiffer: true };
  legacy: {
    selectedGenerator: 'V19' | 'V31 polygon (guarded)' | 'V18 fallback' | 'No roof / template fallback';
    roofStatus: { supported: boolean; reason: string | null; roofCells: number;
      levels: number; facadeEdges: number; polygonGeneratorV8015?:string; polygonRejectionV8015?:string };
    mesh: { triangles: number; openEdges: number; nonManifoldEdges: number;
      windingErrors: number; degenerateTriangles: number; valid: boolean } | null;
    closureV20: { facadeSegments: number; closurePanels: number; missingRoofSamples: number;
      roofBelowWallSamples: number; suppressedUpperStorySamples: number;
      unsupportedGeometry: boolean; notes: string[];
      sampledUnresolvedSpanCount:number;unresolvedSpanLengthMeters:number;
      sampledUnresolvedSpans:import('./roofClosureGapsV809').ClosureGapV809[];
      unresolvedSpanReportTruncated:boolean } | null;
  };
  universalContractV8010: RoofAcceptanceV8010;
  advancedV41: {
    selectedGenerator: 'V41 constructed' | 'V40 fallback' | 'Unable to evaluate';
    accepted: boolean; productionApproved: false; hasRoofMesh: boolean;
    requestedWings: number; adjustedWings: number;
    issueCodes: string[]; issues: { code: string; severity: string; message: string; levelId?: string }[];
    unclassifiedTopSeams: number; uncoveredSamples: number;
    unsupportedSupportSegments: number; unresolvedUpperWallSegments: number;
    unresolvedJunctions: { kind: string; levelId: string; x: number; z: number; reason: string }[];
    fittedPitchesRequireApproval: boolean;
    fallbackReasons: string[]; durationMs: number;
  };
  findings: { code: string; severity: 'warning' | 'error' | 'info'; explanation: string }[];
  conclusion: 'review-required';
  limitations: string[];
};

const elapsed = (start: number) => Math.round((performance.now() - start) * 10) / 10;
/** Pure, predictable triage rules. Does not infer that a render is physically sealed. */
export function triageRoofComparisonV807(input: {
  hasRoof: boolean; legacyFallback: boolean; legacyOpenEdges: number; legacyNonManifold: number;
  missingSamples: number; belowWallSamples: number; closureUnsupported: boolean;
  advancedAccepted: boolean; advancedFallback: boolean; unresolved: number; requiresApproval: boolean;
}): RoofComparisonV807['findings'] {
  const findings: RoofComparisonV807['findings'] = [];
  const add = (code: string, severity: 'warning'|'error'|'info', explanation: string) => findings.push({code,severity,explanation});
  if (!input.hasRoof) add('NO_LEGACY_ROOF','error','Ordinary V19/V18 generated no roof mesh. A separate template fallback may be displayed.');
  if (input.legacyFallback) add('V18_COMPATIBILITY_FALLBACK','warning','V19 rejected the plan and used V18; this is not whole-envelope validation.');
  if (input.legacyOpenEdges || input.legacyNonManifold)
    add('LEGACY_ROOF_MESH_EDGES','warning',`Legacy roof mesh has ${input.legacyOpenEdges} open and ${input.legacyNonManifold} non-manifold edges. These are mesh-only checks.`);
  if (input.missingSamples) add('V20_UNSAMPLED_CLOSURE','error',`${input.missingSamples} facade sample(s) have no roof underside; a gap may remain.`);
  if (input.belowWallSamples) add('V20_ROOF_BELOW_WALL','error',`${input.belowWallSamples} facade sample(s) place roof underside below the wall top.`);
  if (input.closureUnsupported) add('V20_CLOSURE_UNSUPPORTED','error','Closure sampling could not evaluate the required roof geometry.');
  if (!input.advancedAccepted) add('V41_CANDIDATE_REJECTED','warning','V41 comparison is not accepted by its existing envelope geometry gate.');
  if (input.advancedFallback) add('V41_USING_V40','warning','The V41 candidate fell back to V40; do not present this result as V41 construction success.');
  if (input.unresolved) add('V41_UNRESOLVED_JUNCTIONS','error',`${input.unresolved} advanced roof junction(s) remain unresolved.`);
  if (input.requiresApproval) add('V41_FITTED_PITCHES','warning','Advanced candidate adjusts requested slopes; do not apply changes without explicit approval.');
  add('GEOMETRY_REVIEW_REQUIRED','info','Neither a mesh audit nor V41 report proves the entire building envelope is enclosed or code compliant.');
  return findings;
}

export function compareRoofSystemsV807(plan: FloorPlan, requestedPreview: string | null = null): RoofComparisonV807 {
  const input = prepareRoofInputV64B(plan);
  const status = roofV19Status(input.plan);
  // This uses the same V19 -> V18 fallback route as the ordinary viewport.
  const roof = buildRoofEnvelopeV19(input.plan);
  let mesh: RoofComparisonV807['legacy']['mesh'] = null;
  let closure: RoofComparisonV807['legacy']['closureV20'] = null;
  try {
    if (roof) {
      mesh = auditRoofMeshV19(roof);
      const infill = buildRoofWallClosureV20(input.plan,roof);
      try { closure = { ...infill.report, notes: [...infill.report.notes],
        sampledUnresolvedSpans:infill.report.sampledUnresolvedSpans.map(g=>({...g,a:{...g.a},b:{...g.b}})) }; }
      finally { infill.geometry.dispose(); }
    }
  } finally { roof?.dispose(); }
  const selectedGenerator:RoofComparisonV807['legacy']['selectedGenerator'] = !roof ? 'No roof / template fallback' : !status.supported ? 'V18 fallback' : status.polygonGeneratorV8015 ? 'V31 polygon (guarded)' : 'V19';
  const started = performance.now();
  // This compares the ACTUAL V41 preview input (the saved plan) to the ACTUAL
  // V19 input (the V64B-adapted plan). A mismatch is explicitly disclosed.
  const advanced = buildEnvelopeV41(plan);
  let advancedRecord: RoofComparisonV807['advancedV41'];
  let universalContractV8010: RoofAcceptanceV8010 | undefined;
  try {
    const report = advanced.report;
    universalContractV8010 = assessRoofAssemblyV8010(compileBuildingTopologyV30A(plan), advanced);
    advancedRecord = {
      selectedGenerator: advanced.wingV41.status==='constructed' ? 'V41 constructed' : 'V40 fallback',
      accepted: report.accepted,
      productionApproved: false,
      hasRoofMesh: !!advanced.roof,
      requestedWings: advanced.wingV41.requestedWings,
      adjustedWings: advanced.wingV41.adjustedWings,
      issueCodes: [...report.rejectedReasonCodes],
      issues: report.issues.map(x=>({...x})),
      unclassifiedTopSeams: report.unclassifiedTopSeams,
      uncoveredSamples: report.uncoveredSamples,
      unsupportedSupportSegments: report.unsupportedSupportSegments,
      unresolvedUpperWallSegments: report.unresolvedUpperWallSegments,
      unresolvedJunctions: report.unresolvedJunctions.map(x=>({...x})),
      fittedPitchesRequireApproval: advanced.resolution.requiresApproval,
      fallbackReasons: [...advanced.wingV41.reasonCodes],
      durationMs: elapsed(started),
    };
  } finally {
    advanced.roof?.dispose();
    advanced.wallInfill?.dispose();
    advanced.upperFlashing?.dispose();
    advanced.junctionMetal?.dispose();
    for (const item of advanced.materialWallInfill) item.geometry.dispose();
  }
  const route = requestedPreview==='v41' ? advancedRecord.selectedGenerator + ' (preview)' :
    requestedPreview ? `Other opt-in preview (${requestedPreview}); not verified by V80.7` : selectedGenerator;
  const findings = triageRoofComparisonV807({
    hasRoof: !!roof,
    legacyFallback: selectedGenerator==='V18 fallback',
    legacyOpenEdges: mesh?.openEdges ?? 0,
    legacyNonManifold: mesh?.nonManifoldEdges ?? 0,
    missingSamples: closure?.missingRoofSamples ?? 0,
    belowWallSamples: closure?.roofBelowWallSamples ?? 0,
    closureUnsupported: closure?.unsupportedGeometry ?? true,
    advancedAccepted: advancedRecord.accepted,
    advancedFallback: advancedRecord.selectedGenerator==='V40 fallback',
    unresolved: advancedRecord.unresolvedJunctions.length,
    requiresApproval: advancedRecord.fittedPitchesRequireApproval,
  });
  return {
    diagnosticVersion:'80.7',
    project: {id:plan.id,name:plan.name,updatedAt:plan.updatedAt,activeLevelId:plan.activeLevelId},
    roofSettings: {style:plan.roof?.style??'gable',pitchDegrees:plan.roof?.pitch??null,overhangMeters:plan.roof?.overhang??null},
    runtimeSelection: {requestedPreview,ordinaryRoute:'V19 -> guarded single-story V31 wall-polygon path -> V18 fallback -> template/architectural fallback',
      estimatedActiveRoute:route,
      note:'Route derived from current source. An R3F visibility or render-state check is still needed to prove what is visible in a particular screenshot.'},
    inputV64B: {levels:input.report.levels.map(x=>({...x})),wallDerivedLevels:input.report.generated.length,inputPathsDiffer:true},
    legacy: {selectedGenerator,roofStatus: {
      supported:status.supported,reason:status.reason??null,roofCells:status.roofCells,
      levels:status.levels,facadeEdges:status.facadeEdges,
      polygonGeneratorV8015:status.polygonGeneratorV8015,polygonRejectionV8015:status.polygonRejectionV8015,
    },mesh,closureV20:closure},
    advancedV41:advancedRecord,universalContractV8010,findings,conclusion:'review-required',
    limitations:[
      'Read-only comparison: no roof is selected, edited, saved or promoted by this report.',
      'Legacy uses V64B saved-space/wall-derived input; V41 uses the raw saved plan, matching their current runtime behavior.',
      'V19/V31 mesh connectivity is different from roof-to-wall or whole-building enclosure.',
      'V80.15 guarded wall-polygon promotion is single-story only, requires uniform wall height and V20 sampled facade closure; this is concept geometry, not permit-ready construction.',
      'V41 may automatically fall back to V40; accepted geometry does not establish construction readiness.',
      'No structural load, local code, air/water-tightness or continuous indoor viewpoint proof is performed.',
      'The candidate compilers were run on demand, not as an automatic production roof replacement.',
      'V80.10 support-span parity checks do not independently establish roof-wall closure or construction safety.',
    ],
  };
}
