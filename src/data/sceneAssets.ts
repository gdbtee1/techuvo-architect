import assetManifest from "../../public/asset-library/manifest.json";
import downloadedModels from "./techuvoDownloadedObjects.json";
import type {
  SceneAssetDefinition,
  SceneAssetId,
} from "../types/sceneObjects";

export const SCENE_ASSETS: Record<
  SceneAssetId,
  SceneAssetDefinition
> = {
  "modern-sofa": {
    id: "modern-sofa",
    name: "Modern Sofa",
    category: "living",
    dimensions: {
      width: 2.4,
      depth: 1.02,
      height: 1.22,
    },
    previewColor: "#C6B7A3",
  },

  "queen-bed": {
    id: "queen-bed",
    name: "Luxury Upholstered Bed",
    category: "bedroom",
    dimensions: {
      width: 2.02,
      depth: 2.24,
      height: 1.38,
    },
    previewColor: "#D8D0C6",
  },

  "dining-table": {
    id: "dining-table",
    name: "Dining Table",
    category: "dining",
    dimensions: {
      width: 1.8,
      depth: 1.12,
      height: 0.76,
    },
    previewColor: "#9B7653",
  },

  "kitchen-island": {
    id: "kitchen-island",
    name: "Kitchen Island",
    category: "kitchen",
    dimensions: {
      width: 2.0,
      depth: 0.95,
      height: 0.92,
    },
    previewColor: "#D7D2C9",
  },

  "bathroom-vanity": {
    id: "bathroom-vanity",
    name: "Bathroom Vanity",
    category: "bathroom",
    dimensions: {
      width: 1.2,
      depth: 0.55,
      height: 0.85,
    },
    previewColor: "#B7A38E",
  },

  "modern-suv": {
    id: "modern-suv",
    name: "Modern SUV",
    category: "vehicle",
    dimensions: {
      width: 1.9,
      depth: 4.7,
      height: 1.75,
    },
    previewColor: "#343B43",
  },

  "landscape-tree": {
    id: "landscape-tree",
    name: "Landscape Tree",
    category: "landscape",
    dimensions: {
      width: 3.0,
      depth: 3.0,
      height: 5.5,
    },
    previewColor: "#547A54",
  },
};


// TECHUVO_GENERATED_FURNITURE_MODELS_V1
// Reuse the existing local GLB library for generated furniture instead of
// rendering box-based stand-ins. Existing IDs and saved plans stay unchanged.
// These Kenney models are stylized, NOT photorealistic premium assets.
const generatedFurnitureModels: Record<string, string> = {
  "modern-sofa": "asset-library/models/premium/polyhaven/Sofa_01/Sofa_01_1k.gltf",
  // The default bedroom uses our custom upholstered bed; GothicBed remains a separate catalog asset.
  "dining-table": "asset-library/models/premium/polyhaven/dining_table/dining_table_1k.gltf",
  "kitchen-island": "asset-library/models/kenney/furniture/kitchenbar.glb",
  "bathroom-vanity": "asset-library/models/kenney/furniture/bathroomsink.glb",
};

for (const [id, relativePath] of Object.entries(generatedFurnitureModels)) {
  const asset = SCENE_ASSETS[id];
  if (asset) {
    asset.modelUrl = `${import.meta.env.BASE_URL}${relativePath}`;
  }
}


type ImportedModel = {
  id: string;
  name: string;
  url: string;
  category?: string;
};

const importedModels: ImportedModel[] =
  (assetManifest.models ?? []) as ImportedModel[];


function classifyImportedFurniture(name: string) {
  const value = name.toLowerCase();

  if (/bath|toilet|sink|shower|mirror|towel/.test(value))
    return "bathroom" as const;

  if (/bed|pillow|wardrobe|dresser|nightstand/.test(value))
    return "bedroom" as const;

  if (/kitchen|fridge|refrigerator|oven|stove|cabinet|counter/.test(value))
    return "kitchen" as const;

  if (/dining|dinnertable/.test(value))
    return "dining" as const;

  return "living" as const;
}



