import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const outputDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), "techuvo-dimensions-")
);

const report = path.join(
  os.homedir(),
  "Desktop",
  "techuvo-generated-room-dimensions.txt"
);

const scenarios = [
  { tier: "premium", bedrooms: 3, bathrooms: 2, squareFeet: 2200 },
  { tier: "deluxe", bedrooms: 4, bathrooms: 3, squareFeet: 3500 },
  { tier: "deluxe", bedrooms: 5, bathrooms: 4, squareFeet: 4200 },
];

try {
  await build({
    configFile: false,
    publicDir: false,
    logLevel: "error",
    build: {
      outDir: outputDirectory,
      emptyOutDir: true,
      target: "node22",
      minify: false,
      lib: {
        entry: {
          generator:
            "src/engine/generation/proceduralHouseGenerator.ts",
          standards:
            "src/engine/architecture/roomDimensionStandards.ts",
        },
        formats: ["es"],
      },
      rollupOptions: {
        external: ["node:fs", "node:path", "node:os"],
        output: {
          entryFileNames: "[name].mjs",
        },
      },
    },
  });

  const { generateProceduralHouse } = await import(
    pathToFileURL(path.join(outputDirectory, "generator.mjs")).href
  );

  const { validateRoomDimensions } = await import(
    pathToFileURL(path.join(outputDirectory, "standards.mjs")).href
  );

  const lines = [
    "TECHUVO ARCHITECT — REAL-WORLD ROOM DIMENSION AUDIT",
    "",
  ];

  for (const scenario of scenarios) {
    lines.push("=".repeat(65));
    lines.push(JSON.stringify(scenario));
    lines.push("=".repeat(65));

    try {
      const plan = generateProceduralHouse({
        ...scenario,
        seed: 12345,
      });

      let failed = 0;
      let passed = 0;

      for (const space of plan.spaces ?? []) {
        const points = space.boundary ?? [];

        if (!points.length) continue;

        const xs = points.map(p => p.x);
        const ys = points.map(p => p.y);

        const width = Math.max(...xs) - Math.min(...xs);
        const depth = Math.max(...ys) - Math.min(...ys);

        const result = validateRoomDimensions(
          space.name,
          width,
          depth
        );

        if (result.valid) passed++;
        else failed++;

        lines.push(
          `${result.valid ? "PASS" : "FAIL"} — ${space.name}`
        );

        lines.push(
          `Dimensions: ${width.toFixed(2)}m × ${depth.toFixed(2)}m`
        );

        lines.push(
          `Area: ${Math.round(result.areaSquareFeet)} sq ft`
        );

        for (const violation of result.violations) {
          lines.push(`  ISSUE: ${violation}`);
        }

        lines.push("");
      }

      lines.push(`PASSED ROOMS: ${passed}`);
      lines.push(`FAILED ROOMS: ${failed}`);

    } catch (error) {
      lines.push(`GENERATION ERROR: ${error.message}`);
    }

    lines.push("");
  }

  fs.writeFileSync(report, lines.join("\n"));

  console.log(lines.join("\n"));
  console.log("\nREPORT CREATED:", report);

} catch (error) {
  console.error("AUDIT FAILED:", error);
  process.exitCode = 1;
} finally {
  fs.rmSync(outputDirectory, {
    recursive: true,
    force: true,
  });
}
