/** V73Q2 — non-persistent 3D slab edit session.
 * This does not own floor geometry. V73Q1 store commits through the existing
 * validated updateManualFloorBoundaryV73Q transaction only on Apply.
 */
import type {FloorPlan, Point2D} from '../../types/architecture';

export type SlabBoundaryDraft3DV73Q2 = Readonly<{
  planId: string;
  levelId: string;
  id: string;
  name: string;
  original: Point2D[];
  points: Point2D[];
  vertexIndex: number;
}>;

export function startSlabDraft3DV73Q2(plan: FloorPlan, id: string): SlabBoundaryDraft3DV73Q2 | null {
  const space = plan.spaces?.find(s => s.id === id && id.startsWith('manual-slab-') && s.source === 'manual');
  if (!space || space.boundary.length < 3 || !plan.activeLevelId) return null;
  return {
    planId: plan.id, levelId: plan.activeLevelId, id, name: space.name,
    original: space.boundary.map(p => ({...p})),
    points: space.boundary.map(p => ({...p})), vertexIndex: 0,
  };
}

export function sameSlabBoundaryV73Q2(a: readonly Point2D[], b: readonly Point2D[]): boolean {
  return a.length === b.length && a.every((p,i) =>
    Number.isFinite(p.x) && Number.isFinite(p.y) &&
    Math.abs(p.x-b[i].x) < 1e-8 && Math.abs(p.y-b[i].y) < 1e-8);
}

/** Fail closed if selection, project, level or slab boundary changed since preview started. */
export function staleSlabDraft3DV73Q2(
  plan: FloorPlan, selectedSpaceId: string | null, draft: SlabBoundaryDraft3DV73Q2,
): string | null {
  if (plan.id !== draft.planId) return 'The project changed. Cancel this preview.';
  if (plan.activeLevelId !== draft.levelId) return 'The building level changed. Cancel this preview.';
  if (selectedSpaceId !== draft.id) return 'Select the original slab again, or Cancel this preview.';
  const original = plan.spaces?.find(s => s.id === draft.id && s.source === 'manual');
  if (!original || !sameSlabBoundaryV73Q2(original.boundary, draft.original))
    return 'The slab changed since you started. Cancel and reopen the editor.';
  return null;
}

/** Mouse projection returns plan coordinates, never 3D elevation. Snap to 5cm. */
export function snapSlabDragPointV73Q2(point: Point2D, step = 0.05): Point2D {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return {x:0,y:0};
  // Normalize IEEE-754 multiplication noise (e.g. 23 * 0.05 is
  // 1.1500000000000001) while retaining sub-centimeter precision. This is
  // only a coordinate normalization, not a change to the snapping grid.
  const snap = (value: number) => Number((Math.round(value / step) * step).toFixed(12));
  return {x: snap(point.x), y: snap(point.y)};
}
