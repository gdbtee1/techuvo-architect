import { afterEach, describe, expect, it } from "vitest";
import {
  getPlanCameraPose, publishPlanCameraPose, subscribePlanCameraPose,
} from "./planCameraSync";

afterEach(() => publishPlanCameraPose(null));

describe("temporary plan camera state", () => {
  it("publishes a 3D camera position in floor-plan world coordinates", () => {
    let calls = 0;
    const off = subscribePlanCameraPose(() => { calls += 1; });
    const pose = { x: 7, y: 1.7, z: 9, forwardX: 0, forwardZ: -1, topDown: false };
    publishPlanCameraPose(pose);
    expect(getPlanCameraPose()).toEqual(pose);
    expect(calls).toBe(1);
    off();
    publishPlanCameraPose(null);
    expect(calls).toBe(1);
  });
  it("clears the marker when the 3D viewport unmounts", () => {
    publishPlanCameraPose({ x: 1, y: 2, z: 3, forwardX: 1, forwardZ: 0, topDown: false });
    publishPlanCameraPose(null);
    expect(getPlanCameraPose()).toBeNull();
  });
});
