import { build } from "vite";
import { pathToFileURL } from "node:url";
import { writeFileSync, mkdirSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";

const entry = "src/engine/generation/proceduralHouseGenerator.twoSidedCandidate.ts";
const tempDir = join(tmpdir(), "techuvo-two-sided-audit");
mkdirSync(tempDir, { recursive: true });

const output = join(tempDir, "generator.mjs");

await build({
  configFile: false,
  mode: "test",
  base: "/",
  build: {
    write: true,
    emptyOutDir: false,
    minify: false,
    lib: {
      entry,
      formats: ["es"],
      fileName: () => "generator.mjs",
    },
    outDir: tempDir,
    rollupOptions: {
      external: [],
    },
  },
});

const { generateProceduralHouse } = await import(
  pathToFileURL(output).href + "?v=" + Date.now()
);

const cases = [
  { tier: "premium", bedrooms: 3, bathrooms: 2, squareFeet: 2200, seed: 42 },
  { tier: "deluxe", bedrooms: 4, bathrooms: 3, squareFeet: 3500, seed: 42 },
  { tier: "deluxe", bedrooms: 5, bathrooms: 4, squareFeet: 4200, seed: 42 },
];

const lines = [
  "TECHUVO TWO-SIDED GENERATOR — RUNTIME AUDIT",
  "Actual candidate execution, not static simulation",
  "",
];

for (const config of cases) {
  lines.push(`=== ${config.tier.toUpperCase()} ${config.bedrooms}BR/${config.bathrooms}BA ===`);

  try {
    const result = generateProceduralHouse(config);

    lines.push(`Result keys: ${Object.keys(result).join(", ")}`);

    for (const [key, value] of Object.entries(result)) {
      if (Array.isArray(value)) {
        lines.push(`${key}: ${value.length} items`);
      }
    }

    for (const key of ["spaces", "walls", "openings"]) {
      const items = result[key] ?? [];
      lines.push(`--- ${key.toUpperCase()} ---`);
      for (const item of items) {
        lines.push(JSON.stringify(item));
      }
    }

    lines.push("STATUS: Generator returned successfully");
  } catch (error) {
    lines.push(`STATUS: FAILED — ${error.stack ?? error.message}`);
  }

  lines.push("");
}

const report = join(
  homedir(),
  "Desktop",
  "techuvo-two-sided-runtime-audit.txt"
);

writeFileSync(report, lines.join("\n"));

console.log(lines.join("\n"));
console.log("\nReport saved:", report);
