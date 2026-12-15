import type { Point2D, Wall } from "../../types/architecture";

export function wallPoint(wall: Wall, t: number): Point2D {
  const u = 1 - t;
  const c = wall.curveControl;
  if (!c) return { x: wall.start.x * u + wall.end.x * t, y: wall.start.y * u + wall.end.y * t };
  return { x: u*u*wall.start.x + 2*u*t*c.x + t*t*wall.end.x,
    y: u*u*wall.start.y + 2*u*t*c.y + t*t*wall.end.y };
}

export function wallSamples(wall: Wall): Point2D[] {
  const chord = Math.hypot(wall.end.x-wall.start.x, wall.end.y-wall.start.y);
  const deviation = wall.curveControl ? Math.hypot(wall.curveControl.x-(wall.start.x+wall.end.x)/2,wall.curveControl.y-(wall.start.y+wall.end.y)/2) : 0;
  const n = wall.curveControl ? Math.min(96,Math.max(12,Math.ceil((chord+deviation*2)*5))) : 1;
  return Array.from({length:n+1},(_,i)=>wallPoint(wall,i/n));
}

// TECHUVO_CURVED_OPENINGS_V1
// Opening offsets are measured along the sampled wall arc in metres.

export type WallArcSegment = {
  start: Point2D;
  end: Point2D;
  from: number;
  to: number;
  length: number;
};

export function wallArcSegments(wall: Wall): WallArcSegment[] {
  const samples = wallSamples(wall);
  const result: WallArcSegment[] = [];
  let distance = 0;

  for (let i = 1; i < samples.length; i++) {
    const start = samples[i - 1];
    const end = samples[i];
    const length = Math.hypot(end.x - start.x, end.y - start.y);

    if (length < 1e-8) continue;

    result.push({
      start,
      end,
      from: distance,
      to: distance + length,
      length
    });

    distance += length;
  }

  return result;
}

export function wallArcLength(wall: Wall): number {
  const segments = wallArcSegments(wall);
  return segments.length ? segments[segments.length - 1].to : 0;
}

export function wallArcPosition(wall: Wall, offset: number) {
  const segments = wallArcSegments(wall);
  if (!segments.length) {
    return {
      point: wall.start,
      angle: 0,
      offset: 0
    };
  }

  const total = segments[segments.length - 1].to;
  const distance = Math.max(0, Math.min(total, offset));
  const segment =
    segments.find(s => distance <= s.to) ?? segments[segments.length - 1];

  const t = Math.max(
    0,
    Math.min(1, (distance - segment.from) / segment.length)
  );

  return {
    point: {
      x: segment.start.x + (segment.end.x - segment.start.x) * t,
      y: segment.start.y + (segment.end.y - segment.start.y) * t
    },
    angle: Math.atan2(
      segment.end.y - segment.start.y,
      segment.end.x - segment.start.x
    ),
    offset: distance
  };
}

export function nearestWallArcOffset(
  wall: Wall,
  point: Point2D
): number {
  let nearest = 0;
  let bestDistance = Infinity;

  for (const segment of wallArcSegments(wall)) {
    const dx = segment.end.x - segment.start.x;
    const dy = segment.end.y - segment.start.y;

    const t = Math.max(
      0,
      Math.min(
        1,
        ((point.x - segment.start.x) * dx +
          (point.y - segment.start.y) * dy) /
          (segment.length * segment.length)
      )
    );

    const x = segment.start.x + dx * t;
    const y = segment.start.y + dy * t;
    const distance = (point.x - x) ** 2 + (point.y - y) ** 2;

    if (distance < bestDistance) {
      bestDistance = distance;
      nearest = segment.from + segment.length * t;
    }
  }

  return nearest;
}

export type WallSolidSection = {
  from: number;
  to: number;
  bottom: number;
  top: number;
};

export function wallSolidSections(
  wall: Wall,
  openings: {
    wallId: string;
    offset: number;
    width: number;
    height: number;
    sillHeight: number;
  }[]
): WallSolidSection[] {
  const length = wallArcLength(wall);
  const sections: WallSolidSection[] = [];

  const add = (from: number, to: number, bottom: number, top: number) => {
    if (to - from > 0.001 && top - bottom > 0.001) {
      sections.push({ from, to, bottom, top });
    }
  };

  const cuts = openings
    .filter(o => o.wallId === wall.id)
    .filter(o =>
      o.width > 0 &&
      o.offset - o.width / 2 >= 0 &&
      o.offset + o.width / 2 <= length &&
      o.sillHeight >= 0 &&
      o.sillHeight + o.height <= wall.height
    )
    .sort((a, b) => a.offset - b.offset);

  let cursor = 0;

  for (const opening of cuts) {
    const left = opening.offset - opening.width / 2;
    const right = opening.offset + opening.width / 2;

    if (left < cursor) continue;

    add(cursor, left, 0, wall.height);
    add(left, right, 0, opening.sillHeight);
    add(
      left,
      right,
      opening.sillHeight + opening.height,
      wall.height
    );

    cursor = right;
  }

  add(cursor, length, 0, wall.height);

  return sections;
}
