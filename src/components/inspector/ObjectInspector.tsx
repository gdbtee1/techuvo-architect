import { useArchitectStore } from "../../store/useArchitectStore";
import { SCENE_ASSETS } from "../../data/sceneAssets";

type TransformField = "x" | "y" | "rotation";
type ScaleField = "x" | "y" | "z";

function NumberField({
  label,
  value,
  step = 0.1,
  onChange,
}: {
  label: string;
  value: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 5,
        fontSize: 12,
        color: "#566171",
      }}
    >
      {label}
      <input
        type="number"
        value={Number(value.toFixed(3))}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(next);
        }}
        style={{
          width: "100%",
          minWidth: 0,
          padding: "9px 10px",
          border: "1px solid #D8DEE5",
          borderRadius: 5,
          background: "#FFFFFF",
          color: "#1D2939",
          font: "inherit",
        }}
      />
    </label>
  );
}

export default function ObjectInspector() {
  const plan = useArchitectStore((state) => state.plan);
  const selectedId = useArchitectStore(
    (state) => state.selectedObjectId
  );
  const updateObject = useArchitectStore(
    (state) => state.updateSceneObject
  );
  const deleteObject = useArchitectStore(
    (state) => state.deleteSceneObject
  );
  const selectObject = useArchitectStore(
    (state) => state.selectSceneObject
  );

  const object = plan.sceneObjects?.find(
    (item) => item.id === selectedId
  );

  if (!object) return null;

  const asset = SCENE_ASSETS[object.assetId];

  function updateTransform(
    field: TransformField,
    value: number
  ) {
    if (field === "rotation") {
      updateObject(object!.id, {
        rotation: (value * Math.PI) / 180,
      });
      return;
    }

    updateObject(object!.id, {
      position: {
        ...object!.position,
        [field]: value,
      },
    });
  }

  function updateScale(field: ScaleField, value: number) {
    updateObject(object!.id, {
      scale: {
        ...object!.scale,
        [field]: Math.max(0.1, value),
      },
    });
  }

  return (
    <aside
      style={{
        width: "100%",
        background: "#F7F5F0",
        color: "#252B2A",
        border: "1px solid #DEDCD5",
        borderRadius: 6,
        padding: 18,
        display: "grid",
        gap: 18,
        fontFamily: "inherit",
      }}
    >
      <div>
        <div
          style={{
            fontSize: 10,
            letterSpacing: "0.13em",
            textTransform: "uppercase",
            color: "#647D70",
            fontWeight: 700,
          }}
        >
          Object properties
        </div>

        <h3
          style={{
            margin: "7px 0 4px",
            fontSize: 18,
            fontWeight: 650,
          }}
        >
          {asset?.name ?? "Scene Object"}
        </h3>

        <div style={{ fontSize: 12, color: "#79827D" }}>
          Transform and dimensions
        </div>
      </div>

      <section>
        <h4 style={{ margin: "0 0 10px", fontSize: 12 }}>
          Position
        </h4>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
          }}
        >
          <NumberField
            label="X (meters)"
            value={object.position.x}
            onChange={(value) => updateTransform("x", value)}
          />

          <NumberField
            label="Y (meters)"
            value={object.position.y}
            onChange={(value) => updateTransform("y", value)}
          />
        </div>
      </section>

      <section>
        <h4 style={{ margin: "0 0 10px", fontSize: 12 }}>
          Orientation
        </h4>

        <NumberField
          label="Rotation (degrees)"
          value={(object.rotation * 180) / Math.PI}
          step={15}
          onChange={(value) =>
            updateTransform("rotation", value)
          }
        />
      </section>

      <section>
        <h4 style={{ margin: "0 0 10px", fontSize: 12 }}>
          Scale
        </h4>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 8,
          }}
        >
          {(
            [
              ["x", "Width"],
              ["y", "Depth"],
              ["z", "Height"],
            ] as const
          ).map(([field, label]) => (
            <NumberField
              key={field}
              label={label}
              value={object.scale[field]}
              step={0.1}
              onChange={(value) =>
                updateScale(field, value)
              }
            />
          ))}
        </div>
      </section>

      <div
        style={{
          display: "flex",
          gap: 8,
          borderTop: "1px solid #DEDCD5",
          paddingTop: 14,
        }}
      >
        <button
          type="button"
          onClick={() => selectObject(null)}
        >
          Deselect
        </button>

        <button
          type="button"
          onClick={() => deleteObject(object.id)}
          style={{ color: "#B42318" }}
        >
          Delete object
        </button>
      </div>
    </aside>
  );
}
