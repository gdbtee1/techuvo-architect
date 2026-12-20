import { describe, it, expect } from "vitest";
import * as THREE from "three";

import {
  upwardSurfaceAreaV68,
  roofMaterialIdV68
} from "./additionalSurfacesV8016B68";

import {
  materialRateV66
} from "./materialPricingV8016B66";

import type { FloorPlan } from "../../types/architecture";

describe("B68 roof and exterior quantity engine", () => {

  it("counts only the top of a closed flat roof", () => {
    const geometry = new THREE.BoxGeometry(10, 0.18, 8);

    expect(
      upwardSurfaceAreaV68(geometry)
    ).toBeCloseTo(80, 5);

    geometry.dispose();
  });

  it("measures actual sloped surface area", () => {
    const geometry = new THREE.PlaneGeometry(10, 8);

    geometry.rotateX(-Math.PI / 4);

    expect(
      upwardSurfaceAreaV68(geometry)
    ).toBeCloseTo(80, 5);

    geometry.dispose();
  });

  it("excludes downward-facing surfaces", () => {
    const geometry = new THREE.PlaneGeometry(10, 8);

    geometry.rotateX(Math.PI / 2);

    expect(
      upwardSurfaceAreaV68(geometry)
    ).toBeCloseTo(0, 5);

    geometry.dispose();
  });

  it("prices roof materials independently", () => {
    expect(
      materialRateV66("roof:metal-black", "roof")?.rate
    ).toBe(10.5);

    expect(
      materialRateV66("roof:slate-dark", "roof")?.rate
    ).toBe(20);
  });

  it("does not assign pitched roofing pricing to flat roofs", () => {
    const plan = {
      roof: {
        style: "flat",
        finish: "shingle-charcoal"
      }
    } as FloorPlan;

    expect(roofMaterialIdV68(plan)).toBe("roof:flat-system");

    expect(
      materialRateV66("roof:flat-system", "roof")
    ).toBeNull();
  });

  it("does not guess unknown wood decking prices", () => {
    expect(
      materialRateV66("exterior:wood", "exterior")
    ).toBeNull();
  });

});
