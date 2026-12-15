"""Image evidence for proposed missing blueprint walls.

Coordinates are in original image pixels. This module does not
modify geometry or make external API requests.
"""

from dataclasses import dataclass, asdict
import base64
import cv2
import numpy as np


@dataclass
class WallEvidence:
    start: list[float]
    end: list[float]
    length_px: float
    edge_coverage: float
    longest_edge_run: float
    dark_coverage: float
    confidence: float
    classification: str

    def to_dict(self):
        return asdict(self)


def decode_blueprint_image(image_base64: str) -> np.ndarray:
    """Decode a base64 image or data URL into BGR pixels."""
    if "," in image_base64 and image_base64.startswith("data:"):
        image_base64 = image_base64.split(",", 1)[1]

    raw = base64.b64decode(image_base64)
    array = np.frombuffer(raw, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)

    if image is None:
        raise ValueError("Unable to decode blueprint image")

    return image


def longest_true_run(values: np.ndarray) -> float:
    if len(values) == 0:
        return 0.0

    longest = 0
    current = 0

    for value in values:
        if value:
            current += 1
            longest = max(longest, current)
        else:
            current = 0

    return longest / len(values)


def analyze_wall_evidence(
    image: np.ndarray,
    start: tuple[float, float],
    end: tuple[float, float],
    corridor_px: int = 4,
) -> WallEvidence:
    """Measure visible edge continuity along a candidate segment.

    Confidence is a visual-support heuristic, not a probability
    that the candidate represents a structural wall.
    """
    height, width = image.shape[:2]

    x1, y1 = start
    x2, y2 = end

    length = float(np.hypot(x2 - x1, y2 - y1))

    if length < 2:
        return WallEvidence(
            list(start), list(end), length,
            0, 0, 0, 0, "insufficient_length"
        )

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 60, 160)

    samples = max(3, int(np.ceil(length)) + 1)

    xs = np.linspace(x1, x2, samples)
    ys = np.linspace(y1, y2, samples)

    # Measure across the candidate's perpendicular direction.
    nx = -(y2 - y1) / length
    ny = (x2 - x1) / length

    edge_hits = []
    dark_hits = []

    for x, y in zip(xs, ys):
        local_edges = []
        local_dark = []

        for offset in range(-corridor_px, corridor_px + 1):
            px = int(round(x + nx * offset))
            py = int(round(y + ny * offset))

            if not (0 <= px < width and 0 <= py < height):
                continue

            local_edges.append(edges[py, px] > 0)
            local_dark.append(gray[py, px] < 105)

        edge_hits.append(any(local_edges))
        dark_hits.append(any(local_dark))

    edge_hits = np.asarray(edge_hits, dtype=bool)
    dark_hits = np.asarray(dark_hits, dtype=bool)

    edge_coverage = float(np.mean(edge_hits))
    dark_coverage = float(np.mean(dark_hits))
    longest_run = longest_true_run(edge_hits)

    confidence = float(
        0.40 * edge_coverage
        + 0.45 * longest_run
        + 0.15 * dark_coverage
    )

    if edge_coverage >= 0.75 and longest_run >= 0.55:
        classification = "visible_linear_evidence"
    elif edge_coverage <= 0.25 and longest_run <= 0.15:
        classification = "little_linear_evidence"
    else:
        classification = "ambiguous"

    return WallEvidence(
        start=[float(x1), float(y1)],
        end=[float(x2), float(y2)],
        length_px=round(length, 2),
        edge_coverage=round(edge_coverage, 3),
        longest_edge_run=round(longest_run, 3),
        dark_coverage=round(dark_coverage, 3),
        confidence=round(confidence, 3),
        classification=classification,
    )


def analyze_wall_candidates(
    image: np.ndarray,
    candidates: list[dict],
) -> list[dict]:
    results = []

    for candidate in candidates:
        start = candidate["start"]
        end = candidate["end"]

        evidence = analyze_wall_evidence(
            image,
            (float(start["x"]), float(start["y"])),
            (float(end["x"]), float(end["y"])),
        )

        results.append({
            **candidate,
            "image_evidence": evidence.to_dict(),
        })

    return results