function formatFurnitureName(name: string): string {
  let value = name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])(\d+)/g, "$1 $2")
    .toLowerCase()
    .trim();

  const replacements: [RegExp, string][] = [
    [/livingroom/g, "living room"],
    [/diningroom/g, "dining room"],
    [/bedroom/g, "bedroom "],
    [/bathroom/g, "bathroom "],
    [/kitchen/g, "kitchen "],
    [/television/g, "television "],
    [/refrigerator/g, "refrigerator "],
    [/fridge/g, "fridge "],
    [/microwave/g, "microwave "],
    [/cabinet/g, "cabinet "],
    [/wardrobe/g, "wardrobe "],
    [/bookshelf/g, "bookshelf "],
    [/nightstand/g, "nightstand "],
    [/armchair/g, "armchair "],
    [/coffeetable/g, "coffee table "],
    [/sidetable/g, "side table "],
    [/diningtable/g, "dining table "],
    [/bathtub/g, "bathtub "],
    [/shower/g, "shower "],
    [/toilet/g, "toilet "],
    [/mirror/g, "mirror "],
    [/sofa/g, "sofa "],
    [/chair/g, "chair "],
    [/table/g, "table "],
    [/desk/g, "desk "],
    [/lamp/g, "lamp "],
    [/sink/g, "sink "],
    [/drawer/g, "drawer "],
    [/modern/g, "modern "],
    [/vintage/g, "vintage "],
    [/classic/g, "classic "],
    [/small/g, "small "],
    [/large/g, "large "],
    [/corner/g, "corner "],
    [/double/g, "double "],
    [/single/g, "single "],
    [/square/g, "square "],
    [/round/g, "round "],
    [/wooden/g, "wooden "],
  ];

  for (const [pattern, replacement] of replacements) {
    value = value.replace(pattern, replacement);
  }

  value = value.replace(/\s+/g, " ").trim();

  // Prefer natural names for common variants.
  const specialNames: Record<string, string> = {
    "television modern": "Modern Television",
    "television vintage": "Vintage Television",
    "television antenna": "Television Antenna",
    "kitchen fridge small": "Small Kitchen Refrigerator",
    "kitchen fridge large": "Large Kitchen Refrigerator",
    "kitchen microwave": "Kitchen Microwave",
  };

  if (specialNames[value]) {
    return specialNames[value];
  }

  return value.replace(/\b\w/g, (letter) =>
    letter.toUpperCase()
  );
}

function estimateFurnitureDimensions(name: string) {
  const value = name.toLowerCase();

  if (/fridge|refrigerator/.test(value))
    return { width: 0.8, depth: 0.75, height: 1.85 };

  if (/microwave/.test(value))
    return { width: 0.55, depth: 0.45, height: 0.35 };

  if (/oven|stove/.test(value))
    return { width: 0.75, depth: 0.7, height: 0.9 };

  if (/bathtub/.test(value))
    return { width: 1.75, depth: 0.8, height: 0.6 };

  if (/shower/.test(value))
    return { width: 0.9, depth: 0.9, height: 2.1 };

  if (/bench/.test(value))
    return { width: 1.2, depth: 0.45, height: 0.5 };

  if (/toilet/.test(value))
    return { width: 0.4, depth: 0.7, height: 0.8 };

  if (/sofa|couch/.test(value))
    return { width: 2.2, depth: 0.95, height: 0.9 };

  if (/bed/.test(value))
    return { width: 1.6, depth: 2.1, height: 0.75 };

  if (/chair|stool/.test(value))
    return { width: 0.6, depth: 0.6, height: 0.95 };

  if (/table|desk/.test(value))
    return { width: 1.5, depth: 0.85, height: 0.76 };

  if (/cabinet|wardrobe|shelf/.test(value))
    return { width: 1.0, depth: 0.55, height: 1.6 };

  if (/lamp/.test(value))
    return { width: 0.4, depth: 0.4, height: 1.3 };

  if (/sink/.test(value))
    return { width: 0.65, depth: 0.55, height: 0.85 };

  return { width: 1.0, depth: 1.0, height: 1.0 };
}

