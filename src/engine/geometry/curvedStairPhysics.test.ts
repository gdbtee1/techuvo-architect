import { describe, expect, it } from "vitest";
import RAPIER from "@dimforge/rapier3d-compat";
import { generateStairPath } from "./stairPathEngine";
import { generateCurvedTreads } from "./curvedStairTreads";

describe("curved staircase Rapier physics", () => {
  it("supports a falling character-sized collider on a tread", async () => {
    await RAPIER.init();

    const world = new RAPIER.World({
      x: 0,
      y: -9.81,
      z: 0,
    });

    try {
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

      for (const tread of treads) {
        const body = world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed()
        );

        world.createCollider(
          RAPIER.ColliderDesc.trimesh(
            tread.vertices,
            tread.indices
          ),
          body
        );
      }

      const index = 8;
      const step = path.steps[index];

      const character = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(
            step.position.x,
            step.elevation + 1.5,
            step.position.y
          )
          .lockRotations()
      );

      const radius = 0.12;

      world.createCollider(
        RAPIER.ColliderDesc.ball(radius)
          .setFriction(0.8),
        character
      );

      for (let frame = 0; frame < 360; frame++) {
        world.step();
      }

      const position = character.translation();

      console.log("Final character Y:", position.y);
      console.log("Target tread elevation:", step.elevation);

      expect(Number.isFinite(position.y)).toBe(true);

      expect(position.y).toBeGreaterThan(
        step.elevation - 0.15
      );

      expect(position.y).toBeLessThan(
        step.elevation + 0.5
      );
    } finally {
      world.free();
    }
  });
});
