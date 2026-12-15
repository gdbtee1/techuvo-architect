// TECHUVO_STAIRCASE_PANEL_V1
import { useState } from "react";
import { useArchitectStore } from "../../store/useArchitectStore";
import StairPositionControlsV23 from "./StairPositionControlsV23";
import {StaircaseControlsV47} from "./StaircaseControlsV47";
import LinkedStairInspectorV24 from "./LinkedStairInspectorV24";
import { fitStraightStaircaseToPlan, type StaircaseFitOption, type StaircaseFitReport } from "../../engine/architecture/StaircasePlanFitter";
import type {
  ArchitecturalStaircase,
  StaircaseRailingSpecification,
} from "../../types/architecture";

type Props = {
  stair: ArchitecturalStaircase;
  onClose: () => void;
  onPreview?: (option: StaircaseFitOption | null) => void;
};

const styles = [
  "none", "glass", "wrought-iron",
  "steel", "timber", "cable", "decorative",
] as const;

const field: React.CSSProperties = {
  width: "100%",
  padding: "9px",
  border: "1px solid #dce2e7",
  borderRadius: 0,
  background: "#fff",
  color: "#263238",
};

export default function StaircaseDesignPanel({ stair, onClose, onPreview }: Props) {
  // TECHUVO_FIT_TO_HOUSE_UI_V1
  const plan = useArchitectStore(s => s.plan);
  const [fitReport, setFitReport] = useState<StaircaseFitReport | null>(null);
  const [fitSelected, setFitSelected] = useState(0);
  const [fitError, setFitError] = useState<string | null>(null);
  const update = useArchitectStore(s => s.updateStaircase);
  const removeSelectedStaircase = useArchitectStore(
    s => s.deleteStaircase
  );


  const railing: StaircaseRailingSpecification = {
    style: "steel",
    height: 0.95,
    postSpacing: 0.9,
    handrailProfile: "round",
    handrailMaterial: "steel",
    infillMaterial: "steel",
    leftEnabled: stair.railingLeft,
    rightEnabled: stair.railingRight,
    landingEnabled: true,
    ...stair.design?.railing,
  };

  function changeRailing(
    changes: Partial<StaircaseRailingSpecification>
  ) {
    const next = { ...railing, ...changes };
    update(stair.id, {
      railingLeft: next.leftEnabled,
      railingRight: next.rightEnabled,
      design: {
        ...stair.design,
        railing: next,
      },
    });
  }

  return (
    <section
      style={{
        // TECHUVO_RESPONSIVE_STAIR_INSPECTOR_V1
        position: "absolute",
        top: 12,
        right: 12,
        zIndex: 35,
        width: "min(320px, calc(100% - 24px))",
        maxHeight: "calc(100% - 24px)",
        boxSizing: "border-box",
        overflowX: "hidden",
        overflowY: "auto",
        padding: 16,
        background: "#fff",
        border: "1px solid #dce2e7",
        boxShadow: "0 12px 36px #15202b18",
        color: "#263238",
        display: "grid",
        gap: 12,
        fontSize: 13,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <strong>Staircase Designer</strong>
        <button type="button" onClick={onClose}>Close</button>
      </div>

      <StaircaseControlsV47 stair={stair}/>
      {/* TECHUVO_FIT_TO_HOUSE_UI_V1: preview never changes the saved plan. */}
      <div style={{ border: "1px solid #d9e5e8", padding: 12, display: "grid", gap: 8, background: "#f7fbfc" }}>
        <strong>Fit to House</strong>
        <span style={{ color: "#5b6b75", lineHeight: 1.45 }}>
          Find preliminary placements using this building's actual floor boundaries and level heights.
        </span>
        <button
          type="button"
          disabled={stair.type !== "straight"}
          style={{ ...field, cursor: stair.type === "straight" ? "pointer" : "not-allowed", background: "#e7f9fb", fontWeight: 700 }}
          onClick={() => {
            setFitError(null);
            setFitReport(null);
            onPreview?.(null);
            try {
              const report = fitStraightStaircaseToPlan(plan, stair);
              setFitReport(report);
              setFitSelected(0);
              if (report.options[0]) onPreview?.(report.options[0]);
            } catch (error) {
              setFitError(error instanceof Error ? error.message : "Could not analyze this floor plan.");
            }
          }}
        >
          Find fitting placements
        </button>
        {stair.type !== "straight" && (
          <span style={{ color: "#7a5660" }}>
            Automated placement currently supports straight staircases only; curved, U-shaped and bifurcated paths need separate geometry validation.
          </span>
        )}
        {fitError && <span role="alert" style={{ color: "#b42318" }}>{fitError}</span>}
        {fitReport && (
          <div style={{ display: "grid", gap: 8 }}>
            <span role="status">{fitReport.message}</span>
            <span style={{ color: "#687782" }}>
              {fitReport.evaluated} trial placements checked. Search is sampled, not exhaustive.
            </span>
            {fitReport.options.length > 0 && (
              <>
                <label>
                  Preview placement
                  <select
                    style={field}
                    value={fitSelected}
                    onChange={e => {
                      const index = Number(e.target.value);
                      setFitSelected(index);
                      onPreview?.(fitReport.options[index] ?? null);
                    }}
                  >
                    {fitReport.options.map((option, index) => (
                      <option key={option.id} value={index}>
                        Option {index + 1} — {option.distanceFromCurrent.toFixed(1)} m from current
                      </option>
                    ))}
                  </select>
                </label>
                <span>
                  {fitReport.options[fitSelected]?.changes.stepCount} risers · {(
                    (fitReport.options[fitSelected]?.riserHeight ?? 0) * 100
                  ).toFixed(1)} cm rise · {(
                    (fitReport.options[fitSelected]?.treadDepth ?? 0) * 100
                  ).toFixed(0)} cm tread
                </span>
                <button
                  type="button"
                  style={{ ...field, background: "#0c7985", color: "#fff", fontWeight: 700, cursor: "pointer" }}
                  onClick={() => {
                    const choice = fitReport.options[fitSelected];
                    if (!choice) return;
                    update(stair.id, choice.changes);
                    setFitReport(null);
                    onPreview?.(null);
                  }}
                >
                  Apply this placement
                </button>
                <span style={{ color: "#7c5555" }}>
                  Preliminary only: verify upper landing support, stairwell opening, fixtures and 3D walkthrough. Not a building-code approval.
                </span>
              </>
            )}
          </div>
        )}
      </div>

      <label>
        Staircase layout
        <select
          style={field}
          value={stair.type}
          onChange={e => update(stair.id, {
            type: e.target.value as ArchitecturalStaircase["type"],
          })}
        >
          <option value="straight">Straight</option>
          <option value="u-shaped">U-shaped</option>
            <option value="curved">Curved</option>
          <option value="l-shaped">L-shaped (legacy)</option>
          <option value="spiral">Spiral (legacy)</option>
        </select>
      {/* TECHUVO_CURVED_STAIR_CONTROLS_V1 */}
      {stair.type === "curved" && (
        <>
          <label>
            Curve radius (meters)
            <input
              style={field}
              type="number"
              min={Math.max(0.5, stair.width / 2 + 0.1)}
              max="30"
              step="0.1"
              value={stair.shape?.curveRadius ?? 4}
              onChange={e => {
                const value = Number(e.target.value);
                if (
                  Number.isFinite(value) &&
                  value > stair.width / 2 &&
                  value <= 30
                ) {
                  update(stair.id, {
                    shape: {
                      ...stair.shape,
                      curveRadius: value,
                    },
                  });
                }
              }}
            />
          </label>

          <label>
            Curve sweep (degrees)
            <input
              style={field}
              type="number"
              min="15"
              max="360"
              step="5"
              value={Math.round(
                (stair.shape?.sweepAngle ?? Math.PI / 2) *
                180 / Math.PI
              )}
              onChange={e => {
                const degrees = Number(e.target.value);
                if (
                  Number.isFinite(degrees) &&
                  degrees >= 15 &&
                  degrees <= 360
                ) {
                  update(stair.id, {
                    shape: {
                      ...stair.shape,
                      sweepAngle: degrees * Math.PI / 180,
                    },
                  });
                }
              }}
            />
          </label>

          <label>
            Rotation (degrees)
            <input
              style={field}
              type="number"
              min="-360"
              max="360"
              step="5"
              value={stair.rotation}
              onChange={e => {
                const value = Number(e.target.value);
                if (
                  Number.isFinite(value) &&
                  value >= -360 &&
                  value <= 360
                ) {
                  update(stair.id, { rotation: value });
                }
              }}
            />
          </label>

          <label style={{ display: "flex", gap: 8 }}>
            <input
              type="checkbox"
              checked={stair.shape?.clockwise ?? false}
              onChange={e => update(stair.id, {
                shape: {
                  ...stair.shape,
                  clockwise: e.target.checked,
                },
              })}
            />
            Clockwise staircase
          </label>
        </>
      )}

      </label>

      {/* TECHUVO_UNIFIED_STAIR_CORE_V11: editable stairwell enclosure */}
      {stair.type === "straight" && <label>
        Stairwell enclosure
        <select style={field} value={stair.enclosure ?? "half-wall"}
          onChange={event => update(stair.id, {
            enclosure: event.target.value as "open" | "half-wall",
          })}>
          <option value="half-wall">Plaster half-walls (enclosed)</option>
          <option value="open">Open metal / glass railings</option>
        </select>
      </label>}

      <label>
        Stair width (meters)
        <input
          style={field}
          type="number"
          min="0.8"
          max="4"
          step="0.1"
          value={stair.width}
          onChange={e => {
            const value = Number(e.target.value);
            if (Number.isFinite(value) && value >= 0.8 && value <= 4)
              update(stair.id, { width: value });
          }}
        />
      </label>

      <label>
        Stair material
        <select
          style={field}
          value={stair.material}
          onChange={e => update(stair.id, {
            material: e.target.value as ArchitecturalStaircase["material"],
          })}
        >
          {["oak", "walnut", "concrete", "marble", "steel"].map(m =>
            <option key={m} value={m}>{m}</option>
          )}
        </select>
      </label>

      <label>
        Railing style
        <select
          style={field}
          value={railing.style}
          onChange={e => changeRailing({
            style: e.target.value as StaircaseRailingSpecification["style"],
          })}
        >
          {styles.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>

      <label>
        Railing height: {railing.height.toFixed(2)} m
        <input
          style={{ width: "100%" }}
          type="range"
          min="0.85"
          max="1.2"
          step="0.05"
          value={railing.height}
          onChange={e => changeRailing({
            height: Number(e.target.value),
          })}
        />
      </label>

      <label>
        Post spacing: {railing.postSpacing.toFixed(2)} m
        <input
          style={{ width: "100%" }}
          type="range"
          min="0.3"
          max="1.5"
          step="0.05"
          value={railing.postSpacing}
          onChange={e => changeRailing({
            postSpacing: Number(e.target.value),
          })}
        />
      </label>

      {(["leftEnabled", "rightEnabled", "landingEnabled"] as const).map(key =>
        <label key={key} style={{ display: "flex", gap: 8 }}>
          <input
            type="checkbox"
            checked={railing[key]}
            onChange={e => changeRailing({ [key]: e.target.checked })}
          />
          {key === "leftEnabled" ? "Left railing" :
           key === "rightEnabled" ? "Right railing" : "Landing railing"}
        </label>
      )}
    
      {/* TECHUVO_DELETE_STAIRCASE_BUTTON_V1 */}
      <button
        type="button"
        aria-label="Delete selected staircase"
        onClick={() => {
          const confirmed = window.confirm(
            `Delete "${stair.name}"? This will remove the staircase from the architectural plan.`
          );

          if (!confirmed) return;

          removeSelectedStaircase(stair.id);
          onClose();
        }}
        style={{
          width: "100%",
          marginTop: 14,
          padding: "12px 14px",
          background: "#ffffff",
          color: "#b42318",
          border: "1px solid #e5b4b4",
          borderRadius: 0,
          fontWeight: 600,
          fontSize: 13,
          cursor: "pointer",
        }}
      >
        Delete Staircase
      </button>

<StairPositionControlsV23 key={stair.id} stair={stair} />
      <LinkedStairInspectorV24 key={`v24-${stair.id}`} stair={stair} />
    </section>
  );
}
