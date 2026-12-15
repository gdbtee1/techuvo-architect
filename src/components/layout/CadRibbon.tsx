import { useState } from "react";
import BuildingLevelsPanel from "./BuildingLevelsPanel";
import "../../styles/building-levels.css";
import {
  MousePointer2,
  PencilRuler,
  Footprints,
  DoorOpen,
  PanelsTopLeft,
  Hand,
  Ruler,
  Sofa,
  Palette,
  Trees,
  ChevronDown,
  Layers3,
  type LucideIcon,
} from "lucide-react";

import { useArchitectStore } from "../../store/useArchitectStore";
import type { EditorTool } from "../../types/architecture";

type Category = "build" | "interior" | "materials" | "site";

type ToolItem = {
  label: string;
  icon: LucideIcon;
  tool?: EditorTool;
};

const categories: {
  id: Category;
  label: string;
  icon: LucideIcon;
  description: string;
  items: ToolItem[];
}[] = [
  {
    id: "build",
    label: "Build",
    icon: PencilRuler,
    description: "Shape your space",
    items: [
      { label: "Select", icon: MousePointer2, tool: "select" },
      { label: "Walls", icon: PencilRuler, tool: "wall" },
      // TECHUVO_STAIRCASE_TOOLBAR_V1
      { label: "Staircase", icon: Footprints, tool: "staircase" },
      { label: "Doors", icon: DoorOpen, tool: "door" },
      { label: "Windows", icon: PanelsTopLeft, tool: "window" },
      { label: "Pan", icon: Hand, tool: "pan" },
      { label: "Measure", icon: Ruler, tool: "measure" },
    ],
  },
  {
    id: "interior",
    label: "Interior",
    icon: Sofa,
    description: "Furnish and personalize",
    items: [
      { label: "Furniture", icon: Sofa },
      { label: "Room styling", icon: Layers3 },
    ],
  },
  {
    id: "materials",
    label: "Materials",
    icon: Palette,
    description: "Colors and finishes",
    items: [
      { label: "Wall finishes", icon: Palette },
      { label: "Flooring", icon: Layers3 },
    ],
  },
  {
    id: "site",
    label: "Site",
    icon: Trees,
    description: "Design the surroundings",
    items: [
      { label: "Landscape", icon: Trees },
    ],
  },
];

export default function CadRibbon() {
  const [category, setCategory] = useState<Category>("build");
  const activeTool = useArchitectStore((state) => state.activeTool);
  const setTool = useArchitectStore((state) => state.setTool);

  const selected = categories.find((item) => item.id === category)!;

  return (
    <div className="creative-tool-library">\n      <BuildingLevelsPanel />
      <div className="creative-library-header">
        <div>
          <span className="creative-library-eyebrow">DESIGN STUDIO</span>
          <strong>Make something yours.</strong>
        </div>
        <span className="creative-library-caption">
          Tools & elements
        </span>
      </div>

      <div className="creative-category-row">
        {categories.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={
              "creative-category " +
              (category === id ? "is-selected" : "")
            }
            aria-pressed={category === id}
            onClick={() => setCategory(id)}
          >
            <span className={"creative-category-icon creative-" + id}>
              <Icon size={19} strokeWidth={1.8} />
            </span>
            <span>{label}</span>
            <ChevronDown
              size={13}
              className={category === id ? "creative-chevron-active" : ""}
            />
          </button>
        ))}
      </div>

      <div className="creative-tool-panel">
        <div className="creative-panel-heading">
          <strong>{selected.label}</strong>
          <span>{selected.description}</span>
        </div>

        <div className="creative-tool-grid">
          {selected.items.map(({ label, icon: Icon, tool }) => (
            <button
              key={label}
              type="button"
              disabled={!tool}
              title={tool ? label : label + " — Coming soon"}
              aria-pressed={tool ? activeTool === tool : undefined}
              className={
                "creative-tool-item " +
                (tool && activeTool === tool ? "is-active" : "")
              }
              onClick={() => {
                if (tool) setTool(tool);
              }}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
              {!tool && <small>Soon</small>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
