export const BLUEPRINT_STORAGE_KEY =
  "techuvo-blueprint-import-v1";

export type StoredBlueprint = {
  image: string;
  filename: string;
  opacity: number;
  knownLength: number;
  pixelsPerMeter: number | null;
};

export function saveImportedBlueprint(
  image: string,
  filename: string,
): boolean {
  try {
    const blueprint: StoredBlueprint = {
      image,
      filename,
      opacity: 0.65,
      knownLength: 3,
      pixelsPerMeter: null,
    };

    localStorage.setItem(
      BLUEPRINT_STORAGE_KEY,
      JSON.stringify(blueprint),
    );

    return true;
  } catch {
    return false;
  }
}
