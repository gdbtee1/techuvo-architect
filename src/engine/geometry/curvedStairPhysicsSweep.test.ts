import { describe, expect, it } from "vitest";
import RAPIER from "@dimforge/rapier3d-compat";
import { generateStairPath } from "./stairPathEngine";
import { generateCurvedTreads } from "./curvedStairTreads";

describe("curved staircase 17-tread physics sweep", () => {
  it("supports a dynamic body at every tread center", async () => {
    await RAPIER.init();

    const path = generateStairPath({
      curve: {
        type: "Arc",
        center: { x: 0, y: 0 },
        radius: 4,
        startAngle: 0,
        endAngle: Math.PI,
      },
      treadDepth: 0.28,
      totalRise: 3,
      targetRiserHeight: 0.18,
    });

    const treads = generateCurvedTreads(path, {
      center: { x: 0, z: 0 },
      innerRadius: 3.5,
      outerRadius: 4.5,
      startAngle: 0,
      endAngle: Math.PI,
      baseElevation: 0,
      thickness: 0.12,
    });

    expect(treads).toHaveLength(17);

    const failures: string[] = [];
    const radius = 0.12;

    for (let index = 0; index < path.steps.length; index++) {
      const world = new RAPIER.World({
        x: 0,
        y: -9.81,
        z: 0,
      });

      try {
        for (const tread of treads) {
          const fixed = world.createRigidBody(
            RAPIER.RigidBodyDesc.fixed()
          );

          world.createCollider(
            RAPIER.ColliderDesc.trimesh(
              tread.vertices,
              tread.indices
            ),
            fixed
          );
        }

        const step = path.steps[index];

        const body = world.createRigidBody(
          RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(
              step.position.x,
              step.elevation + 1.5,
              step.position.y
            )
            .lockRotations()
        );

        world.createCollider(
          RAPIER.ColliderDesc.ball(radius)
            .setFriction(0.8),
          body
        );

        for (let frame = 0; frame < 360; frame++) {
          world.step();
        }

        const position = body.translation();
        const expectedY = step.elevation + radius;
        const error = Math.abs(position.y - expectedY);

        console.log(
          `Tread ${index + 1}: ` +
          `expected=${expectedY.toFixed(4)} ` +
          `actual=${position.y.toFixed(4)} ` +
          `error=${error.toFixed(4)}`
        );

        if (
          !Number.isFinite(position.y) ||
          error > 0.035 ||
          Math.hypot(
            position.x - step.position.x,
            position.z - step.position.y
          ) > 0.08
        ) {
          failures.push(
            `Tread ${index + 1}: position or support failed`
          );
        }
      } finally {
        world.free();
      }
    }

    expect(failures).toEqual([]);
  });
});
