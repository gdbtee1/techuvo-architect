export interface CompactRoom {
  name: string;
  zone: "private" | "service";
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CompactWingPlan {
  rooms: CompactRoom[];
  corridor: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
  width: number;
  depth: number;
}

export function planCompactWing(
  secondaryBedrooms: number,
  secondaryBathrooms: number,
  deluxe: boolean
): CompactWingPlan {
  const sideWidth = deluxe ? 5.0 : 4.5;
  const corridorWidth = deluxe ? 1.8 : 1.5;
  const bedroomDepth = deluxe ? 4.6 : 4.2;
  const bathroomDepth = deluxe ? 3.2 : 2.8;

  const rooms: CompactRoom[] = [];

  const leftX = 0;
  const corridorX = sideWidth;
  const rightX = sideWidth + corridorWidth;

  const assignments: Array<{
    name: string;
    zone: "private" | "service";
    depth: number;
  }> = [];

  for (let i = 0; i < secondaryBedrooms; i++) {
    assignments.push({
      name: `Bedroom ${i + 2}`,
      zone: "private",
      depth: bedroomDepth,
    });
  }

  for (let i = 0; i < secondaryBathrooms; i++) {
    assignments.push({
      name: `Bathroom ${i + 2}`,
      zone: "service",
      depth: bathroomDepth,
    });
  }

  let y = 0;

  for (let i = 0; i < assignments.length; i += 2) {
    const left = assignments[i];
    const right = assignments[i + 1];

    const rowDepth = Math.max(
      left.depth,
      right?.depth ?? left.depth
    );

    rooms.push({
      name: left.name,
      zone: left.zone,
      x: leftX,
      y,
      w: sideWidth,
      h: rowDepth,
    });

    if (right) {
      rooms.push({
        name: right.name,
        zone: right.zone,
        x: rightX,
        y,
        w: sideWidth,
        h: rowDepth,
      });
    } else {
      rooms.push({
        name: "Flex Room",
        zone: "private",
        x: rightX,
        y,
        w: sideWidth,
        h: rowDepth,
      });
    }

    y += rowDepth;
  }

  return {
    rooms,
    corridor: {
      x: corridorX,
      y: 0,
      w: corridorWidth,
      h: y,
    },
    width: sideWidth * 2 + corridorWidth,
    depth: y,
  };
}
