"""AI-assisted blueprint analysis endpoint."""

import base64
import json
import os

import cv2
import numpy as np
from dotenv import load_dotenv
from fastapi import APIRouter, File, HTTPException, UploadFile
from openai import AsyncOpenAI
from PIL import Image
from io import BytesIO
from pydantic import BaseModel, Field, field_validator, ValidationError

load_dotenv()

router = APIRouter(prefix="/api/reconstruction", tags=["reconstruction"])

MAX_UPLOAD_BYTES = 12 * 1024 * 1024
MAX_IMAGE_PIXELS = 24_000_000
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS


class DetectedPoint(BaseModel):
    x: float
    y: float


class DetectedWall(BaseModel):
    start: DetectedPoint
    end: DetectedPoint
    kind: str = "unknown"
    thickness_px: float | None = None
    confidence: float = Field(ge=0, le=1)


class DetectedRoom(BaseModel):
    name: str
    kind: str = "other"
    boundary: list[DetectedPoint] = Field(default_factory=list)
    confidence: float = Field(ge=0, le=1)


class DetectedOpening(BaseModel):
    kind: str
    center: DetectedPoint
    width_px: float | None = None
    confidence: float = Field(ge=0, le=1)


class DetectedStair(BaseModel):
    boundary: list[DetectedPoint] = Field(default_factory=list)
    direction: str = "unknown"
    confidence: float = Field(ge=0, le=1)


class BlueprintAnalysis(BaseModel):
    image_width: int
    image_height: int
    walls: list[DetectedWall] = Field(default_factory=list)
    rooms: list[DetectedRoom] = Field(default_factory=list)
    openings: list[DetectedOpening] = Field(default_factory=list)
    stairs: list[DetectedStair] = Field(default_factory=list)
    exterior_features: list[str | dict] = Field(default_factory=list)
    dimension_labels: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    needs_review: list[str] = Field(default_factory=list)


def detect_candidate_lines(image: np.ndarray) -> list[list[int]]:
    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    blurred = cv2.GaussianBlur(gray, (3, 3), 0)
    edges = cv2.Canny(blurred, 50, 150)

    minimum_length = max(25, min(image.shape[:2]) // 35)

    lines = cv2.HoughLinesP(
        edges,
        rho=1,
        theta=np.pi / 180,
        threshold=65,
        minLineLength=minimum_length,
        maxLineGap=12,
    )

    if lines is None:
        return []

    candidates = [
        [int(v) for v in line[0]]
        for line in lines
    ]

    candidates.sort(
        key=lambda line: (
            (line[2] - line[0]) ** 2
            + (line[3] - line[1]) ** 2
        ),
        reverse=True,
    )

    return candidates[:250]


@router.post("/analyze", response_model=BlueprintAnalysis)
async def analyze_blueprint(
    file: UploadFile = File(...),
):
    allowed_types = {
        "image/png": "image/png",
        "image/jpeg": "image/jpeg",
        "image/webp": "image/webp",
    }

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=415,
            detail="Upload a PNG, JPEG, or WebP blueprint.",
        )

    raw = await file.read(MAX_UPLOAD_BYTES + 1)

    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Blueprint exceeds the 12 MB upload limit.",
        )

    if not raw:
        raise HTTPException(
            status_code=400,
            detail="Blueprint image is empty.",
        )

    try:
        image = Image.open(BytesIO(raw))
        image.load()
        image = image.convert("RGB")
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Invalid or unsupported image data.",
        )

    width, height = image.size

    if width * height > MAX_IMAGE_PIXELS:
        raise HTTPException(
            status_code=413,
            detail="Image dimensions exceed the supported limit.",
        )

    if not os.getenv("OPENAI_API_KEY"):
        raise HTTPException(
            status_code=503,
            detail="OPENAI_API_KEY is not configured on the backend.",
        )

    array = np.asarray(image)
    candidate_lines = detect_candidate_lines(array)

    # Resize only the AI analysis copy to control processing cost.
    ai_image = image.copy()
    ai_image.thumbnail((2048, 2048))

    output = BytesIO()
    ai_image.save(output, format="PNG")

    encoded = base64.b64encode(output.getvalue()).decode("ascii")

    prompt = f"""
You are an architectural blueprint interpretation engine.

Analyze the attached floor plan as an architectural drawing.

Original image dimensions:
width={width} pixels
height={height} pixels

The image sent to you may be resized. ALL returned coordinates
must be mapped to the ORIGINAL image dimensions above.

Interpret the drawing in this order:

1. Identify the enclosed building wings and their EXTERIOR
   boundaries. Do not enclose pools, terraces, patios,
   driveways or landscape areas.

2. Trace visible physical wall centerlines from junction
   to junction. Include short return walls and long
   boundaries partially obscured by furniture.

3. Identify interior partitions separately from
   the building envelope.

4. Identify doors, windows and large glazed openings.
   Door swings are not walls. Glazing is not necessarily
   an absent exterior boundary.

5. Identify indoor rooms and outdoor architectural areas.
   Room polygons are semantic hints and must not override
   physical wall geometry.

6. Identify stairs and visible dimension labels.

QUALITY CHECKS:
- Are all visible enclosed building wings represented?
- Do neighboring wall endpoints meet consistently?
- Do not classify furniture, cars, rugs or pools as walls.
- Do not invent connections across outdoor terraces.
- Report uncertain or missing boundaries in needs_review.
- Prefer accurate geometry over fabricated completeness.

Candidate lines detected by OpenCV:
{json.dumps(candidate_lines[:80])}

These lines are hints, NOT confirmed walls.

Return only a JSON object with these fields:
image_width, image_height, walls, rooms, openings,
stairs, exterior_features, dimension_labels,
assumptions, needs_review.

Walls:
start {{x,y}}, end {{x,y}}, kind, thickness_px, confidence.

Rooms:
name, kind, boundary [{{x,y}}], confidence.

Openings:
kind, center {{x,y}}, width_px, confidence.

Stairs:
boundary [{{x,y}}], direction, confidence.

Use pixel coordinates.
Do not invent dimensions, walls, or openings.
Mark uncertain interpretations for review.
Distinguish furniture from walls and outdoor features.
Empty arrays are acceptable where details cannot be verified.
"""

    client = AsyncOpenAI()

    try:
        response = await client.chat.completions.create(
            model=os.getenv("OPENAI_VISION_MODEL", "gpt-4.1"),
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You analyze architectural drawings and "
                        "return structured JSON. Do not claim "
                        "construction-grade accuracy."
                    ),
                },
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": (
                                    "data:image/png;base64,"
                                    + encoded
                                ),
                                "detail": "high",
                            },
                        },
                    ],
                },
            ],
            temperature=0,
        )

        content = response.choices[0].message.content

        if not content:
            raise ValueError("AI returned no analysis.")

        try:
            result = BlueprintAnalysis.model_validate_json(content)
        except ValidationError as validation_error:
            print("AI RESPONSE SCHEMA ERROR:", validation_error.errors(include_input=False), flush=True)
            raise

        if result.image_width != width or result.image_height != height:
            result.needs_review.append(
                "AI-reported image dimensions did not match "
                "the original upload."
            )
            result.image_width = width
            result.image_height = height

        return result

    except Exception as exc:
        # Avoid exposing provider errors or sensitive details.
        print("Blueprint analysis failed:", type(exc).__name__)
        raise HTTPException(
            status_code=502,
            detail="Blueprint analysis failed. Try again.",
        ) from exc




