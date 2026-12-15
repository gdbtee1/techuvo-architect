export type SceneObjectCategory =
  | "living"
  | "bedroom"
  | "dining"
  | "kitchen"
  | "bathroom"
  | "vehicle"
  | "landscape";

export type SceneAssetId = string;

export interface SceneObject {
  id: string;
  assetId: SceneAssetId;

  // Coordinates use the floor-plan's X/Y ground plane.
  // The R3F viewport converts plan Y into world Z.
  position: {
    x: number;
    y: number;
  };

  rotation: number;

  scale: {
    x: number;
    y: number;
    z: number;
  };
}

export interface SceneAssetDefinition {
  id: SceneAssetId;
  name: string;
  category: SceneObjectCategory;

  // Real-world dimensions in meters.
  dimensions: {
    width: number;
    depth: number;
    height: number;
  };

  previewColor: string;
  modelRotationY?: number;
  modelUrl?: string;
  thumbnailUrl?: string;
}
