import type { FloorPlan } from '../types/architecture';

// One non-destructive handoff shared by every new project entry point.
export type TechuvoProjectCategoryV58 = 'residential' | 'agricultural' | 'luxury';
export type StorageV58 = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type ArchivedProjectV58 = {
  id: string;
  category: TechuvoProjectCategoryV58;
  archivedAt: string;
  plan: FloorPlan;
};

export const PROJECTS_V58 = 'techuvo-architect-projects-v1';
export const ACTIVE_CATEGORY_V58 = 'techuvo-architect-active-category-v1';
export const HANDOFF_V58 = 'techuvo-generated-handoff-v1';
export const ARCHIVE_V58 = 'techuvo-architect-project-library-v58';

function categoryOf(input: unknown): TechuvoProjectCategoryV58 {
  return input === 'agricultural' || input === 'luxury' ? input : 'residential';
}

function isPlan(input: unknown): input is FloorPlan {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const p = input as Partial<FloorPlan>;
  return typeof p.id === 'string' && p.id.length > 0 &&
    typeof p.name === 'string' && p.units === 'meters' &&
    Array.isArray(p.walls) && Array.isArray(p.openings) &&
    Array.isArray(p.sceneObjects) &&
    typeof p.createdAt === 'string' && typeof p.updatedAt === 'string';
}

function jsonRecord(raw: string | null, label: string): Record<string, unknown> {
  if (raw === null) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') {
    throw new Error(`${label} is invalid. Your existing project was not modified.`);
  }
  return parsed as Record<string, unknown>;
}

function readArchive(storage: StorageV58): ArchivedProjectV58[] {
  const raw = storage.getItem(ARCHIVE_V58);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.some(entry =>
    !entry || typeof entry !== 'object' || !isPlan(entry.plan) ||
    typeof entry.id !== 'string' || typeof entry.archivedAt !== 'string' ||
    !['residential', 'agricultural', 'luxury'].includes(entry.category)
  )) throw new Error('The saved-project library is invalid. Nothing has been overwritten.');
  return parsed as ArchivedProjectV58[];
}

export function createBlankProjectV58(): FloorPlan {
  const now = new Date().toISOString();
  const levelId = crypto.randomUUID();
  const walls: FloorPlan['walls'] = [];
  const openings: FloorPlan['openings'] = [];
  const sceneObjects: FloorPlan['sceneObjects'] = [];
  return {
    id: crypto.randomUUID(),
    name: 'Untitled Property',
    units: 'meters',
    walls, openings, sceneObjects,
    spaces: [],
    levels: [{
      id: levelId,
      name: 'Ground Floor',
      index: 0,
      elevation: 0,
      height: 2.8,
      walls, openings, sceneObjects,
      spaces: [],
    }],
    activeLevelId: levelId,
    // A previous project's global blueprint must never bleed into a new project.
    blueprintOptOutV58: true,
    createdAt: now,
    updatedAt: now,
  };
}

// Preview or restore project records without losing the active category's design.
export function listSavedProjectsV58(storage: StorageV58, currentPlan?: FloorPlan): ArchivedProjectV58[] {
  const library = readArchive(storage);
  const stored = jsonRecord(storage.getItem(PROJECTS_V58), 'Workspace storage');
  const records = new Map<string, ArchivedProjectV58>();
  for (const item of library) records.set(item.id, item);
  for (const category of ['residential', 'agricultural', 'luxury'] as const) {
    const plan = stored[category];
    if (isPlan(plan)) records.set(plan.id, {
      id: plan.id, plan, category, archivedAt: plan.updatedAt || plan.createdAt,
    });
  }
  if (currentPlan && isPlan(currentPlan)) {
    records.set(currentPlan.id, {
      id: currentPlan.id,
      plan: currentPlan,
      category: categoryOf(storage.getItem(ACTIVE_CATEGORY_V58)),
      archivedAt: currentPlan.updatedAt || currentPlan.createdAt,
    });
  }
  return [...records.values()].sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
}

export function saveAndHandoffProjectV58(args: {
  local: StorageV58;
  session: StorageV58;
  currentPlan: FloorPlan;
  nextPlan: FloorPlan;
  category: TechuvoProjectCategoryV58;
}): void {
  const { local, session, currentPlan, nextPlan, category } = args;
  if (!isPlan(currentPlan) || !isPlan(nextPlan) || !nextPlan.id ||
      currentPlan.id === nextPlan.id && currentPlan !== nextPlan) {
    throw new Error('Cannot switch: invalid or ambiguous architectural project.');
  }
  const previousCategory = categoryOf(local.getItem(ACTIVE_CATEGORY_V58));
  const projects = jsonRecord(local.getItem(PROJECTS_V58), 'Workspace storage');
  const library = readArchive(local);
  const savedAt = new Date().toISOString();
  const byId = new Map(library.map(item => [item.id, item]));

  function preserve(plan: unknown, originalCategory: TechuvoProjectCategoryV58) {
    if (!isPlan(plan) || plan.id === nextPlan.id) return;
    byId.set(plan.id, { id: plan.id, plan, category: originalCategory, archivedAt: savedAt });
  }
  // Protect the in-memory version (which may be newer than the debounce save).
  preserve(currentPlan, previousCategory);
  // Protect the target category's other project before overwriting its slot.
  preserve(projects[category], category);
  const nextLibrary = [...byId.values()].sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
  const nextProjects = { ...projects, [category]: nextPlan };

  const writes: { store: StorageV58; key: string; value: string }[] = [
    { store: local, key: ARCHIVE_V58, value: JSON.stringify(nextLibrary) },
    { store: local, key: PROJECTS_V58, value: JSON.stringify(nextProjects) },
    { store: local, key: ACTIVE_CATEGORY_V58, value: category },
    { store: session, key: HANDOFF_V58, value: nextPlan.id },
  ];
  const touched: { store: StorageV58; key: string; previous: string | null }[] = [];
  try {
    for (const item of writes) {
      const previous = item.store.getItem(item.key);
      item.store.setItem(item.key, item.value);
      touched.push({ store: item.store, key: item.key, previous });
    }
  } catch (error) {
    let rollbackError: unknown;
    for (const item of touched.reverse()) {
      try {
        if (item.previous === null) item.store.removeItem(item.key);
        else item.store.setItem(item.key, item.previous);
      } catch (failure) { rollbackError = failure; }
    }
    if (rollbackError) {
      throw new Error('Project switch cancelled, but browser storage rollback failed. Export your project before trying again.');
    }
    throw new Error(`Project was not changed because saving failed: ${String(error)}`);
  }
}
