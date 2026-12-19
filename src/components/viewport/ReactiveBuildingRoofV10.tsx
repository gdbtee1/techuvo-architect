import {Suspense} from "react";
// TECHUVO_ROOF_LOADING_ISOLATION_V46B
import RoofEnvelopePreviewV41 from './RoofEnvelopePreviewV41';
import RoofEnvelopePreviewV40 from './RoofEnvelopePreviewV40';
import RoofEnvelopePreviewV39 from './RoofEnvelopePreviewV39';
// TECHUVO_REACTIVE_BUILDING_ENVELOPE_V10
// Rebuilds the roof from *current* edited room polygons at each elevation.
// Exposed lower-level portions are clipped by every upper habitable polygon.
// Roof style/material changes are reflected immediately; never reuse stale V8 meshes.
// NOTE: conceptual continuous-height roof, not a certified hip/valley/skeleton solver.
import { useEffect, useMemo } from "react";
import { compileBuildingTopologyV30A } from "../../engine/geometry/buildingTopologyV30A";
import type { ReactNode } from "react";
import * as THREE from "three";
import { useTexture, Html } from "@react-three/drei";
import RoofEnvelopePreviewV38 from "./RoofEnvelopePreviewV38"; // TECHUVO_V38_OPT_IN
import { buildEnvelopeV37 } from "../../engine/geometry/roofEnvelopeV37"; // TECHUVO_CONNECTED_ENVELOPE_V37
import { buildEnvelopeV36 } from "../../engine/geometry/roofEnvelopeV36"; // TECHUVO_UNIVERSAL_ENVELOPE_V36
import { ROOF_PBR_FINISHES } from "../../data/roofPbrFinishes";
import type { FloorPlan } from "../../types/architecture";
import { buildRoofEnvelopeV19 } from "../../engine/geometry/roofOrthogonalV19";
import { prepareRoofInputV64B } from "../../engine/geometry/roofLevelCoverageV64B";
import RoofFallbackFinishV18 from "./roofFallbackFinishV18";
import RoofSupportPreviewV34 from "./RoofSupportPreviewV34"; // TECHUVO_CONSTRUCTION_FIRST_V34
import RoofFacadeConnectionV35 from "./RoofFacadeConnectionV35"; // TECHUVO_V35_ROOF_FACADE_CONNECTION
import {inspectRoofPreviewV32} from "../../engine/geometry/roofPreviewSafetyV32"; // TECHUVO_V33_PREVIEW_GUARD
import {buildRoofPreviewV31} from "../../engine/geometry/roofPreviewV31"; // TECHUVO_V33_PREVIEW
import { buildRoofPreviewV29 } from "../../engine/geometry/roofPreviewV29"; // TECHUVO_V29_OPT_IN_ROOF_PREVIEW
import { buildRoofWallClosureV20 } from "../../engine/geometry/roofWallClosureV20";


// TECHUVO_CLOSED_ROOF_ENVELOPE_V18
// TECHUVO_ORTHOGONAL_JOINED_ROOF_V19
// Keep the V10 public function name for existing editor and regression tests.
export function buildRoofGeometryV10(plan: FloorPlan): THREE.BufferGeometry | null {
  return buildRoofEnvelopeV19(prepareRoofInputV64B(plan).plan);
}

function ScannedRoofMaterial({ materialId }: { materialId: string }) {
  const finish = ROOF_PBR_FINISHES.find(x => x.id === materialId);
  if (!finish) return null;
  return <Suspense fallback={<meshStandardMaterial color="#70695f" roughness={0.85} metalness={0} side={THREE.DoubleSide}/>}>
<ScannedFinish assetId={finish.assetId} scale={finish.scale} tint={finish.tint} metal={!!finish.metal} />
</Suspense>;
}
function ScannedFinish({assetId, scale, tint, metal}: {assetId: string; scale: number; tint: string; metal: boolean}) {
  const base = import.meta.env.BASE_URL;
  const textures = useTexture((["color", "normal", "roughness"] as const)
    .map(k => `${base}material-library/assets/${assetId}/${k}.jpg`));
  const maps = useMemo(() => textures.map((texture, i) => {
    const copy = texture.clone();
    copy.wrapS = copy.wrapT = THREE.RepeatWrapping;
    copy.repeat.set(1 / Math.max(0.01, scale), 1 / Math.max(0.01, scale));
    if (i === 0) copy.colorSpace = THREE.SRGBColorSpace;
    copy.needsUpdate = true;
    return copy;
  }), [textures, scale]);
  useEffect(() => () => maps.forEach(m => m.dispose()), [maps]);
  return <meshStandardMaterial map={maps[0]} normalMap={maps[1]} roughnessMap={maps[2]}
    color={tint} metalness={metal ? 0.55 : 0} roughness={metal ? 0.55 : 0.9} side={THREE.DoubleSide} />;
}

