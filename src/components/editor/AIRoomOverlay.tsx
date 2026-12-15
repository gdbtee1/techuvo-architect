import { Group, Line, Text } from "react-konva";

type Point = {
  x: number;
  y: number;
};

type Room = {
  name: string;
  kind: string;
  boundary: Point[];
  confidence: number;
};

type Props = {
  rooms: Room[];
  pixelsPerMeter: number;
  imageWidth: number;
  imageHeight: number;
  scale: number;
  centerX: number;
  centerY: number;
  originX: number;
  originY: number;
};

export default function AIRoomOverlay({
  rooms,
  pixelsPerMeter,
  imageWidth,
  imageHeight,
  scale,
  centerX,
  centerY,
  originX,
  originY,
}: Props) {
  if (!Number.isFinite(pixelsPerMeter) || pixelsPerMeter <= 0) {
    return null;
  }

  const toScreen = (point: Point) => ({
    x:
      centerX +
      originX +
      ((point.x - imageWidth / 2) / pixelsPerMeter) * scale,
    y:
      centerY +
      originY +
      ((point.y - imageHeight / 2) / pixelsPerMeter) * scale,
  });

  return (
    <Group listening={false}>
      {rooms
        .filter(
          (room) =>
            room.confidence >= 0.75 &&
            Array.isArray(room.boundary) &&
            room.boundary.length >= 3
        )
        .map((room, index) => {
          const points = room.boundary.map(toScreen);

          const centroid = {
            x:
              points.reduce((sum, point) => sum + point.x, 0) /
              points.length,
            y:
              points.reduce((sum, point) => sum + point.y, 0) /
              points.length,
          };

          const outdoor = [
            "terrace",
            "patio",
            "pool",
            "balcony",
          ].includes(room.kind.toLowerCase());

          return (
            <Group key={`${room.name}-${index}`}>
              <Line
                points={points.flatMap((point) => [
                  point.x,
                  point.y,
                ])}
                closed
                stroke={outdoor ? "#0891b2" : "#7c3aed"}
                strokeWidth={2}
                dash={[7, 5]}
                fill={
                  outdoor
                    ? "rgba(8,145,178,0.06)"
                    : "rgba(124,58,237,0.05)"
                }
              />

              <Text
                x={centroid.x - 45}
                y={centroid.y - 8}
                width={90}
                text={room.name}
                align="center"
                fontSize={11}
                fontStyle="bold"
                fill={outdoor ? "#0e7490" : "#6d28d9"}
              />
            </Group>
          );
        })}
    </Group>
  );
}