for (const model of importedModels) {
  const id = `library.${model.id}`;

  SCENE_ASSETS[id] = {
    id,
    name: formatFurnitureName(model.name),
    category: classifyImportedFurniture(model.name),
    dimensions: estimateFurnitureDimensions(model.name),
    previewColor: "#B8A99A",
    modelUrl: `${import.meta.env.BASE_URL}${model.url.startsWith("/") ? model.url.slice(1) : model.url}`,
    thumbnailUrl: `${import.meta.env.BASE_URL}asset-library/thumbnails/${model.id}.webp`,
  };
}

// TECHUVO_DOWNLOADED_OBJECT_LIBRARY_V1: preserve all existing asset IDs.
for (const model of downloadedModels) {
  const id = `library.${model.id}`;
  SCENE_ASSETS[id] = {
    id,
    name: model.name,
    category: classifyImportedFurniture(model.name),
    dimensions: estimateFurnitureDimensions(model.name),
    previewColor: "#B8A99A",
    modelUrl: `${import.meta.env.BASE_URL}${model.path}`,
  };
}


// TECHUVO_POLYHAVEN_PREMIUM_V1: standalone editable catalog entries.
// Keep existing asset IDs stable for saved designs. URLs honor Vite's base path.
const premiumModels = [
  { id: "premium.sofa_02", name: "Sofa 02", category: "living", dimensions: { width: 2.3, depth: 0.95, height: 0.9 }, path: "asset-library/models/premium/polyhaven/sofa_02/sofa_02_1k.gltf" },
  { id: "premium.sofa_03", name: "Sofa 03", category: "living", dimensions: { width: 2.3, depth: 0.95, height: 0.9 }, path: "asset-library/models/premium/polyhaven/sofa_03/sofa_03_1k.gltf" },
  { id: "premium.ArmChair_01", name: "Arm Chair 01", category: "living", dimensions: { width: 0.9, depth: 0.9, height: 1.0 }, path: "asset-library/models/premium/polyhaven/ArmChair_01/ArmChair_01_1k.gltf" },
  { id: "premium.GothicBed_01", name: "Gothic Bed 01", category: "bedroom", dimensions: { width: 1.65, depth: 2.1, height: 1.1 }, path: "asset-library/models/premium/polyhaven/GothicBed_01/GothicBed_01_1k.gltf" },
  { id: "premium.dining_table", name: "Dining Table", category: "dining", dimensions: { width: 1.8, depth: 0.95, height: 0.8 }, path: "asset-library/models/premium/polyhaven/dining_table/dining_table_1k.gltf" },
  { id: "premium.coffee_table_round_01", name: "Coffee Table Round 01", category: "living", dimensions: { width: 1.0, depth: 1.0, height: 0.55 }, path: "asset-library/models/premium/polyhaven/coffee_table_round_01/coffee_table_round_01_1k.gltf" },
  { id: "premium.modern_arm_chair_01", name: "Modern Arm Chair 01", category: "living", dimensions: { width: 0.75, depth: 0.91, height: 1.0 }, path: "asset-library/models/premium/polyhaven/modern_arm_chair_01/modern_arm_chair_01_1k.gltf" },
  { id: "premium.outdoor_table_chair_set_01", name: "Outdoor Table Chair Set 01", category: "living", dimensions: { width: 0.75, depth: 0.75, height: 1.0 }, path: "asset-library/models/premium/polyhaven/outdoor_table_chair_set_01/outdoor_table_chair_set_01_1k.gltf" },
  { id: "premium.desk_lamp_arm_01", name: "Desk Lamp Arm 01", category: "living", dimensions: { width: 0.6, depth: 0.6, height: 0.9 }, path: "asset-library/models/premium/polyhaven/desk_lamp_arm_01/desk_lamp_arm_01_1k.gltf" },
  { id: "premium.GothicCabinet_01", name: "Gothic Cabinet 01", category: "kitchen", dimensions: { width: 1.2, depth: 0.6, height: 1.8 }, path: "asset-library/models/premium/polyhaven/GothicCabinet_01/GothicCabinet_01_1k.gltf" },
  { id: "premium.street_lamp_01", name: "Street Lamp 01", category: "living", dimensions: { width: 0.55, depth: 0.55, height: 1.5 }, path: "asset-library/models/premium/polyhaven/street_lamp_01/street_lamp_01_1k.gltf" },
  { id: "premium.modern_ceiling_lamp_01", name: "Modern Ceiling Lamp 01", category: "living", dimensions: { width: 0.55, depth: 0.55, height: 1.5 }, path: "asset-library/models/premium/polyhaven/modern_ceiling_lamp_01/modern_ceiling_lamp_01_1k.gltf" },
  { id: "premium.potted_plant_02", name: "Potted Plant 02", category: "living", dimensions: { width: 0.6, depth: 0.6, height: 1.1 }, path: "asset-library/models/premium/polyhaven/potted_plant_02/potted_plant_02_1k.gltf" },
 ] as const;
