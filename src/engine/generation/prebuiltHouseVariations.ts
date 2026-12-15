export type FourBedroomVariation = "single-story-ranch" | "two-story-family" | "primary-downstairs";

export type HouseVariationSpec = {
  id: FourBedroomVariation;
  name: string;
  bedroomsByFloor: readonly number[];
  bathroomsByFloor: readonly number[];
  description: string;
};

export const FOUR_BEDROOM_VARIATIONS: readonly HouseVariationSpec[] = [
  { id: "single-story-ranch", name: "Modern Ranch", bedroomsByFloor: [4], bathroomsByFloor: [3], description: "Single-story residence with a private primary suite" },
  { id: "two-story-family", name: "Two-Story Family Residence", bedroomsByFloor: [1, 3], bathroomsByFloor: [1, 2], description: "Guest suite downstairs with three bedrooms upstairs" },
  { id: "primary-downstairs", name: "Primary Suite Downstairs", bedroomsByFloor: [1, 3], bathroomsByFloor: [1, 2], description: "Primary suite on the ground floor with three bedrooms upstairs" },
];

export function getHouseVariation(id: FourBedroomVariation): HouseVariationSpec {
  const variation = FOUR_BEDROOM_VARIATIONS.find(item => item.id === id);
  if (!variation) throw new Error(`Unknown house variation: ${id}`);
  return variation;
}
