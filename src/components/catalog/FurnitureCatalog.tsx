import { useMemo, useState } from "react";
import { SCENE_ASSET_LIST } from "../../data/sceneAssets";
import { useArchitectStore } from "../../store/useArchitectStore";
import type { SceneObjectCategory } from "../../types/sceneObjects";

const categories: {
  id: SceneObjectCategory | "all";
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "living", label: "Living" },
  { id: "bedroom", label: "Bedroom" },
  { id: "dining", label: "Dining" },
  { id: "kitchen", label: "Kitchen" },
  { id: "bathroom", label: "Bath" },
  { id: "vehicle", label: "Vehicles" },
  { id: "landscape", label: "Outdoor" },
];

export default function FurnitureCatalog() {
  const [category, setCategory] = useState<
    SceneObjectCategory | "all"
  >("all");

  const [search, setSearch] = useState("");

  const plan = useArchitectStore((state) => state.plan);
  const addSceneObject = useArchitectStore(
    (state) => state.addSceneObject
  );
  const setEditorMode = useArchitectStore(
    (state) => state.setEditorMode
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return SCENE_ASSET_LIST.filter((asset) => {
      const categoryMatches =
        category === "all" || asset.category === category;

      const searchMatches =
        !query ||
        asset.name.toLowerCase().includes(query) ||
        asset.category.toLowerCase().includes(query);

      return categoryMatches && searchMatches;
    });
  }, [category, search]);

  function addAsset(assetId: (typeof SCENE_ASSET_LIST)[number]["id"]) {
    const points = plan.walls.flatMap((wall) => [
      wall.start,
      wall.end,
    ]);

    const center =
      points.length > 0
        ? {
            x:
              (Math.min(...points.map((p) => p.x)) +
                Math.max(...points.map((p) => p.x))) /
              2,
            y:
              (Math.min(...points.map((p) => p.y)) +
                Math.max(...points.map((p) => p.y))) /
              2,
          }
        : { x: 0, y: 0 };

    const offset = (plan.sceneObjects?.length ?? 0) * 0.35;

    addSceneObject(assetId, {
      x: center.x + offset,
      y: center.y + offset,
    });

    setEditorMode("3d");
  }

  return (
    <aside
      style={{
        width: "100%",
        minWidth: 0,
        background: "#F8F6F1",
        color: "#27302C",
        border: "1px solid #E4E0D7",
        padding: 16,
        display: "grid",
        alignContent: "start",
        gap: 14,
      }}
    >
      <header>
        <div
          style={{
            fontSize: 10,
            fontWeight: 750,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "#78867A",
          }}
        >
          Techuvo Library
        </div>

        <h2
          style={{
            fontSize: 19,
            margin: "7px 0 5px",
            letterSpacing: "-0.04em",
          }}
        >
          Furnish your space
        </h2>

        <p
          style={{
            fontSize: 12,
            lineHeight: 1.6,
            margin: 0,
            color: "#78817A",
          }}
        >
          Explore objects and personalize your design.
        </p>
      </header>

      <input
        type="search"
        placeholder="Search furniture..."
        aria-label="Search furniture"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        style={{
          width: "100%",
          padding: "11px 12px",
          background: "#FFFFFF",
          border: "1px solid #DADDD6",
          borderRadius: 6,
          color: "#27302C",
        }}
      />

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
        }}
      >
        {categories.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCategory(item.id)}
            aria-pressed={category === item.id}
            style={{
              border: "1px solid #D8DCD5",
              borderRadius: 5,
              padding: "7px 9px",
              fontSize: 11,
              cursor: "pointer",
              background:
                category === item.id ? "#314F40" : "#FFFFFF",
              color:
                category === item.id ? "#FFFFFF" : "#48564D",
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: 9,
        }}
      >
        {filtered.map((asset) => (
          <button
            key={asset.id}
            type="button"
            onClick={() => addAsset(asset.id)}
            title={`Add ${asset.name}`}
            style={{
              textAlign: "left",
              border: "1px solid #E1E1DB",
              borderRadius: 7,
              background: "#FFFFFF",
              overflow: "hidden",
              cursor: "pointer",
              padding: 0,
              color: "#27302C",
            }}
          >
            <div
              style={{
                height: 83,
                background: `linear-gradient(135deg, ${asset.previewColor}55, #F3F0E9)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {asset.thumbnailUrl ? (
                <img
                  src={asset.thumbnailUrl}
                  alt={asset.name}
                  loading="lazy"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    padding: 8,
                    boxSizing: "border-box",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "52%",
                    height: "43%",
                    background: asset.previewColor,
                    borderRadius: 4,
                    transform: "skewY(-9deg)",
                    boxShadow: "7px 9px 0 #00000016",
                  }}
                />
              )}
            </div>

            <div style={{ padding: 10 }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 5,
                }}
              >
                {asset.name}
              </div>

              <div
                style={{
                  fontSize: 10,
                  color: "#718076",
                }}
              >
                + Add to scene
              </div>
            </div>
          </button>
        ))}
      </div>

      {filtered.length === 0 && (
        <p style={{ fontSize: 12, color: "#78817A" }}>
          No objects match your search.
        </p>
      )}
    </aside>
  );
}
