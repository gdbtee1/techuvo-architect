// TECHUVO_EXTENDED_PRICING_V8016B68
import { ROOF_PBR_FINISHES } from "../../data/roofPbrFinishes";
import { CEILING_FINISHES_V44 } from "../geometry/buildingSurfaceFinishesV44";
// TECHUVO_MATERIAL_PRICING_V8016B66
import { WALL_FINISHES, FLOOR_FINISHES } from "../../data/architecturalMaterials";
import library from "../../data/techuvoMaterialLibrary.json";
import installed from "../../data/installedPbrMaterials.json";

export type SurfaceV66 =
  | "floor"
  | "wall"
  | "roof"
  | "ceiling"
  | "exterior";

export type MaterialRateV66 = {
  rate: number;
  description: string;
  source: string;
};

export const SQFT_PER_M2_V66 = 10.7639104167;

const hardwood = {
  rate: 7.80,
  description: "Solid hardwood installation benchmark",
  source: "https://www.homedepot.com/services/c/cost-install-hardwood-floors/0bea4470c"
};

const tile = {
  rate: 9.87,
  description: "Ceramic tile, setting materials and installation",
  source: "https://www.homedepot.com/services/c/cost-install-tile/146501ef0"
};

const stone = {
  rate: 25,
  description: "Natural stone tile planning allowance",
  source: "https://www.homedepot.com/c/ah/how-to-bid-on-a-tile-floor-job/9ba683603be9fa5395fab901c8ce962a"
};

const plaster = {
  rate: 4,
  description: "Plaster wall finish planning allowance",
  source: "https://www.angi.com/articles/how-much-does-it-cost-install-wall.htm"
};

const panel = {
  rate: 14,
  description: "Wood paneling planning allowance",
  source: "https://www.angi.com/articles/cost-to-panel-wall.htm"
};

const brick = {
  rate: 12,
  description: "Thin brick veneer installation allowance",
  source: "https://www.angi.com/articles/how-much-does-brick-veneer-cost.htm"
};

const concretePolish = {
  rate: 5.50,
  description: "Polishing an existing concrete floor",
  source: "https://www.angi.com/articles/cost-to-polish-concrete-floors.htm"
};

const roofingSource =
  "https://homeguide.com/costs/roof-replacement-cost";

const roofRate = (
  rate: number,
  description: string
): MaterialRateV66 => ({
  rate,
  description,
  source: roofingSource
});

const shingle = roofRate(4.50,
  "Asphalt roofing replacement benchmark");

const metal = roofRate(10.50,
  "Metal roofing installation planning benchmark");

const clay = roofRate(16,
  "Tile roofing installation planning benchmark");

const slate = roofRate(20,
  "Natural slate roofing planning benchmark");

const ceilingPaint: MaterialRateV66 = {
  rate: 1.50,
  description: "Painting existing ceiling only",
  source: "https://homeguide.com/costs/cost-to-paint-a-ceiling"
};

const rates: Record<string, MaterialRateV66> = {

  "roof:roof:shingle-charcoal": shingle,
  "roof:roof:shingle-weathered": shingle,

  "roof:roof:metal-black": metal,
  "roof:roof:metal-bronze": metal,
  "roof:roof:metal-profile": metal,

  "roof:roof:slate-dark": slate,
  "roof:roof:slate-gray": slate,
  "roof:roof:slate-red": slate,

  "roof:roof:clay-terracotta": clay,
  "roof:roof:clay-tile": clay,
  "roof:roof:clay-weathered": clay,
  "roof:roof:ceramic": clay,

  "ceiling:ceiling:paint-white": ceilingPaint,
  "ceiling:ceiling:paint-warm": ceilingPaint,

  "exterior:exterior:concrete": {
    rate: 5.31,
    description: "Detroit ground-level concrete patio benchmark",
    source: "https://patios.promatcher.com/cost/detroit-mi-patios-costs-prices.aspx"
  },

  "exterior:exterior:stone-pavers": {
    rate: 25,
    description: "Natural stone patio paving benchmark",
    source: "https://homeguide.com/costs/stone-patio-cost"
  },

  "floor:oak-natural": hardwood,
  "floor:oak-dark": hardwood,
  "floor:ceramic-tile": tile,
  "floor:marble-white": stone,
  "floor:stone-travertine": stone,
  "floor:concrete-polished": concretePolish,

  "wall:plaster-white": plaster,
  "wall:plaster-warm": plaster,
  "wall:oak-panel": panel,
  "wall:walnut-panel": panel,
  "wall:brick-red": brick
};

