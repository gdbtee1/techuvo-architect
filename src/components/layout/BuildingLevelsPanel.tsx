import { useState } from "react";
import { Check, Layers3, Pencil, Plus } from "lucide-react";
import { useArchitectStore } from "../../store/useArchitectStore";

export default function BuildingLevelsPanel() {
  const plan = useArchitectStore((state) => state.plan);
  const switchLevel = useArchitectStore((state) => state.switchLevel);
  const renameLevel = useArchitectStore((state) => state.renameLevel);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  const levels = plan.levels?.length
    ? [...plan.levels].sort((a, b) => b.index - a.index)
    : [{
        id: "legacy-ground",
        name: "Ground Floor",
        index: 0,
        elevation: 0,
        height: 2.8,
        walls: plan.walls,
        openings: plan.openings,
        sceneObjects: plan.sceneObjects,
      }];

  const activeId = plan.activeLevelId ?? levels[0].id;

  return (
    <section className="ta-level-panel" aria-label="Building levels">
      <div className="ta-level-heading">
        <div>
          <span className="ta-level-eyebrow">BUILDING STRUCTURE</span>
          <h3>Building Levels</h3>
        </div>
        <Layers3 size={19} />
      </div>

      <div className="ta-level-list">
        {levels.map((level) => {
          const active = level.id === activeId;

          return (
            <div
              key={level.id}
              className={"ta-level-row" + (active ? " is-active" : "")}
            >
              <button
                type="button"
                className="ta-level-select"
                onClick={() => switchLevel(level.id)}
                aria-pressed={active}
              >
                <span className="ta-level-indicator">
                  {active ? <Check size={13} /> : <Layers3 size={13} />}
                </span>
                <span className="ta-level-label">
                  <strong>{level.name}</strong>
                  <small>{level.elevation.toFixed(1)} m elevation</small>
                </span>
              </button>

              <button
                type="button"
                className="ta-level-rename"
                aria-label={"Rename " + level.name}
                title="Rename floor"
                onClick={() => {
                  setEditingId(level.id);
                  setDraftName(level.name);
                }}
              >
                <Pencil size={14} />
              </button>

              {editingId === level.id && (
                <form
                  className="ta-level-rename-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    renameLevel(level.id, draftName);
                    setEditingId(null);
                  }}
                >
                  <input
                    autoFocus
                    aria-label="Floor name"
                    value={draftName}
                    onChange={(event) => setDraftName(event.target.value)}
                    maxLength={48}
                  />
                  <button type="submit">Save</button>
                  <button type="button" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </form>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="ta-level-add"
        onClick={() => window.dispatchEvent(new Event("techuvo:v63:request-add-level"))}
      >
        <Plus size={16} />
        Add another floor
      </button>
    </section>
  );
}