for (const model of premiumModels) {
  SCENE_ASSETS[model.id] = {
    id: model.id,
    name: model.name,
    category: model.category,
    dimensions: { ...model.dimensions },
    previewColor: "#C6B7A3",
    modelUrl: `${import.meta.env.BASE_URL}${model.path}`,
  };
}


// TECHUVO_POLYHAVEN_EXPANSION_V2_START
// Catalog additions are independent of existing asset IDs and saved plans.
const expandedPremiumModels: Array<{ id: string; name: string; category: "living" | "bedroom" | "dining" | "kitchen"; dimensions: {width:number;depth:number;height:number}; path:string }> = [
  { id: "premium.ClassicNightstand_01", name: "Classic Nightstand", category: "bedroom", dimensions: { width: 0.58, depth: 0.48, height: 0.65 }, path: "asset-library/models/premium/polyhaven/ClassicNightstand_01/ClassicNightstand_01_1k.gltf" },
  { id: "premium.painted_wooden_nightstand", name: "Painted Wooden Nightstand", category: "bedroom", dimensions: { width: 0.58, depth: 0.45, height: 0.65 }, path: "asset-library/models/premium/polyhaven/painted_wooden_nightstand/painted_wooden_nightstand_1k.gltf" },
  { id: "premium.Sofa_01", name: "Sofa 01", category: "living", dimensions: { width: 2.3, depth: 0.95, height: 0.9 }, path: "asset-library/models/premium/polyhaven/Sofa_01/Sofa_01_1k.gltf" },
  { id: "premium.Shelf_01", name: "Shelf 01", category: "living", dimensions: { width: 1.0, depth: 0.42, height: 1.7 }, path: "asset-library/models/premium/polyhaven/Shelf_01/Shelf_01_1k.gltf" },
  { id: "premium.modern_coffee_table_01", name: "Modern Coffee Table 01", category: "living", dimensions: { width: 1.1, depth: 0.65, height: 0.45 }, path: "asset-library/models/premium/polyhaven/modern_coffee_table_01/modern_coffee_table_01_1k.gltf" },
  { id: "premium.modern_coffee_table_02", name: "Modern Coffee Table 02", category: "living", dimensions: { width: 1.1, depth: 0.65, height: 0.45 }, path: "asset-library/models/premium/polyhaven/modern_coffee_table_02/modern_coffee_table_02_1k.gltf" },
  { id: "premium.industrial_coffee_table", name: "Industrial Coffee Table", category: "living", dimensions: { width: 1.1, depth: 0.65, height: 0.48 }, path: "asset-library/models/premium/polyhaven/industrial_coffee_table/industrial_coffee_table_1k.gltf" },
  { id: "premium.dining_chair_02", name: "Dining Chair 02", category: "dining", dimensions: { width: 0.55, depth: 0.58, height: 0.9 }, path: "asset-library/models/premium/polyhaven/dining_chair_02/dining_chair_02_1k.gltf" },
  { id: "premium.drawer_cabinet", name: "Drawer Cabinet", category: "bedroom", dimensions: { width: 0.95, depth: 0.5, height: 1.05 }, path: "asset-library/models/premium/polyhaven/drawer_cabinet/drawer_cabinet_1k.gltf" },
  { id: "premium.modern_wooden_cabinet", name: "Modern Wooden Cabinet", category: "kitchen", dimensions: { width: 1.1, depth: 0.55, height: 1.2 }, path: "asset-library/models/premium/polyhaven/modern_wooden_cabinet/modern_wooden_cabinet_1k.gltf" },
  { id: "premium.metal_stool_01", name: "Metal Stool 01", category: "kitchen", dimensions: { width: 0.45, depth: 0.45, height: 0.78 }, path: "asset-library/models/premium/polyhaven/metal_stool_01/metal_stool_01_1k.gltf" },
  { id: "premium.metal_stool_02", name: "Metal Stool 02", category: "kitchen", dimensions: { width: 0.45, depth: 0.45, height: 0.78 }, path: "asset-library/models/premium/polyhaven/metal_stool_02/metal_stool_02_1k.gltf" },
  { id: "premium.wooden_stool_01", name: "Wooden Stool 01", category: "kitchen", dimensions: { width: 0.45, depth: 0.45, height: 0.65 }, path: "asset-library/models/premium/polyhaven/wooden_stool_01/wooden_stool_01_1k.gltf" },
  { id: "premium.CoffeeTable_01", name: "Coffee Table 01", category: "living", dimensions: { width: 1.1, depth: 0.65, height: 0.45 }, path: "asset-library/models/premium/polyhaven/CoffeeTable_01/CoffeeTable_01_1k.gltf" },
  { id: "premium.WoodenTable_01", name: "Wooden Table 01", category: "dining", dimensions: { width: 1.4, depth: 0.85, height: 0.76 }, path: "asset-library/models/premium/polyhaven/WoodenTable_01/WoodenTable_01_1k.gltf" },
  { id: "premium.WoodenTable_02", name: "Wooden Table 02", category: "dining", dimensions: { width: 1.4, depth: 0.85, height: 0.76 }, path: "asset-library/models/premium/polyhaven/WoodenTable_02/WoodenTable_02_1k.gltf" },
  { id: "premium.ceramic_vase_01", name: "Ceramic Vase 01", category: "living", dimensions: { width: 0.25, depth: 0.25, height: 0.4 }, path: "asset-library/models/premium/polyhaven/ceramic_vase_01/ceramic_vase_01_1k.gltf" },
  { id: "premium.ceramic_vase_02", name: "Ceramic Vase 02", category: "living", dimensions: { width: 0.25, depth: 0.25, height: 0.4 }, path: "asset-library/models/premium/polyhaven/ceramic_vase_02/ceramic_vase_02_1k.gltf" },
  { id: "premium.brass_vase_01", name: "Brass Vase 01", category: "living", dimensions: { width: 0.25, depth: 0.25, height: 0.4 }, path: "asset-library/models/premium/polyhaven/brass_vase_01/brass_vase_01_1k.gltf" },
  { id: "premium.hanging_industrial_lamp", name: "Hanging Industrial Lamp", category: "living", dimensions: { width: 0.55, depth: 0.55, height: 0.9 }, path: "asset-library/models/premium/polyhaven/hanging_industrial_lamp/hanging_industrial_lamp_1k.gltf" },
];
for (const model of expandedPremiumModels) {
  SCENE_ASSETS[model.id] = { id: model.id, name: model.name, category: model.category, dimensions: model.dimensions, previewColor: "#B8A99A", modelUrl: `${import.meta.env.BASE_URL}${model.path}` };
  if (model.id === "premium.modern_coffee_table_01") {
    SCENE_ASSETS[model.id].modelRotationY = Math.PI / 2;
  }
}
// TECHUVO_POLYHAVEN_EXPANSION_V2_END

export const SCENE_ASSET_LIST =
  Object.values(SCENE_ASSETS);

