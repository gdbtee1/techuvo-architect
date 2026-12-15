import type { StarterLayoutId } from "./starterLayouts";
import type { PackageId } from "./homePackages";

export type PackageDesign = {
  layoutId: StarterLayoutId;
  supportedPackages: PackageId[];
  status: "concept" | "validated";
};

export const PACKAGE_DESIGNS: PackageDesign[] = [
  {
    layoutId: "compact",
    supportedPackages: [],
    status: "concept",
  },
  {
    layoutId: "family",
    supportedPackages: ["premium"],
    status: "concept",
  },
  {
    layoutId: "estate",
    supportedPackages: ["deluxe"],
    status: "concept",
  },
];

export function getDesignCompatibility(
  layoutId: StarterLayoutId,
  packageId: PackageId,
) {
  const design = PACKAGE_DESIGNS.find(
    (item) => item.layoutId === layoutId,
  );

  return {
    compatible: design?.supportedPackages.includes(packageId) ?? false,
    status: design?.status ?? "concept",
  };
}