export default function ReactiveBuildingRoofV10({plan, visible = true, fallback}: {
  plan: FloorPlan; visible?: boolean; fallback?: ReactNode;
}) {
  // TECHUVO_ROOF_WALL_CLOSURE_V20
  // TECHUVO_V29_OPT_IN_ROOF_PREVIEW
  // Production default remains V19/V18; this is a comparison-only candidate.
  // TECHUVO_UNIVERSAL_ENVELOPE_V36: opt-in; no silent fallback to old roofs.
  // TECHUVO_CONNECTED_ENVELOPE_V37: opt-in, assembled geometry, strict rejection.
  // V64B is a read-only roof input adapter; the editing/saved plan is never mutated.
  const roofInputV64B = useMemo(() => prepareRoofInputV64B(plan), [plan]);
  const previewV41 = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("roofPreview") === "v41";
  const previewV40 = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("roofPreview") === "v40";
  const previewV39 = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("roofPreview") === "v39";
  const previewV38 = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("roofPreview") === "v38";
  const previewV37 = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("roofPreview") === "v37";
  const envelopeV37 = useMemo(() => previewV37 ? buildEnvelopeV37(plan) : null, [plan,previewV37]);
  useEffect(() => () => {
    envelopeV37?.roof?.dispose();
    envelopeV37?.wallInfill?.dispose();
    envelopeV37?.upperFlashing?.dispose();
  }, [envelopeV37]);
  useEffect(() => {
    if (previewV37 && envelopeV37 && import.meta.env.DEV)
      console.info('Techuvo V37 junction and facade report', envelopeV37.report,
        envelopeV37.junctions.filter(j=>j.kind==='ridge'||j.kind==='valley'));
  }, [previewV37,envelopeV37]);
  const previewV36 = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("roofPreview") === "v36";
  const envelopeV36 = useMemo(() => previewV36 ? buildEnvelopeV36(plan) : null, [plan, previewV36]);
  useEffect(() => () => { envelopeV36?.roof?.dispose(); envelopeV36?.wallInfill?.dispose(); }, [envelopeV36]);
  useEffect(() => {
    if (previewV36 && envelopeV36 && import.meta.env.DEV)
      console.info('Techuvo V36 full-envelope acceptance', envelopeV36.report);
  }, [previewV36,envelopeV36]);
  const previewV29 = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("roofPreview") === "v29";
  const roof = useMemo(() => {
    // V36 owns its assembled roof, facade and failure UX. Don't construct V19/V18.
    if (previewV36 || previewV37 || previewV38 || previewV39 || previewV40 || previewV41) return null;
    // TECHUVO_V33_PREVIEW: explicit opt-in, production legacy roof unchanged.
    if(typeof window!=="undefined" && new URLSearchParams(window.location.search).get("roofPreview")==="v31"){
      try{
        const candidate=buildRoofPreviewV31(plan);
        if(candidate.geometry){
          const safety=inspectRoofPreviewV32(plan,candidate.geometry);
          if(safety.ok)return candidate.geometry;
          if(import.meta.env.DEV)console.error('Techuvo V33 rejected unsupported roof preview',safety);
          candidate.geometry.dispose();
        }
        if(import.meta.env.DEV)console.warn('Techuvo V33 roof candidate rejected',candidate.report);
      }catch(error){if(import.meta.env.DEV)console.error('Techuvo V33 roof preview failed',error);}
    }

    if (!previewV29) return buildRoofGeometryV10(plan);
    try {
      return buildRoofPreviewV29(plan) ?? buildRoofGeometryV10(plan);
    } catch (error) {
      if (import.meta.env.DEV) console.warn("Techuvo V29 preview rejected; original roof remains", error);
      return buildRoofGeometryV10(plan);
    }
  }, [plan, previewV29, previewV36, previewV37, previewV38, previewV39, previewV40, previewV41]);
  // TECHUVO_LIVE_TOPOLOGY_DIAGNOSTIC_V30A
  // Only inspects the current plan when explicitly requested. No render mutation.
  const topologyAuditV30A = useMemo(() =>
    import.meta.env.DEV && typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("topologyAudit") === "v30a"
      ? compileBuildingTopologyV30A(plan) : null,
    [plan]
  );
  useEffect(() => {
    if (topologyAuditV30A) console.info("Techuvo V30A live building topology", topologyAuditV30A);
  }, [topologyAuditV30A]);
  const closure = useMemo(() => roof &&
    !(roof.userData?.techuvoRoofPreviewV31 && (plan.roof?.style === "gable" || plan.roof?.style === "shed"))
    ? buildRoofWallClosureV20(roofInputV64B.plan, roof) : null, [roofInputV64B, plan, roof]);
  useEffect(() => () => roof?.dispose(), [roof]);
  useEffect(() => () => closure?.geometry.dispose(), [closure]);
  useEffect(() => {
    if (import.meta.env.DEV && roofInputV64B.report.generated.length)
      console.info("Techuvo V64B live roof coverage from enclosed wall faces", roofInputV64B.report);
  }, [roofInputV64B]);
  useEffect(() => {
    if (import.meta.env.DEV && closure &&
        (closure.report.missingRoofSamples || closure.report.unsupportedGeometry))
      console.warn("Techuvo V20: unresolved roof-wall junctions", closure.report);
  }, [closure]);
  if (!visible) return null;
  if (previewV41) return <RoofEnvelopePreviewV41 plan={plan}/>;
  if (previewV40) return <RoofEnvelopePreviewV40 plan={plan}/>;
  if (previewV39) return <RoofEnvelopePreviewV39 plan={plan}/>;
  if (previewV38) return <RoofEnvelopePreviewV38 plan={plan}/>;
  if (previewV37) return <group name="techuvo-v37-connected-roof-and-supports">
    {envelopeV37?.roof && <mesh name="techuvo-v37-joined-roof-planes" geometry={envelopeV37.roof} castShadow receiveShadow>
      {plan.roof?.pbrMaterialId && ROOF_PBR_FINISHES.some(p => p.id === plan.roof?.pbrMaterialId)
        ? <ScannedRoofMaterial materialId={plan.roof.pbrMaterialId}/>
        : <Suspense fallback={<meshStandardMaterial color="#70695f" roughness={0.85} metalness={0} side={THREE.DoubleSide}/>}>
<RoofFallbackFinishV18 finish={plan.roof?.finish ?? "shingle-charcoal"}/>
</Suspense>}
    </mesh>}
    {envelopeV37?.wallInfill && <mesh name="techuvo-v37-exact-roof-supported-walls" geometry={envelopeV37.wallInfill} castShadow receiveShadow>
      <meshStandardMaterial color="#d0cfc9" roughness={0.92} metalness={0} side={THREE.DoubleSide}/>
    </mesh>}
    {envelopeV37?.upperFlashing && <mesh name="techuvo-v37-upper-story-connected-flashing" geometry={envelopeV37.upperFlashing} castShadow receiveShadow>
      <meshStandardMaterial color="#afb4b9" roughness={0.66} metalness={0.24} side={THREE.DoubleSide}/>
    </mesh>}
    {!envelopeV37?.report.accepted && <Html fullscreen style={{pointerEvents:'none'}}>
      <div style={{position:'absolute',top:16,left:16,maxWidth:500,padding:'12px 14px',
        color:'#fff',background:'rgba(40,24,20,.93)',border:'1px solid #fb923c',
        fontFamily:'system-ui',fontSize:12,lineHeight:1.45,boxShadow:'0 4px 18px rgba(0,0,0,.25)'}}>
        <strong>V37 — Roof / building junction not accepted</strong>
        <div style={{marginTop:6}}>No invalid replacement or older roof is being shown as a success.</div>
        {(envelopeV37?.report.issues.filter(i=>i.severity==='error').slice(0,3)??[]).map((issue,i)=><div key={i} style={{marginTop:6}}>
          <strong>{issue.code}:</strong> {issue.message}
        </div>)}
        {(envelopeV37?.report.unresolvedJunctions.slice(0,2)??[]).map((j,i)=><div key={'point-'+i} style={{marginTop:4}}>
          {j.kind} near ({j.x}m, {j.z}m): {j.reason}
        </div>)}
      </div>
    </Html>}
  </group>;
  if (previewV36) return <group name="techuvo-v36-envelope-transaction">
    {envelopeV36?.roof && <mesh name="techuvo-v36-validated-roof" geometry={envelopeV36.roof} castShadow receiveShadow>
      {plan.roof?.pbrMaterialId && ROOF_PBR_FINISHES.some(p => p.id === plan.roof?.pbrMaterialId)
        ? <ScannedRoofMaterial materialId={plan.roof.pbrMaterialId}/>
        : <Suspense fallback={<meshStandardMaterial color="#70695f" roughness={0.85} metalness={0} side={THREE.DoubleSide}/>}>
<RoofFallbackFinishV18 finish={plan.roof?.finish ?? "shingle-charcoal"}/>
</Suspense>}
    </mesh>}
    {envelopeV36?.wallInfill && <mesh name="techuvo-v36-same-assembly-fitted-walls" geometry={envelopeV36.wallInfill} castShadow receiveShadow>
      <meshStandardMaterial color="#d0cfc9" roughness={0.92} metalness={0} side={THREE.DoubleSide}/>
    </mesh>}
    {!envelopeV36?.report.accepted && <Html fullscreen style={{pointerEvents:'none'}}>
      <div style={{position:'absolute',top:16,left:16,maxWidth:490,padding:'12px 14px',
        color:'#fff',background:'rgba(40,24,20,.93)',border:'1px solid #fb923c',fontFamily:'system-ui',
        fontSize:12,lineHeight:1.45,boxShadow:'0 4px 18px rgba(0,0,0,.25)'}}>
        <strong>V36 — Roof not accepted</strong>
        <div style={{marginTop:5}}>The current configuration cannot be represented as a complete building envelope. No legacy roof has been substituted.</div>
        {(envelopeV36?.report.issues.filter(i=>i.severity==='error').slice(0,3)??[]).map((item,i)=><div key={i} style={{marginTop:6}}>
          <strong>{item.code}:</strong> {item.message}
        </div>)}
      </div>
    </Html>}
  </group>;
  if (!roof) return <>{fallback ?? null}</>;
  return <group name="techuvo-v20-building-envelope">
    <RoofSupportPreviewV34 plan={plan} enabled={false} />
    {roof.userData?.techuvoRoofPreviewV31 && (plan.roof?.style === "gable" || plan.roof?.style === "shed") &&
      <RoofFacadeConnectionV35 plan={plan} roof={roof} />}

    <mesh name="techuvo-v10-live-footprint-roof" geometry={roof} castShadow receiveShadow>
    {plan.roof?.pbrMaterialId && ROOF_PBR_FINISHES.some(p => p.id === plan.roof?.pbrMaterialId)
      ? <ScannedRoofMaterial materialId={plan.roof.pbrMaterialId}/>
      : <Suspense fallback={<meshStandardMaterial color="#70695f" roughness={0.85} metalness={0} side={THREE.DoubleSide}/>}>
<RoofFallbackFinishV18 finish={plan.roof?.finish ?? "shingle-charcoal"}/>
</Suspense>}
    </mesh>
    {closure && (closure.geometry.getAttribute("position")?.count ?? 0) > 0 && (
      <mesh name="techuvo-v20-wall-roof-infill" geometry={closure.geometry} castShadow receiveShadow>
        <meshStandardMaterial color="#d0cfc9" roughness={0.92} metalness={0}
          side={THREE.DoubleSide} />
      </mesh>
    )}
    {closure && (closure.report.unsupportedGeometry || closure.report.missingRoofSamples > 0 ||
      closure.report.roofBelowWallSamples > 0) && <Html fullscreen style={{pointerEvents:'none'}}>
      <div role="status" style={{position:'absolute',bottom:112,left:16,maxWidth:360,
        background:'rgba(30,27,25,.94)',border:'1px solid #e9a56a',padding:'9px 12px',
        color:'#fff7ed',fontFamily:'system-ui',fontSize:12,lineHeight:1.5}}>
        <strong>Roof envelope incomplete — preliminary concept</strong>
        <div>{closure.report.missingRoofSamples} missing roof underside samples; {closure.report.roofBelowWallSamples} below-wall samples.</div>
        {closure.report.unsupportedGeometry && <div>Geometry exceeded the supported closure limits.</div>}
        <div>Open Roof Designer → Run roof engine comparison for the full report.</div>
      </div>
    </Html>}
  </group>;
}
