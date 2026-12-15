"""Structured, editable architectural reconstruction data.

All building coordinates and dimensions are expressed in meters.
AI detections are proposals, not certified construction documents.
"""

from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class Point2D(BaseModel):
    x: float
    y: float


class Point3D(BaseModel):
    x: float
    y: float
    z: float


class DetectionMetadata(BaseModel):
    confidence: float = Field(ge=0, le=1)
    needs_review: bool = False
    source_image_id: str | None = None
    source_points: list[Point2D] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


class WallKind(str, Enum):
    EXTERIOR = "exterior"
    INTERIOR = "interior"
    PARTITION = "partition"
    UNKNOWN = "unknown"


class WallAssembly(BaseModel):
    id: str
    start: Point2D
    end: Point2D
    thickness: float = Field(gt=0, le=2)
    height: float = Field(gt=0, le=20)
    kind: WallKind = WallKind.UNKNOWN
    material_id: str | None = None
    load_bearing: bool | None = None
    detection: DetectionMetadata


class OpeningKind(str, Enum):
    DOOR = "door"
    WINDOW = "window"
    ARCHWAY = "archway"
    GARAGE_DOOR = "garage_door"


class ArchitecturalOpening(BaseModel):
    id: str
    wall_id: str
    kind: OpeningKind
    offset: float = Field(ge=0)
    width: float = Field(gt=0)
    height: float = Field(gt=0)
    sill_height: float = Field(ge=0, default=0)
    swing: Literal["left", "right", "double", "sliding", "unknown"] = "unknown"
    detection: DetectionMetadata


class SpaceKind(str, Enum):
    BEDROOM = "bedroom"
    BATHROOM = "bathroom"
    KITCHEN = "kitchen"
    LIVING = "living"
    DINING = "dining"
    HALLWAY = "hallway"
    LAUNDRY = "laundry"
    GARAGE = "garage"
    STORAGE = "storage"
    OFFICE = "office"
    STAIRWELL = "stairwell"
    TERRACE = "terrace"
    BALCONY = "balcony"
    OUTDOOR = "outdoor"
    OTHER = "other"


class ArchitecturalSpace(BaseModel):
    id: str
    name: str
    kind: SpaceKind
    boundary: list[Point2D] = Field(min_length=3)
    area_sqm: float | None = Field(default=None, ge=0)
    ceiling_height: float | None = Field(default=None, gt=0)
    enclosed: bool = True
    detection: DetectionMetadata


class Staircase(BaseModel):
    id: str
    from_level_id: str
    to_level_id: str
    footprint: list[Point2D] = Field(min_length=3)
    total_rise: float = Field(gt=0)
    step_count: int = Field(gt=0)
    width: float = Field(gt=0)
    landing_footprints: list[list[Point2D]] = Field(default_factory=list)
    detection: DetectionMetadata


class FloorSlab(BaseModel):
    id: str
    boundary: list[Point2D] = Field(min_length=3)
    thickness: float = Field(gt=0)
    openings: list[list[Point2D]] = Field(default_factory=list)
    material_id: str | None = None
    detection: DetectionMetadata


class RoofType(str, Enum):
    GABLE = "gable"
    HIP = "hip"
    FLAT = "flat"
    SHED = "shed"
    COMPLEX = "complex"
    UNKNOWN = "unknown"


class RoofAssembly(BaseModel):
    id: str
    kind: RoofType
    footprint: list[Point2D] = Field(min_length=3)
    pitch_degrees: float | None = Field(default=None, ge=0, le=85)
    eave_height: float | None = Field(default=None, ge=0)
    material_id: str | None = None
    detection: DetectionMetadata


class BuildingLevel(BaseModel):
    id: str
    name: str
    index: int
    elevation: float
    floor_to_floor_height: float = Field(gt=0)
    walls: list[WallAssembly] = Field(default_factory=list)
    openings: list[ArchitecturalOpening] = Field(default_factory=list)
    spaces: list[ArchitecturalSpace] = Field(default_factory=list)
    slabs: list[FloorSlab] = Field(default_factory=list)


class BlueprintSource(BaseModel):
    id: str
    filename: str
    level_id: str | None = None
    width_px: int = Field(gt=0)
    height_px: int = Field(gt=0)
    pixels_per_meter: float | None = Field(default=None, gt=0)
    rotation_degrees: float = 0
    origin: Point2D = Field(default_factory=lambda: Point2D(x=0, y=0))


class ReconstructionIssue(BaseModel):
    code: str
    severity: Literal["info", "warning", "error"]
    message: str
    element_ids: list[str] = Field(default_factory=list)


class ArchitecturalReconstruction(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    project_id: str
    project_name: str
    building_type: Literal[
        "residential",
        "commercial",
        "agricultural",
        "industrial",
        "mixed_use",
    ] = "residential"
    sources: list[BlueprintSource] = Field(default_factory=list)
    levels: list[BuildingLevel] = Field(min_length=1)
    stairs: list[Staircase] = Field(default_factory=list)
    roofs: list[RoofAssembly] = Field(default_factory=list)
    issues: list[ReconstructionIssue] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    review_required: bool = True

    @model_validator(mode="after")
    def validate_references(self):
        level_ids = [level.id for level in self.levels]
        if len(level_ids) != len(set(level_ids)):
            raise ValueError("Duplicate level IDs")

        for level in self.levels:
            wall_ids = {wall.id for wall in level.walls}
            for opening in level.openings:
                if opening.wall_id not in wall_ids:
                    raise ValueError(
                        f"Opening {opening.id} references missing wall "
                        f"{opening.wall_id}"
                    )

        for stair in self.stairs:
            if stair.from_level_id not in level_ids:
                raise ValueError("Stair references missing lower level")
            if stair.to_level_id not in level_ids:
                raise ValueError("Stair references missing upper level")

        for source in self.sources:
            if source.level_id and source.level_id not in level_ids:
                raise ValueError("Blueprint references missing level")

        return self
