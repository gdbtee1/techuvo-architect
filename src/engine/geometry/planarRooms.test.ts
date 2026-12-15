import { describe, expect, it } from 'vitest';
import { detectPlanarRooms } from './planarRooms';
import type { Wall } from '../../types/architecture';

function wall(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): Wall {
  return {
    id,
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thickness: 0.15,
    height: 2.7,
  };
}

describe('detectPlanarRooms', () => {
  it('detects one rectangular room and calculates its area', () => {
    const walls = [
      wall('bottom', 0, 0, 4, 0),
      wall('right', 4, 0, 4, 3),
      wall('top', 4, 3, 0, 3),
      wall('left', 0, 3, 0, 0),
    ];

    const rooms = detectPlanarRooms(walls);

    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(12);
  });

  it('detects two rooms separated by a shared interior wall', () => {
    const walls = [
      wall('bottom-left', 0, 0, 2, 0),
      wall('bottom-right', 2, 0, 4, 0),
      wall('right', 4, 0, 4, 3),
      wall('top-right', 4, 3, 2, 3),
      wall('top-left', 2, 3, 0, 3),
      wall('left', 0, 3, 0, 0),
      wall('divider', 2, 0, 2, 3),
    ];

    const rooms = detectPlanarRooms(walls);

    expect(rooms).toHaveLength(2);
    expect(rooms.reduce((sum, room) => sum + room.area, 0))
      .toBeCloseTo(12);
    expect(rooms.map((room) => room.area).sort((a, b) => a - b))
      .toEqual([6, 6]);
  });

  it('does not detect a room from an open three-wall layout', () => {
    const walls = [
      wall('bottom', 0, 0, 4, 0),
      wall('right', 4, 0, 4, 3),
      wall('left', 0, 3, 0, 0),
    ];

    expect(detectPlanarRooms(walls)).toHaveLength(0);
  });

  it('ignores disconnected walls that do not enclose a room', () => {
    const walls = [
      wall('bottom', 0, 0, 4, 0),
      wall('right', 4, 0, 4, 3),
      wall('top', 4, 3, 0, 3),
      wall('left', 0, 3, 0, 0),
      wall('loose', 7, 0, 9, 0),
    ];

    const rooms = detectPlanarRooms(walls);

    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(12);
  });
});

describe('detectPlanarRooms — complex layouts', () => {
  it('detects four rooms around a central cross-junction', () => {
    const walls = [
      wall('bottom', 0, 0, 4, 0),
      wall('right', 4, 0, 4, 4),
      wall('top', 4, 4, 0, 4),
      wall('left', 0, 4, 0, 0),
      wall('horizontal', 0, 2, 4, 2),
      wall('vertical', 2, 0, 2, 4),
    ];

    const rooms = detectPlanarRooms(walls);

    expect(rooms).toHaveLength(4);
    expect(rooms.reduce((sum, room) => sum + room.area, 0))
      .toBeCloseTo(16);
    expect(rooms.every((room) => room.area > 0))
      .toBe(true);
  });

  it('detects three rooms when two dividers meet a shared boundary', () => {
    const walls = [
      wall('bottom', 0, 0, 6, 0),
      wall('right', 6, 0, 6, 3),
      wall('top', 6, 3, 0, 3),
      wall('left', 0, 3, 0, 0),
      wall('divider-one', 2, 0, 2, 3),
      wall('divider-two', 4, 0, 4, 3),
    ];

    const rooms = detectPlanarRooms(walls);

    expect(rooms).toHaveLength(3);
    expect(rooms.reduce((sum, room) => sum + room.area, 0))
      .toBeCloseTo(18);
  });

  it('does not create rooms from zero-length walls', () => {
    const walls = [
      wall('bottom', 0, 0, 4, 0),
      wall('right', 4, 0, 4, 3),
      wall('top', 4, 3, 0, 3),
      wall('left', 0, 3, 0, 0),
      wall('invalid', 8, 8, 8, 8),
    ];

    const rooms = detectPlanarRooms(walls);

    expect(rooms).toHaveLength(1);
    expect(rooms[0].area).toBeCloseTo(12);
  });
});
