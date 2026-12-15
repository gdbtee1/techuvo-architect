
// TECHUVO_WALL_SNAP_V1
// Conservative endpoint snapping. Coordinates are in meters.
export function snapReconstructedWalls<
  T extends {
    start: { x: number; y: number };
    end: { x: number; y: number };
  }
>(walls: T[], tolerance = 0.15): T[] {
  const points = walls.flatMap(wall => [wall.start, wall.end]);
  const parent = points.map((_, index) => index);

  function find(index: number): number {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  }

  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (
        Math.hypot(
          points[i].x - points[j].x,
          points[i].y - points[j].y
        ) <= tolerance
      ) {
        const a = find(i);
        const b = find(j);
        if (a !== b) parent[b] = a;
      }
    }
  }

  const groups = new Map<number, { x: number; y: number; count: number }>();

  points.forEach((point, index) => {
    const root = find(index);
    const group = groups.get(root) ?? { x: 0, y: 0, count: 0 };
    group.x += point.x;
    group.y += point.y;
    group.count++;
    groups.set(root, group);
  });

  const centers = new Map<number, { x: number; y: number }>();

  groups.forEach((group, root) => {
    centers.set(root, {
      x: group.x / group.count,
      y: group.y / group.count,
    });
  });

  const seen = new Set<string>();

  return walls.flatMap((wall, index) => {
    const start = centers.get(find(index * 2))!;
    const end = centers.get(find(index * 2 + 1))!;

    if (Math.hypot(end.x - start.x, end.y - start.y) < 0.05) {
      return [];
    }

    const a = `${start.x.toFixed(3)},${start.y.toFixed(3)}`;
    const b = `${end.x.toFixed(3)},${end.y.toFixed(3)}`;
    const key = [a, b].sort().join("|");

    if (seen.has(key)) return [];
    seen.add(key);

    return [{ ...wall, start, end }];
  });
}
