import { describe, expect, it } from "vitest";
import RAPIER from "@dimforge/rapier3d-compat";
import { generateStairPath } from "./stairPathEngine";
import { generateCurvedTreads } from "./curvedStairTreads";

describe("curved staircase character traversal", () => {
  it("climbs and descends using the Explore-mode capsule controller", async () => {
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

    const world = new RAPIER.World({
      x: 0,
      y: -9.81,
      z: 0,
    });

    const controller = world.createCharacterController(0.01);
    controller.enableAutostep(0.32, 0.18, true);
    controller.enableSnapToGround(0.25);
    controller.setMaxSlopeClimbAngle(Math.PI / 4);
    controller.setMinSlopeSlideAngle(Math.PI / 3);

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

      const first = path.steps[0];
      const last = path.steps[path.steps.length - 1];

      const collider = world.createCollider(
        RAPIER.ColliderDesc.capsule(0.68, 0.22)
          .setTranslation(
            first.position.x,
            first.elevation + 0.9,
            first.position.y
          )
      );

      // Initialize Rapier's collision/query pipeline before
      // the kinematic character controller begins movement.
      world.step();

      function traverse(
        points: typeof path.steps,
        label: string
      ) {
        let velocityY = -0.5;

        let globalFrame = 0;
        let firstFallReported = false;

        for (const point of points) {
          for (let frame = 0; frame < 45; frame++) {
            const current = collider.translation();

            if (
              !firstFallReported &&
              current.y < 0.5
            ) {
              console.log(
                "FIRST FALL:",
                "frame=", globalFrame,
                "targetStep=", point.index + 1,
                "position=", current,
                "grounded=", controller.computedGrounded()
              );

              firstFallReported = true;
            }

            if (globalFrame % 60 === 0) {
              console.log(
                "FRAME", globalFrame,
                "step", point.index + 1,
                "y", current.y.toFixed(3),
                "grounded", controller.computedGrounded()
              );
            }

            globalFrame++;

            const dx = point.position.x - current.x;
            const dz = point.position.y - current.z;
            const distance = Math.hypot(dx, dz);

            const horizontalStep = Math.min(distance, 0.035);

            const dt = 1 / 60;
            velocityY = Math.max(
              -20,
              velocityY - 9.81 * dt
            );

            controller.computeColliderMovement(collider, {
              x: distance > 0.0001
                ? dx / distance * horizontalStep
                : 0,
              y: velocityY * dt,
              z: distance > 0.0001
                ? dz / distance * horizontalStep
                : 0,
            });

            const movement = controller.computedMovement();

            collider.setTranslation({
              x: current.x + movement.x,
              y: current.y + movement.y,
              z: current.z + movement.z,
            });

            if (controller.computedGrounded()) {
              velocityY = -0.5;
            }
          }
        }

        const position = collider.translation();

        console.log(
          `${label}: x=${position.x.toFixed(3)} ` +
          `y=${position.y.toFixed(3)} ` +
          `z=${position.z.toFixed(3)}`
        );

        return position;
      }

      // TECHUVO_CAPSULE_INITIAL_SETTLING_V1
      // Start with the capsule resting on the first tread.
      collider.setTranslation({
        x: first.position.x,
        y: first.elevation + 0.9,
        z: first.position.y,
      });

      const top = traverse(path.steps, "ASCENT");

      const topDistance = Math.hypot(
        top.x - last.position.x,
        top.z - last.position.y
      );

      expect(topDistance).toBeLessThan(0.25);
      expect(top.y).toBeGreaterThan(3.6);
      expect(top.y).toBeLessThan(4.2);

      const bottom = traverse(
        [...path.steps].reverse(),
        "DESCENT"
      );

      const bottomDistance = Math.hypot(
        bottom.x - first.position.x,
        bottom.z - first.position.y
      );

      expect(bottomDistance).toBeLessThan(0.25);
      expect(bottom.y).toBeGreaterThan(0.75);
      expect(bottom.y).toBeLessThan(1.4);
    } finally {
      world.removeCharacterController(controller);
      world.free();
    }
  });
});
