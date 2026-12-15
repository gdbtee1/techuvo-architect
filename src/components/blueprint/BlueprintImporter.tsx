import { useEffect, useRef, useState } from "react";
import { FileImage, UploadCloud } from "lucide-react";
import "./../../styles/blueprint-importer.css";

import { BLUEPRINT_STORAGE_KEY } from "../../utils/blueprintStorage";
const STORAGE_KEY = BLUEPRINT_STORAGE_KEY;

type BlueprintData = {
  image: string;
  filename: string;
  opacity: number;
  knownLength: number;
  pixelsPerMeter: number | null;
};

export default function BlueprintImporter() {
  const [blueprint, setBlueprint] = useState<BlueprintData | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) as BlueprintData : null;
    } catch {
      return null;
    }
  });

  const imageRef = useRef<HTMLImageElement>(null);
  const [imageSize, setImageSize] = useState({
    width: 1000,
    height: 1000,
  });

  const [measurementPoints, setMeasurementPoints] = useState<
    { x: number; y: number }[]
  >([]);

  const [pixelLength, setPixelLength] = useState("");

  function selectMeasurementPoint(
    event: React.MouseEvent<HTMLImageElement>,
  ) {
    const image = imageRef.current;
    if (!image) return;

    const rect = image.getBoundingClientRect();

    if (rect.width <= 0 || rect.height <= 0) return;

    const x =
      ((event.clientX - rect.left) / rect.width) *
      image.naturalWidth;

    const y =
      ((event.clientY - rect.top) / rect.height) *
      image.naturalHeight;

    const point = { x, y };

    setMeasurementPoints((previous) => {
      const next =
        previous.length >= 2
          ? [point]
          : [...previous, point];

      if (next.length === 2) {
        const distance = Math.hypot(
          next[1].x - next[0].x,
          next[1].y - next[0].y,
        );

        setPixelLength(distance.toFixed(2));
      } else {
        setPixelLength("");
      }

      return next;
    });

    setBlueprint((previous) =>
      previous
        ? { ...previous, pixelsPerMeter: null }
        : previous
    );
  }

  useEffect(() => {
    try {
      if (blueprint) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(blueprint));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      console.warn("Blueprint could not be saved locally.");
    }
  }, [blueprint]);

  function upload(file: File | undefined) {
    if (!file || !file.type.startsWith("image/")) return;

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== "string") return;

      setBlueprint({
        image: reader.result,
        filename: file.name,
        opacity: 0.65,
        knownLength: 3,
        pixelsPerMeter: null,
      });
    };

    reader.readAsDataURL(file);
  }

  return (
    <section className="ta-blueprint-importer">
      <div className="ta-blueprint-heading">
        <FileImage size={20} />
        <div>
          <strong>Import a Floor Plan</strong>
          <p>Use a blueprint as the foundation of your design.</p>
        </div>
      </div>

      {!blueprint ? (
        <label className="ta-blueprint-upload">
          <UploadCloud size={24} />
          <strong>Upload blueprint</strong>
          <span>PNG, JPEG or WebP</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => upload(event.target.files?.[0])}
          />
        </label>
      ) : (
        <>
          <div className="ta-blueprint-preview">
            <div className="ta-blueprint-measure-stage">
              <img
                ref={imageRef}
                src={blueprint.image}
                onLoad={(event) => {
                  const image = event.currentTarget;
                  setImageSize({
                    width: image.naturalWidth,
                    height: image.naturalHeight,
                  });
                }}
                alt="Uploaded architectural floor plan. Click two points to measure."
                style={{ opacity: blueprint.opacity }}
                onClick={selectMeasurementPoint}
                className="ta-blueprint-measure-image"
              />

              <svg
                className="ta-blueprint-measure-overlay"
                viewBox={`0 0 ${imageSize.width} ${imageSize.height}`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {measurementPoints.length === 2 && (
                  <line
                    x1={measurementPoints[0].x}
                    y1={measurementPoints[0].y}
                    x2={measurementPoints[1].x}
                    y2={measurementPoints[1].y}
                    stroke="#2563eb"
                    strokeWidth="4"
                    vectorEffect="non-scaling-stroke"
                  />
                )}

                {measurementPoints.map((point, index) => (
                  <circle
                    key={index}
                    cx={point.x}
                    cy={point.y}
                    r="6"
                    fill="#2563eb"
                    stroke="white"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
            </div>
          </div>

          <div className="ta-blueprint-filename">
            {blueprint.filename}
          </div>

          <label className="ta-blueprint-field">
            Overlay transparency
            <input
              type="range"
              min="0.15"
              max="1"
              step="0.05"
              value={blueprint.opacity}
              onChange={(event) =>
                setBlueprint({
                  ...blueprint,
                  opacity: Number(event.target.value),
                })
              }
            />
          </label>

          <div className="ta-blueprint-calibration">
            <strong>Scale calibration</strong>
            <p>
              Click two points on a wall with a known length,
              then enter its real-world measurement in meters.
            </p>

            <div className="ta-blueprint-measure-status">
              {measurementPoints.length === 0
                ? "Select the first point on the blueprint."
                : measurementPoints.length === 1
                  ? "Now select the second point."
                  : `Measured ${pixelLength} pixels.`}
            </div>

            <button
              type="button"
              className="ta-blueprint-reset-measure"
              onClick={() => {
                setMeasurementPoints([]);
                setPixelLength("");
                setBlueprint({
                  ...blueprint,
                  pixelsPerMeter: null,
                });
              }}
            >
              Reset measurement
            </button>

            <label className="ta-blueprint-field">
              Real length (meters)
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={blueprint.knownLength}
                onChange={(event) =>
                  setBlueprint({
                    ...blueprint,
                    knownLength: Number(event.target.value),
                  })
                }
              />
            </label>

            <button
              type="button"
              className="ta-blueprint-calibrate"
              onClick={() => {
                const pixels = Number(pixelLength);
                if (
                  !Number.isFinite(pixels) ||
                  pixels <= 0 ||
                  !Number.isFinite(blueprint.knownLength) ||
                  blueprint.knownLength <= 0
                ) return;

                setBlueprint({
                  ...blueprint,
                  pixelsPerMeter: pixels / blueprint.knownLength,
                });
              }}
            >
              Calibrate blueprint
            </button>

            {blueprint.pixelsPerMeter !== null && (
              <p className="ta-blueprint-success">
                Scale set: {blueprint.pixelsPerMeter.toFixed(2)} px/m
              </p>
            )}
          </div>

          <button
            type="button"
            className="ta-blueprint-remove"
            onClick={() => setBlueprint(null)}
          >
            Remove blueprint
          </button>
        </>
      )}
    </section>
  );
}
