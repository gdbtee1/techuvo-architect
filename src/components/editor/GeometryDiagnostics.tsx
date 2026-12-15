import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { validateWalls } from "../../engine/geometry/validateWalls";
import { useArchitectStore } from "../../store/useArchitectStore";

const issueLabels: Record<string, string> = {
  "invalid-coordinate": "Invalid coordinates",
  "zero-length": "Wall too short",
  "invalid-dimensions": "Invalid wall dimensions",
  "duplicate-wall": "Duplicate walls",
  "collinear-overlap": "Overlapping wall segments",
};

export default function GeometryDiagnostics() {
  const walls = useArchitectStore((state) => state.plan.walls);
  const selectWall = useArchitectStore((state) => state.selectWall);
  const [expanded, setExpanded] = useState(false);

  const issues = useMemo(() => validateWalls(walls), [walls]);

  return (
    <section
      aria-label="Geometry diagnostics"
      style={{
        position: "relative",
        width: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        border: "1px solid #d7e0da",
        borderRadius: 10,
        background: "#ffffff",
        color: "#17251d",
        boxShadow: "0 4px 18px rgba(15, 35, 23, 0.12)",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "12px 14px",
          border: 0,
          borderBottom: expanded ? "1px solid #e5ebe7" : 0,
          background: "#ffffff",
          color: "inherit",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {issues.length > 0 ? (
            <AlertTriangle size={17} color="#b45309" />
          ) : (
            <CheckCircle2 size={17} color="#15803d" />
          )}
          <strong style={{ fontSize: 13 }}>Geometry diagnostics</strong>
          <span
            style={{
              minWidth: 20,
              padding: "2px 6px",
              borderRadius: 20,
              background: issues.length ? "#fff0d7" : "#dcfce7",
              color: issues.length ? "#92400e" : "#166534",
              fontSize: 11,
              textAlign: "center",
            }}
          >
            {issues.length}
          </span>
        </span>
        {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
      </button>

      {expanded && (
        <div style={{ overflowY: "auto", padding: 12 }}>
          {issues.length === 0 ? (
            <div
              style={{
                display: "flex",
                gap: 9,
                alignItems: "flex-start",
                padding: 4,
                color: "#166534",
              }}
            >
              <CheckCircle2 size={17} />
              <div>
                <div style={{ fontSize: 12, fontWeight: 600 }}>
                  No geometry issues detected
                </div>
                <div style={{ marginTop: 4, color: "#64746a", fontSize: 11 }}>
                  {walls.length} wall{walls.length === 1 ? "" : "s"} checked.
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {issues.map((issue, index) => (
                <div
                  key={`${issue.type}-${issue.wallIds.join("-")}-${index}`}
                  style={{
                    padding: 10,
                    border: "1px solid #f0dfc6",
                    borderRadius: 7,
                    background: "#fffbf5",
                  }}
                >
                  <div
                    style={{
                      color: "#92400e",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {issueLabels[issue.type] ?? "Geometry issue"}
                  </div>
                  <div
                    style={{
                      marginTop: 5,
                      color: "#5f5140",
                      fontSize: 11,
                      lineHeight: 1.5,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {issue.message}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                    {issue.wallIds.map((wallId) => (
                      <button
                        key={wallId}
                        type="button"
                        onClick={() => {
                          selectWall(wallId);
                          window.dispatchEvent(
                            new CustomEvent("architect:focus-wall", {
                              detail: { wallId },
                            }),
                          );
                        }}
                        style={{
                          padding: "4px 7px",
                          border: "1px solid #e6c9a7",
                          borderRadius: 5,
                          background: "#ffffff",
                          color: "#854d0e",
                          cursor: "pointer",
                          fontSize: 10,
                        }}
                      >
                        Select wall {wallId.slice(0, 8)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 10, color: "#78857c", fontSize: 10, lineHeight: 1.5 }}>
            Diagnostics flag possible geometry problems. Review wall connections before relying on a floor plan for construction.
          </div>
        </div>
      )}
    </section>
  );
}
