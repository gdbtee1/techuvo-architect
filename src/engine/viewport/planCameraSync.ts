// TECHUVO_PLAN_CAMERA_SYNC_V1
// Ephemeral viewport state only. Never writes camera motion to the architectural plan.
export type PlanCameraPose = Readonly<{
  x: number;
  y: number;
  z: number;
  forwardX: number;
  forwardZ: number;
  topDown: boolean;
}>;

let currentPose: PlanCameraPose | null = null;
const subscribers = new Set<() => void>();

export function getPlanCameraPose(): PlanCameraPose | null {
  return currentPose;
}

export function subscribePlanCameraPose(callback: () => void): () => void {
  subscribers.add(callback);
  return () => { subscribers.delete(callback); };
}

export function publishPlanCameraPose(pose: PlanCameraPose | null): void {
  currentPose = pose;
  for (const callback of subscribers) callback();
}
