export interface PlannedRoom {
  name: string;
  zone: "private" | "service";
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PrivateWingPlan {
  rooms: PlannedRoom[];
  width: number;
  depth: number;
  corridorWidth: number;
}

export function planPrivateWing(
  bedrooms: number,
  bathrooms: number,
  deluxe: boolean
): PrivateWingPlan {
  const bedroomWidth = deluxe ? 4.8 : 4.2;
  const bedroomDepth = deluxe ? 4.5 : 4.0;

  const bathroomWidth = deluxe ? 2.8 : 2.5;
  const bathroomDepth = deluxe ? 3.3 : 3.0;

  const corridorWidth = deluxe ? 2.0 : 1.6;
  const wingWidth = bedroomWidth;

  const rooms: PlannedRoom[] = [];
  let y = 0;

  for (let i = 0; i < bedrooms; i++) {
    rooms.push({
      name: `Bedroom ${i + 2}`,
      zone: "private",
      x: 0,
      y,
      w: bedroomWidth,
      h: bedroomDepth,
    });

    y += bedroomDepth;
  }

  for (let i = 0; i < bathrooms; i++) {
    const storageWidth = wingWidth - bathroomWidth;

    rooms.push({
      name: `Bathroom ${i + 2}`,
      zone: "service",
      x: storageWidth,
      y,
      w: bathroomWidth,
      h: bathroomDepth,
    });

    rooms.push({
      name: `Storage ${i + 2}`,
      zone: "service",
      x: 0,
      y,
      w: storageWidth,
      h: bathroomDepth,
    });

    y += bathroomDepth;
  }

  return {
    rooms,
    width: wingWidth,
    depth: y,
    corridorWidth,
  };
}
