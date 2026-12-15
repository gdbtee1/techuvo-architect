export type PackageId = "premium" | "deluxe";

export interface HomePackage {
  id: PackageId;
  name: string;
  tagline: string;
  minSquareFeet: number;
  maxSquareFeet: number;
  maxBedrooms: number;
  maxBathrooms: number;
  features: string[];
  upgrades: string[];
}

export const HOME_PACKAGES: Record<PackageId, HomePackage> = {
  premium: {
    id: "premium",
    name: "Premium",
    tagline: "Considered living. Beautifully designed.",
    minSquareFeet: 1500,
    maxSquareFeet: 2500,
    maxBedrooms: 4,
    maxBathrooms: 3,
    features: [
      "Curated architectural floor plans",
      "Standard interior finishes",
      "Interactive 3D visualization",
      "Personalized room configuration",
      "Optional premium upgrades",
    ],
    upgrades: [
      "Flooring",
      "Kitchen",
      "Bathrooms",
    ],
  },
  deluxe: {
    id: "deluxe",
    name: "Deluxe",
    tagline: "Extraordinary spaces. Endless possibilities.",
    minSquareFeet: 2500,
    maxSquareFeet: 4500,
    maxBedrooms: 6,
    maxBathrooms: 5,
    features: [
      "Expanded architectural floor plans",
      "Luxury interior finishes",
      "Advanced 3D customization",
      "Enhanced architectural features",
      "Premium material selections",
    ],
    upgrades: [
      "Flooring",
      "Kitchen",
      "Bathrooms",
      "Architectural Features",
      "Outdoor Living",
    ],
  },
};

export function validateHome(
  id: PackageId,
  squareFeet: number,
  bedrooms: number,
  bathrooms: number,
): string[] {
  const pkg = HOME_PACKAGES[id];
  const errors: string[] = [];

  if (
    !Number.isFinite(squareFeet) ||
    squareFeet < pkg.minSquareFeet ||
    squareFeet > pkg.maxSquareFeet
  ) {
    errors.push(
      `Square footage must be between ${pkg.minSquareFeet} and ${pkg.maxSquareFeet}.`,
    );
  }

  if (
    !Number.isInteger(bedrooms) ||
    bedrooms < 1 ||
    bedrooms > pkg.maxBedrooms
  ) {
    errors.push(`Maximum ${pkg.maxBedrooms} bedrooms.`);
  }

  if (
    !Number.isInteger(bathrooms) ||
    bathrooms < 1 ||
    bathrooms > pkg.maxBathrooms
  ) {
    errors.push(`Maximum ${pkg.maxBathrooms} bathrooms.`);
  }

  return errors;
}
