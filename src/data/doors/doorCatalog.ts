export type DoorCategory =
  | "interior"
  | "entry"
  | "glass"
  | "sliding"
  | "commercial"
  | "specialty";

export type DoorMechanism =
  | "hinged"
  | "double-hinged"
  | "pivot"
  | "sliding"
  | "pocket"
  | "bifold"
  | "revolving";

export type DoorMaterial =
  | "oak"
  | "walnut"
  | "painted-wood"
  | "glass"
  | "aluminum"
  | "steel"
  | "fiberglass";

export interface DoorAsset {
  id: string;
  name: string;
  category: DoorCategory;
  mechanism: DoorMechanism;
  material: DoorMaterial;
  width: number;
  height: number;
  thickness: number;
  modelUrl: string | null;
  thumbnailUrl: string | null;
  manufacturer?: string;
  productCode?: string;
  license?: string;
  available: boolean;
  tags: string[];
}

type DoorDefinition = [
  string,
  string,
  DoorCategory,
  DoorMechanism,
  DoorMaterial,
  number,
  number
];

const definitions: DoorDefinition[] = [
  ["flush-white", "Flush White Door", "interior", "hinged", "painted-wood", 0.91, 2.13],
  ["flush-oak", "Flush Oak Door", "interior", "hinged", "oak", 0.91, 2.13],
  ["flush-walnut", "Flush Walnut Door", "interior", "hinged", "walnut", 0.91, 2.13],
  ["shaker-one", "Single Panel Shaker", "interior", "hinged", "painted-wood", 0.91, 2.13],
  ["shaker-two", "Two Panel Shaker", "interior", "hinged", "painted-wood", 0.91, 2.13],
  ["panel-four", "Four Panel Door", "interior", "hinged", "painted-wood", 0.91, 2.13],
  ["panel-six", "Six Panel Door", "interior", "hinged", "painted-wood", 0.91, 2.13],
  ["arch-interior", "Arched Interior Door", "interior", "hinged", "oak", 0.91, 2.13],
  ["modern-grooved", "Modern Grooved Door", "interior", "hinged", "walnut", 0.91, 2.13],
  ["louvered", "Louvered Interior Door", "interior", "hinged", "painted-wood", 0.76, 2.03],

  ["entry-oak", "Solid Oak Entry Door", "entry", "hinged", "oak", 0.91, 2.13],
  ["entry-walnut", "Luxury Walnut Entry Door", "entry", "hinged", "walnut", 1.07, 2.44],
  ["entry-steel", "Steel Entry Door", "entry", "hinged", "steel", 0.91, 2.13],
  ["entry-fiberglass", "Fiberglass Entry Door", "entry", "hinged", "fiberglass", 0.91, 2.13],
  ["entry-double", "Double Entry Doors", "entry", "double-hinged", "oak", 1.83, 2.44],
  ["pivot-walnut", "Oversized Walnut Pivot", "entry", "pivot", "walnut", 1.52, 3.05],
  ["pivot-glass", "Glass Pivot Entry", "entry", "pivot", "glass", 1.22, 2.74],

  ["french-white", "White French Doors", "glass", "double-hinged", "painted-wood", 1.52, 2.13],
  ["french-oak", "Oak French Doors", "glass", "double-hinged", "oak", 1.52, 2.13],
  ["french-black", "Black Metal French Doors", "glass", "double-hinged", "steel", 1.83, 2.44],
  ["glass-single", "Single Glass Door", "glass", "hinged", "glass", 0.91, 2.13],
  ["glass-frameless", "Frameless Glass Door", "glass", "pivot", "glass", 0.91, 2.44],

  ["sliding-oak", "Oak Sliding Door", "sliding", "sliding", "oak", 0.91, 2.13],
  ["sliding-barn", "Rustic Barn Door", "sliding", "sliding", "oak", 1.07, 2.13],
  ["pocket-white", "White Pocket Door", "sliding", "pocket", "painted-wood", 0.91, 2.13],
  ["pocket-walnut", "Walnut Pocket Door", "sliding", "pocket", "walnut", 0.91, 2.13],
  ["patio-sliding", "Sliding Glass Patio Door", "sliding", "sliding", "aluminum", 2.44, 2.13],
  ["patio-bifold", "Bifold Glass Patio Door", "sliding", "bifold", "aluminum", 3.66, 2.44],

  ["storefront-single", "Commercial Storefront Single", "commercial", "hinged", "aluminum", 0.91, 2.13],
  ["storefront-double", "Commercial Storefront Double", "commercial", "double-hinged", "aluminum", 1.83, 2.13],
  ["steel-utility", "Steel Utility Door", "commercial", "hinged", "steel", 0.91, 2.13],
  ["fire-rated", "Fire Rated Steel Door", "commercial", "hinged", "steel", 0.91, 2.13],
  ["office-glass", "Office Glass Door", "commercial", "hinged", "glass", 0.91, 2.44],

  ["closet-bifold", "Bifold Closet Door", "specialty", "bifold", "painted-wood", 1.22, 2.03],
  ["concealed", "Concealed Flush Door", "specialty", "hinged", "painted-wood", 0.91, 2.44],
  ["revolving-glass", "Glass Revolving Door", "specialty", "revolving", "glass", 2.44, 2.44]
];

export const DOOR_CATALOG: DoorAsset[] = definitions.map(
  ([id, name, category, mechanism, material, width, height]) => ({
    id,
    name,
    category,
    mechanism,
    material,
    width,
    height,
    thickness: 0.045,
    modelUrl: null,
    thumbnailUrl: null,
    available: false,
    tags: [category, mechanism, material]
  })
);

export function searchDoors(
  query = "",
  category?: DoorCategory
): DoorAsset[] {
  const q = query.trim().toLowerCase();

  return DOOR_CATALOG.filter(door => {
    if (category && door.category !== category) return false;
    if (!q) return true;

    return [
      door.name,
      door.id,
      door.category,
      door.mechanism,
      door.material,
      ...door.tags
    ].some(value => value.toLowerCase().includes(q));
  });
}

export function getDoorAsset(id: string): DoorAsset | undefined {
  return DOOR_CATALOG.find(door => door.id === id);
}