export const materialCatalogV66 = Array.from(
  new Map(
    [
      ...ROOF_PBR_FINISHES.map(m => ({
        id: `roof:${m.id}`,
        name: m.name
      })),

      ...[
        ["shingle-charcoal", "Charcoal asphalt shingles"],
        ["shingle-weathered", "Weathered asphalt shingles"],
        ["metal-black", "Black metal roofing"],
        ["metal-bronze", "Bronze metal roofing"],
        ["clay-terracotta", "Terracotta roofing"],
        ["flat-system", "Flat roof waterproofing system"]
      ].map(([id,name]) => ({
        id: `roof:${id}`,
        name
      })),

      ...CEILING_FINISHES_V44.map(m => ({
        id: `ceiling:${m.id}`,
        name: m.label
      })),

      ...[
        ["wood", "Exterior timber decking"],
        ["concrete", "Concrete patio"],
        ["stone-pavers", "Natural stone pavers"],
        ["gravel", "Gravel surface"],
        ["asphalt","Asphalt surface"],["brick-pavers","Brick pavers"],
        ...["driveway","walkway"].flatMap(kind=>["concrete","asphalt","gravel","brick-pavers","stone-pavers"].map(finish=>[kind+"-"+finish,kind[0].toUpperCase()+kind.slice(1)+" · "+finish.replaceAll("-"," ")]))
      ].map(([id,name]) => ({
        id: `exterior:${id}`,
        name
      })),

      ...WALL_FINISHES,
      ...FLOOR_FINISHES,
      ...library.map(m => ({
        id: `library:${m.id}`,
        name: m.name
      })),
      ...installed.map(m => ({
        id: `library:${m.id}`,
        name: m.name
      }))
    ].map(m => [String(m.id), {
      id: String(m.id),
      name: m.name
    }])
  ).values()
).sort((a,b) => a.name.localeCompare(b.name));

export function materialNameV66(id: string): string {
  return materialCatalogV66.find(m => m.id === id)?.name
    ?? id.replace(/^library:/, "").replaceAll("_", " ");
}

export function materialRateV66(
  id: string,
  surface: SurfaceV66
): MaterialRateV66 | null {

  const specific = rates[`${surface}:${id}`];
  if (specific) return specific;

  const name = `${id} ${materialNameV66(id)}`.toLowerCase();

  // Library textures receive category benchmarks only.
  // Ambiguous materials remain explicitly unpriced.

  if (surface === "floor") {
    if (/ceramic/.test(name)) return tile;
    if (/marble|travertine/.test(name)) return stone;

    if (
      /oak/.test(name) &&
      /floor|plank|parquet/.test(name)
    ) return hardwood;
  }

  if (surface === "wall") {
    if (/plaster/.test(name)) return plaster;
    if (/brick/.test(name)) return brick;

    if (
      /oak|walnut/.test(name) &&
      /panel|cladding/.test(name)
    ) return panel;
  }

  return null;
}

export function estimateAmountV66(
  quantity: number,
  rate: number | null
): number | null {
  if (
    rate === null ||
    !Number.isFinite(rate) ||
    !Number.isFinite(quantity) ||
    rate < 0 ||
    quantity < 0
  ) return null;

  return quantity * rate;
}
