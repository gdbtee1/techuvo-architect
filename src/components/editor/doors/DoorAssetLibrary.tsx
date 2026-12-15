import { useMemo, useState } from "react";
import {
  DOOR_CATALOG,
  type DoorAsset,
  type DoorCategory,
} from "../../../data/doors/doorCatalog";

type CategoryFilter = DoorCategory | "all";

const categories: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "All doors" },
  { id: "interior", label: "Interior" },
  { id: "entry", label: "Entry" },
  { id: "glass", label: "Glass" },
  { id: "sliding", label: "Sliding" },
  { id: "commercial", label: "Commercial" },
  { id: "specialty", label: "Specialty" },
];

const formatSize = (value: number) =>
  `${Math.round(value * 1000).toLocaleString()} mm`;

export default function DoorAssetLibrary({
  onSelect,
  onClose,
}: {
  onSelect: (door: DoorAsset) => void;
  onClose?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const results = useMemo(() => {
    const search = query.trim().toLowerCase();

    return DOOR_CATALOG.filter((door) => {
      if (category !== "all" && door.category !== category) {
        return false;
      }

      if (!search) return true;

      return [
        door.name,
        door.category,
        door.mechanism,
        door.material,
        ...door.tags,
      ].some((value) => value.toLowerCase().includes(search));
    });
  }, [query, category]);

  const selected = DOOR_CATALOG.find(
    (door) => door.id === selectedId
  );

  return (
    <section
      className="flex h-full min-h-0 flex-col bg-[#fafafa] text-[#171717]"
      aria-label="Architectural door library"
    >
      <header className="border-b border-neutral-200 px-5 py-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
              Techuvo Architect / Components
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Door Library
            </h2>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="border border-neutral-300 px-3 py-2 text-xs hover:bg-neutral-100"
            >
              Close
            </button>
          )}
        </div>

        <p className="mt-2 text-xs text-neutral-500">
          {DOOR_CATALOG.length} architectural door specifications
        </p>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search doors, materials, mechanisms..."
          aria-label="Search door catalog"
          className="mt-5 w-full border border-neutral-300 bg-white px-3 py-3 text-sm outline-none focus:border-neutral-900"
        />

        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCategory(item.id)}
              className={[
                "shrink-0 border px-3 py-2 text-xs transition-colors",
                category === item.id
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-200 bg-white hover:border-neutral-500",
              ].join(" ")}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="border-b border-neutral-200 px-5 py-3 text-xs text-neutral-500">
          {results.length} matching components
        </div>

        {results.length === 0 ? (
          <div className="px-5 py-10 text-sm text-neutral-500">
            No doors match your search.
          </div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {results.map((door) => (
              <button
                key={door.id}
                type="button"
                onClick={() => setSelectedId(door.id)}
                className={[
                  "flex w-full items-center gap-4 px-5 py-4 text-left transition-colors",
                  selectedId === door.id
                    ? "bg-neutral-200"
                    : "hover:bg-neutral-100",
                ].join(" ")}
              >
                <div className="flex h-20 w-20 shrink-0 items-center justify-center border border-neutral-200 bg-white">
                  {door.thumbnailUrl ? (
                    <img
                      src={door.thumbnailUrl}
                      alt={door.name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="relative h-12 w-8 border-2 border-neutral-500 bg-neutral-100">
                      <div className="absolute bottom-2 right-1 h-1 w-1 rounded-full bg-neutral-700" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{door.name}</p>
                  <p className="mt-1 text-xs capitalize text-neutral-500">
                    {door.material.replaceAll("-", " ")} ·{" "}
                    {door.mechanism.replaceAll("-", " ")}
                  </p>
                  <p className="mt-2 text-xs text-neutral-600">
                    {formatSize(door.width)} × {formatSize(door.height)}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-amber-700">
                    {door.available ? "3D asset available" : "3D model pending"}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <footer className="border-t border-neutral-300 bg-white px-5 py-5">
          <p className="text-[10px] uppercase tracking-widest text-neutral-500">
            Selected component
          </p>
          <h3 className="mt-2 text-lg font-semibold">{selected.name}</h3>

          <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-neutral-500">Width</span>
              <p className="mt-1 font-medium">{formatSize(selected.width)}</p>
            </div>
            <div>
              <span className="text-neutral-500">Height</span>
              <p className="mt-1 font-medium">{formatSize(selected.height)}</p>
            </div>
            <div>
              <span className="text-neutral-500">Mechanism</span>
              <p className="mt-1 font-medium capitalize">
                {selected.mechanism.replaceAll("-", " ")}
              </p>
            </div>
            <div>
              <span className="text-neutral-500">Material</span>
              <p className="mt-1 font-medium capitalize">
                {selected.material.replaceAll("-", " ")}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!selected.available || !selected.modelUrl}
            onClick={() => onSelect(selected)}
            className="mt-5 w-full bg-neutral-900 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600"
          >
            {selected.available && selected.modelUrl
              ? "Select 3D Door"
              : "3D Model Not Installed"}
          </button>
        </footer>
      )}
    </section>
  );
}
