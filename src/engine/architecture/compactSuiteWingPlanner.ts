export interface SuiteWingRoom {
  name: string;
  zone: "private" | "service";
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SuiteWingPlan {
  rooms: SuiteWingRoom[];
  corridor: { x: number; y: number; w: number; h: number };
  width: number;
  depth: number;
  primary: {
    bedroom: SuiteWingRoom;
    ensuite: SuiteWingRoom;
    closet: SuiteWingRoom;
  };
}

export function planCompactSuiteWing(
  secondaryBedrooms: number,
  secondaryBathrooms: number,
  deluxe: boolean
): SuiteWingPlan {
  const sideWidth = deluxe ? 5.0 : 5.2;
  const corridorWidth = deluxe ? 1.8 : 1.5;
  const bedroomDepth = deluxe ? 4.6 : 4.2;
  const bathroomDepth = deluxe ? 3.2 : 2.8;

  const primaryBedroomDepth = deluxe ? 5.2 : 4.8;
  const primaryServiceDepth = deluxe ? 3.0 : 2.8;

  const corridorX = sideWidth;
  const rightX = sideWidth + corridorWidth;

  const primaryBedroom: SuiteWingRoom = {
    name: "Primary Bedroom",
    zone: "private",
    x: 0,
    y: 0,
    w: sideWidth,
    h: primaryBedroomDepth,
  };

  const primaryEnsuite: SuiteWingRoom = {
    name: "Primary Ensuite",
    zone: "service",
    x: 0,
    y: primaryBedroomDepth,
    w: sideWidth / 2,
    h: primaryServiceDepth,
  };

  const primaryCloset: SuiteWingRoom = {
    name: "Walk-in Closet",
    zone: "private",
    x: sideWidth / 2,
    y: primaryBedroomDepth,
    w: sideWidth / 2,
    h: primaryServiceDepth,
  };

  const rooms: SuiteWingRoom[] = [];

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

  // Fill the right wing alongside the primary suite first.
  // Remaining rooms are assigned in paired rows below it.
  let rightY = 0;
  let index = 0;

  while (
    index < assignments.length &&
    rightY + assignments[index].depth <=
      primaryBedroomDepth + primaryServiceDepth
  ) {
    const room = assignments[index++];

    rooms.push({
      name: room.name,
      zone: room.zone,
      x: rightX,
      y: rightY,
      w: sideWidth,
      h: room.depth,
    });

    rightY += room.depth;
  }

  const lowerStartY = Math.max(
    primaryBedroomDepth + primaryServiceDepth,
    rightY
  );

  let lowerY = lowerStartY;

  while (index < assignments.length) {
    const left = assignments[index++];
    const right = assignments[index];

    if (right) index++;

    const rowDepth = Math.max(
      left.depth,
      right?.depth ?? left.depth
    );

    rooms.push({
      name: left.name,
      zone: left.zone,
      x: 0,
      y: lowerY,
      w: sideWidth,
      h: rowDepth,
    });

    if (right) {
      rooms.push({
        name: right.name,
        zone: right.zone,
        x: rightX,
        y: lowerY,
        w: sideWidth,
        h: rowDepth,
      });
    }

    lowerY += rowDepth;
  }

  const depth = Math.max(
    lowerY,
    rightY,
    primaryBedroomDepth + primaryServiceDepth
  );

  return {
    rooms,
    corridor: {
      x: corridorX,
      y: 0,
      w: corridorWidth,
      h: depth,
    },
    width: sideWidth * 2 + corridorWidth,
    depth,
    primary: {
      bedroom: primaryBedroom,
      ensuite: primaryEnsuite,
      closet: primaryCloset,
    },
  };
}
