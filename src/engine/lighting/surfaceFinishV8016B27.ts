
import type {
  SurfaceFinishV27
} from "../../types/architecture";

export const SURFACE_FINISHES_V27 = [
  {value:"original", label:"Original material"},
  {value:"matte", label:"Matte"},
  {value:"satin", label:"Satin"},
  {value:"polished", label:"Polished"},
  {value:"high-gloss", label:"High gloss"}
] as const;

const presets = {
  matte: {
    roughness:0.90,
    clearcoat:0,
    clearcoatRoughness:0.8
  },
  satin: {
    roughness:0.55,
    clearcoat:0.05,
    clearcoatRoughness:0.55
  },
  polished: {
    roughness:0.25,
    clearcoat:0.15,
    clearcoatRoughness:0.30
  },
  "high-gloss": {
    roughness:0.12,
    clearcoat:0.30,
    clearcoatRoughness:0.15
  }
} as const;

export function isSurfaceFinishV27(
  value: unknown
): value is SurfaceFinishV27 {
  return SURFACE_FINISHES_V27.some(
    item => item.value === value
  );
}

export function resolveSurfaceFinishV27(
  finish?: SurfaceFinishV27
) {
  if (!isSurfaceFinishV27(finish) ||
      finish === "original") return undefined;

  return presets[finish];
}
