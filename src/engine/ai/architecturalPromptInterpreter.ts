// TECHUVO ARCHITECTURAL PROMPT INTERPRETER V1
// Deterministic interpretation layer.
// Future AI models can produce the same structured specification.

export type ArchitecturalStyle =
  | "modern"
  | "contemporary"
  | "traditional"
  | "farmhouse"
  | "mediterranean"
  | "colonial"
  | "unspecified";

export type StaircaseStyle =
  | "straight"
  | "l-shaped"
  | "u-shaped"
  | "spiral"
  | "double"
  | "unspecified";

export interface ArchitecturalSpecification {
  originalPrompt: string;
  buildingType: "residential";
  tier: "premium" | "deluxe";
  style: ArchitecturalStyle;
  floors: number;
  bedrooms: number;
  bathrooms: number;
  squareFeet: number;
  garageSpaces: number;
  staircase: StaircaseStyle;
  features: string[];
  warnings: string[];
}

function extractNumber(
  text: string,
  expression: RegExp,
  fallback: number
): number {
  const match = text.match(expression);
  if (!match) return fallback;

  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) ? value : fallback;
}

export function interpretArchitecturalPrompt(
  prompt: string
): ArchitecturalSpecification {
  const text = prompt.trim().toLowerCase();

  if (!text) {
    throw new Error("Please describe the building you want to create.");
  }

  const tier =
    /\b(luxury|mansion|estate|grand|deluxe)\b/.test(text)
      ? "deluxe"
      : "premium";

  let style: ArchitecturalStyle = "unspecified";

  if (/\bmodern\b/.test(text)) style = "modern";
  else if (/\bcontemporary\b/.test(text)) style = "contemporary";
  else if (/\b(farmhouse|farm house)\b/.test(text)) style = "farmhouse";
  else if (/\b(mediterranean|spanish)\b/.test(text)) style = "mediterranean";
  else if (/\bcolonial\b/.test(text)) style = "colonial";
  else if (/\btraditional\b/.test(text)) style = "traditional";

  let floors = extractNumber(
    text,
    /\b(\d+)\s*(?:stories|story|storeys|storey|floors|levels)\b/,
    1
  );

  if (/\b(two.story|two.storey|two.level|two.floor)\b/.test(text)) {
    floors = 2;
  } else if (/\b(three.story|three.storey|three.level|three.floor)\b/.test(text)) {
    floors = 3;
  } else if (/\b(single.story|single.storey|one.story|one.floor)\b/.test(text)) {
    floors = 1;
  }

  const bedrooms = extractNumber(
    text,
    /\b(\d+)\s*(?:bedrooms?|beds?)\b/,
    tier === "deluxe" ? 5 : 3
  );

  const bathrooms = extractNumber(
    text,
    /\b(\d+)\s*(?:bathrooms?|baths?)\b/,
    tier === "deluxe" ? 4 : 2
  );

  const squareFeet = extractNumber(
    text,
    /\b([\d,]+)\s*(?:square\s*feet|sq\.?\s*ft\.?|sqft)\b/,
    tier === "deluxe" ? 3500 : 2200
  );

  let garageSpaces = extractNumber(
    text,
    /\b(\d+)\s*(?:car|vehicle)\s*garage\b/,
    0
  );

  if (garageSpaces === 0 && /\bgarage\b/.test(text)) {
    garageSpaces = /\b(double|two.car)\s*garage\b/.test(text) ? 2 : 1;
  }

  let staircase: StaircaseStyle = "unspecified";

  if (/\b(double|twin|dual|bifurcated)\s*(?:grand\s*)?stair/.test(text)) {
    staircase = "double";
  } else if (/\bspiral\s*stair/.test(text)) {
    staircase = "spiral";
  } else if (/\bu.shaped\s*stair/.test(text)) {
    staircase = "u-shaped";
  } else if (/\bl.shaped\s*stair/.test(text)) {
    staircase = "l-shaped";
  } else if (/\bstraight\s*stair/.test(text)) {
    staircase = "straight";
  }

  const features: string[] = [];

  const featurePatterns: Array<[RegExp, string]> = [
    [/\b(open.concept|open.plan)\b/, "open-concept"],
    [/\b(grand foyer|grand entrance)\b/, "grand-foyer"],
    [/\b(home office|study)\b/, "home-office"],
    [/\b(home theater|cinema)\b/, "home-theater"],
    [/\b(pool|swimming pool)\b/, "pool"],
    [/\b(balcony|balconies)\b/, "balcony"],
    [/\b(walk.in closet)\b/, "walk-in-closet"],
    [/\b(pantry)\b/, "pantry"],
    [/\b(library)\b/, "library"],
    [/\b(gym|fitness room)\b/, "gym"],
    [/\b(guest suite)\b/, "guest-suite"],
  ];

  for (const [pattern, feature] of featurePatterns) {
    if (pattern.test(text)) features.push(feature);
  }

  const warnings: string[] = [];

  if (floors < 1 || floors > 3) {
    warnings.push("The initial multi-level generator will support 1–3 floors.");
  }

  if (squareFeet > 4500) {
    warnings.push(
      "The current procedural generator supports up to 4,500 square feet. Larger designs require the next generation engine."
    );
  }

  if (staircase === "double") {
    warnings.push(
      "Grand double staircases are recognized but not yet generated automatically."
    );
  }

  if (floors > 1) {
    warnings.push(
      "Multi-story requirements are recognized but not yet supported by the text-to-CAD generator."
    );
  }

  return {
    originalPrompt: prompt,
    buildingType: "residential",
    tier,
    style,
    floors,
    bedrooms,
    bathrooms,
    squareFeet,
    garageSpaces,
    staircase,
    features,
    warnings,
  };
}