# TECHUVO_BLUEPRINT_EVIDENCE_API_V1
from pydantic import BaseModel, Field
from app.services.blueprint_wall_evidence import (
    decode_blueprint_image,
    analyze_wall_candidates,
)


class BlueprintEvidencePoint(BaseModel):
    x: float
    y: float


class BlueprintWallCandidate(BaseModel):
    start: BlueprintEvidencePoint
    end: BlueprintEvidencePoint
    firstWallId: str | None = None
    secondWallId: str | None = None
    confidence: float | None = None


class BlueprintEvidenceRequest(BaseModel):
    image_base64: str
    candidates: list[BlueprintWallCandidate] = Field(
        default_factory=list,
        max_length=250,
    )


@router.post("/wall-evidence")
def evaluate_blueprint_wall_evidence(
    request: BlueprintEvidenceRequest,
):
    """
    Evaluate proposed wall segments against source image pixels.

    Candidate coordinates MUST be original blueprint pixels.
    No walls are created or modified by this endpoint.
    """
    from fastapi import HTTPException

    try:
        image = decode_blueprint_image(
            request.image_base64
        )

        height, width = image.shape[:2]

        candidates = [
            candidate.model_dump()
            for candidate in request.candidates
        ]

        for candidate in candidates:
            for key in ("start", "end"):
                point = candidate[key]

                if not (
                    0 <= point["x"] < width
                    and 0 <= point["y"] < height
                ):
                    raise HTTPException(
                        status_code=422,
                        detail=(
                            "Candidate coordinates must be "
                            "within the original blueprint image."
                        ),
                    )

        results = analyze_wall_candidates(
            image,
            candidates,
        )

        supported = sum(
            result["image_evidence"]["classification"]
            == "visible_linear_evidence"
            for result in results
        )

        return {
            "image_width": width,
            "image_height": height,
            "total_candidates": len(results),
            "visually_supported": supported,
            "candidates": results,
        }

    except HTTPException:
        raise
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        )
