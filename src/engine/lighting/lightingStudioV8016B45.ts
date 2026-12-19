export type LightingPresetV45 =
  "natural" | "warm" | "diffuse" | "cinematic" | "custom";

export type DaylightModeV45 = "off" | "window" | "area";

export type LightingStudioV45 = {
  preset: LightingPresetV45;
  neutral: boolean;
  diffuseFill: number;
  roomPower: number;
  balancedRoomColor: boolean;
  daylightMode: DaylightModeV45;
  daylightPower: number;
  roomOnly: boolean;
  sunPower: number;
  exposureScale: number;
};

function bounded(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
}

export const PRESETS_V45: Record<
  Exclude<LightingPresetV45,"custom">,
  LightingStudioV45
> = {
  natural: {
    preset:"natural", neutral:true,
    diffuseFill:.55, roomPower:.10,
    balancedRoomColor:true,
    daylightMode:"area", daylightPower:1.5,
    roomOnly:true, sunPower:1, exposureScale:1
  },
  warm: {
    preset:"warm", neutral:false,
    diffuseFill:.35, roomPower:.15,
    balancedRoomColor:true,
    daylightMode:"area", daylightPower:1.25,
    roomOnly:true, sunPower:.95, exposureScale:1
  },
  diffuse: {
    preset:"diffuse", neutral:true,
    diffuseFill:.75, roomPower:.12,
    balancedRoomColor:true,
    daylightMode:"area", daylightPower:.9,
    roomOnly:true, sunPower:.8, exposureScale:1.02
  },
  cinematic: {
    preset:"cinematic", neutral:true,
    diffuseFill:.20, roomPower:.12,
    balancedRoomColor:true,
    daylightMode:"area", daylightPower:1.65,
    roomOnly:true, sunPower:1, exposureScale:.92
  }
};

export function normalizeLightingStudioV45(
  input: unknown
): LightingStudioV45 | undefined {

  if (!input || typeof input !== "object") return undefined;

  const v = input as Partial<LightingStudioV45>;

  const preset =
    v.preset === "natural" ||
    v.preset === "warm" ||
    v.preset === "diffuse" ||
    v.preset === "cinematic"
      ? v.preset : "custom";

  return {
    preset,
    neutral:v.neutral !== false,
    diffuseFill:bounded(v.diffuseFill,0,2,.55),
    roomPower:bounded(v.roomPower,0,2,.1),
    balancedRoomColor:v.balancedRoomColor !== false,
    daylightMode:v.daylightMode === "window" ||
      v.daylightMode === "area" ? v.daylightMode : "off",
    daylightPower:bounded(v.daylightPower,0,3,1),
    roomOnly:v.roomOnly !== false,
    sunPower:bounded(v.sunPower,0,2,1),
    exposureScale:bounded(v.exposureScale,.6,1.5,1)
  };
}

export function resolveLightingStudioV45(
  saved: unknown,
  search = typeof window !== "undefined" ? window.location.search : ""
): LightingStudioV45 {

  const settings = normalizeLightingStudioV45(saved);

  if (settings) return settings;

  // No saved override: preserve the established URL controls.
  const p = new URLSearchParams(search);

  // TECHUVO_PRODUCTION_LIGHTING_DEFAULTS_V47
  // Saved project settings still take priority.
  // Explicit diagnostic URLs retain their original behavior.

  const explicitAudit = [
    "lightingAudit",
    "interiorLighting",
    "diffuseFill",
    "roomLightAudit",
    "roomPower",
    "daylightAudit",
    "daylightPower",
    "daylightIsolation"
  ].some(key => p.has(key));

  if (!explicitAudit) {
    return {...PRESETS_V45.natural};
  }

  const mode = p.get("daylightAudit");
  const balanced = p.get("roomLightAudit") === "balanced";

  return {
    preset:"custom",
    neutral:p.get("lightingAudit") === "neutral",

    diffuseFill:p.get("interiorLighting") === "diffuse"
      ? bounded(Number(p.get("diffuseFill") ?? ".65"),0,2,.65)
      : 0,

    roomPower:balanced
      ? bounded(Number(p.get("roomPower") ?? ".35"),0,2,.35)
      : 1,

    balancedRoomColor:balanced,

    daylightMode:mode === "area" || mode === "window"
      ? mode : "off",

    daylightPower:bounded(Number(p.get("daylightPower") ?? "1"),0,3,1),
    roomOnly:p.get("daylightIsolation") === "room",

    sunPower:1,
    exposureScale:1
  };
}
