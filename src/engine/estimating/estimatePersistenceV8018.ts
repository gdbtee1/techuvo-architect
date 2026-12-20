import {normalizeTierV19,type FinishTierV19} from "./tierPricingV8019";
// TECHUVO_ESTIMATE_PERSISTENCE_V8018

import type {
  EstimateLineV17,
  EstimateUnitV17,
  PriceInputV17
} from "./constructionEstimateV8017";

export type SavedEstimateV18 = {
  version: 1;
  tier?: FinishTierV19;
  wasteOverride?: string;
  budget?: string;
  prices: Record<string, PriceInputV17>;
  manualLines: EstimateLineV17[];
  tax: string;
  markup: string;
  contingency: string;
};

export function emptyEstimateV18(): SavedEstimateV18 {
  return {
    version: 1,
    tier: "standard",
    wasteOverride: "",
    budget: "",
    prices: {},
    manualLines: [],
    tax: "0",
    markup: "0",
    contingency: "0"
  };
}

export function estimateStorageKeyV18(planId: string) {
  return `techuvo:estimate:v18:${planId}`;
}

function validTextNumber(value: unknown, fallback = "") {
  if (typeof value !== "string") return fallback;
  if (!value.trim()) return "";
  if (value.length > 30) return fallback;

  const number = Number(value);

  return Number.isFinite(number) &&
    number >= 0 &&
    number <= 1e9
      ? value
      : fallback;
}

function record(value: unknown): Record<string,unknown> {
  return value &&
    typeof value === "object" &&
    !Array.isArray(value)
      ? value as Record<string,unknown>
      : {};
}

export function normalizeEstimateV18(
  value: unknown
): SavedEstimateV18 {

  const raw = record(value);

  if (raw.version !== 1) return emptyEstimateV18();

  const prices = Object.fromEntries(
    Object.entries(record(raw.prices))
      .slice(0,10000)
      .filter(([key]) =>
        key.length <= 1000 &&
        !["__proto__","constructor","prototype"].includes(key)
      )
      .map(([key,value]) => {
        const item = record(value);

        const price: PriceInputV17 = {
          mode: item.mode === "separate"
            ? "separate"
            : "installed",

          installed: validTextNumber(item.installed),
          material: validTextNumber(item.material),
          labor: validTextNumber(item.labor),
          waste: validTextNumber(item.waste,"0"),
          ...(item.automaticRateV19===true?{automaticRateV19:true}:{}),
          ...(item.automaticWasteV19===true?{automaticWasteV19:true}:{})
        };

        return [key,price];
      })
  );

  const allowedUnits: EstimateUnitV17[] = [
    "ft²","each","ft","lot"
  ];

  const manualLines: EstimateLineV17[] = [];
  const used = new Set<string>();

  if (Array.isArray(raw.manualLines)) {

    for (const value of raw.manualLines.slice(0,2000)) {
      const item = record(value);

      if (
        typeof item.key !== "string" ||
        !item.key.startsWith("manual:") ||
        item.key.length > 200 ||
        used.has(item.key) ||
        typeof item.name !== "string" ||
        !item.name.trim() ||
        typeof item.quantity !== "number" ||
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0 ||
        item.quantity > 1e9 ||
        !allowedUnits.includes(item.unit as EstimateUnitV17)
      ) continue;

      used.add(item.key);

      manualLines.push({
        key: item.key,
        category: "custom",
        name: item.name.slice(0,200),
        quantity: item.quantity,
        unit: item.unit as EstimateUnitV17,
        rate: null
      });
    }
  }

  return {
    version: 1,
    tier: normalizeTierV19(raw.tier),
    wasteOverride: Number(raw.wasteOverride)<=1000 ? validTextNumber(raw.wasteOverride) : "",
    budget: validTextNumber(raw.budget),
    prices,
    manualLines,
    tax: validTextNumber(raw.tax,"0"),
    markup: validTextNumber(raw.markup,"0"),
    contingency: validTextNumber(raw.contingency,"0")
  };
}

export function readEstimateV18(
  planId: string
): SavedEstimateV18 {

  try {
    if (typeof window === "undefined") {
      return emptyEstimateV18();
    }

    const saved = window.localStorage.getItem(
      estimateStorageKeyV18(planId)
    );

    return saved
      ? normalizeEstimateV18(JSON.parse(saved))
      : emptyEstimateV18();

  } catch {
    return emptyEstimateV18();
  }
}

export function writeEstimateV18(
  planId: string,
  estimate: SavedEstimateV18
): boolean {

  try {
    window.localStorage.setItem(
      estimateStorageKeyV18(planId),
      JSON.stringify(estimate)
    );

    window.dispatchEvent(new CustomEvent("techuvo:estimate-saved-v8019",{detail:{planId}}));
    return true;

  } catch {
    return false;
  }
}
