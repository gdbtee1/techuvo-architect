import { describe, expect, it } from "vitest";
import { validateWallInput } from "./wallValidation";

describe("validateWallInput", () => {
  it("accepts a valid wall", () => {
    expect(
      validateWallInput(
        { x: 0, y: 0 },
        { x: 4, y: 0 },
      ).valid,
    ).toBe(true);
  });

  it("rejects a wall shorter than 0.1 meters", () => {
    expect(
      validateWallInput(
        { x: 0, y: 0 },
        { x: 0.05, y: 0 },
      ).valid,
    ).toBe(false);
  });

  it("rejects non-finite coordinates", () => {
    expect(
      validateWallInput(
        { x: Number.NaN, y: 0 },
        { x: 4, y: 0 },
      ).valid,
    ).toBe(false);
  });

  it("rejects invalid dimensions", () => {
    expect(
      validateWallInput(
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        0,
        2.7,
      ).valid,
    ).toBe(false);
  });
});
