// TECHUVO REAL-WORLD ROOM DIMENSIONS V1
// All measurements are in meters.
// These are design-planning targets, not building-code certification.

export interface RoomDimensionStandard {
  minimumWidth: number;
  minimumDepth: number;
  minimumArea: number;
  maximumAspectRatio: number;
}

export interface RoomDimensionResult {
  valid: boolean;
  roomName: string;
  width: number;
  depth: number;
  areaSquareMeters: number;
  areaSquareFeet: number;
  violations: string[];
}

const SQFT_PER_SQM = 10.7639104;

export const ROOM_STANDARDS: Record<string, RoomDimensionStandard> = {
  bedroom: {
    minimumWidth: 3.05,
    minimumDepth: 3.05,
    minimumArea: 10.2,
    maximumAspectRatio: 1.8,
  },

  primaryBedroom: {
    minimumWidth: 4.2,
    minimumDepth: 4.2,
    minimumArea: 19,
    maximumAspectRatio: 1.7,
  },

  bathroom: {
    minimumWidth: 1.8,
    minimumDepth: 2.1,
    minimumArea: 4,
    maximumAspectRatio: 2.2,
  },

  kitchen: {
    minimumWidth: 3.4,
    minimumDepth: 3.6,
    minimumArea: 13,
    maximumAspectRatio: 2,
  },

  livingRoom: {
    minimumWidth: 4.2,
    minimumDepth: 4.5,
    minimumArea: 20,
    maximumAspectRatio: 2,
  },

  hallway: {
    minimumWidth: 1.07,
    minimumDepth: 1.07,
    minimumArea: 0,
    maximumAspectRatio: Infinity,
  },

  closet: {
    minimumWidth: 1.8,
    minimumDepth: 2.0,
    minimumArea: 4,
    maximumAspectRatio: 3,
  },
  garage: {
    minimumWidth: 3.2,
    minimumDepth: 5.8,
    minimumArea: 18.5,
    maximumAspectRatio: 2.5,
  },

  general: {
    minimumWidth: 2.4,
    minimumDepth: 2.4,
    minimumArea: 6,
    maximumAspectRatio: 2.5,
  },
};

export function classifyRoom(name: string): string {
  const normalized = name.toLowerCase();

  if (/hall|gallery|corridor/.test(normalized)) return "hallway";
  if (/closet|wardrobe/.test(normalized)) return "closet";
  if (/primary bedroom|master bedroom/.test(normalized)) return "primaryBedroom";
  if (/bedroom/.test(normalized)) return "bedroom";
  if (/bathroom|ensuite|powder room/.test(normalized)) return "bathroom";
  if (/kitchen/.test(normalized)) return "kitchen";
  if (/great room|living room/.test(normalized)) return "livingRoom";
  if (/garage/.test(normalized)) return "garage";

  return "general";
}

export function validateRoomDimensions(
  name: string,
  width: number,
  depth: number
): RoomDimensionResult {
  const category = classifyRoom(name);
  const standard = ROOM_STANDARDS[category];

  const shorter = Math.min(width, depth);
  const longer = Math.max(width, depth);
  const area = width * depth;
  const aspectRatio = shorter > 0 ? longer / shorter : Infinity;

  const violations: string[] = [];

  if (!Number.isFinite(width) || !Number.isFinite(depth) ||
      width <= 0 || depth <= 0) {
    violations.push("Room dimensions must be positive finite numbers.");
  } else {
    const requiredShort = Math.min(
      standard.minimumWidth,
      standard.minimumDepth
    );
    const requiredLong = Math.max(
      standard.minimumWidth,
      standard.minimumDepth
    );

    if (shorter < requiredShort || longer < requiredLong) {
      violations.push(
        `Minimum dimensions: ${standard.minimumWidth}m × ${standard.minimumDepth}m`
      );
    }

    if (area < standard.minimumArea) {
      violations.push(
        `Minimum area: ${standard.minimumArea} square meters`
      );
    }

    if (aspectRatio > standard.maximumAspectRatio) {
      violations.push(
        `Room is too narrow relative to its length. Maximum ratio: ${standard.maximumAspectRatio}`
      );
    }
  }

  return {
    valid: violations.length === 0,
    roomName: name,
    width,
    depth,
    areaSquareMeters: area,
    areaSquareFeet: area * SQFT_PER_SQM,
    violations,
  };
}
