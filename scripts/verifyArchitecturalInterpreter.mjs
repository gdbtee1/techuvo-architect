import fs from "node:fs";
import ts from "typescript";

const sourcePath =
  "src/engine/ai/architecturalPromptInterpreter.ts";

const source = fs.readFileSync(sourcePath, "utf8");

const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

const module = { exports: {} };

new Function(
  "module",
  "exports",
  compiled
)(module, module.exports);

const { interpretArchitecturalPrompt } = module.exports;

const cases = [
  {
    prompt:
      "Design a two-story modern luxury mansion with 5 bedrooms, " +
      "4 bathrooms, a three-car garage, an open-concept kitchen, " +
      "and a grand double staircase.",
    expected: {
      tier: "deluxe",
      style: "modern",
      floors: 2,
      bedrooms: 5,
      bathrooms: 4,
      garageSpaces: 3,
      staircase: "double",
    },
  },
  {
    prompt:
      "Create a single-story farmhouse with 3 bedrooms, " +
      "2 bathrooms and 2,200 square feet.",
    expected: {
      style: "farmhouse",
      floors: 1,
      bedrooms: 3,
      bathrooms: 2,
      squareFeet: 2200,
    },
  },
];

let failures = 0;

for (const test of cases) {
  const actual = interpretArchitecturalPrompt(test.prompt);

  console.log("\nPROMPT:", test.prompt);
  console.log(JSON.stringify(actual, null, 2));

  for (const [key, expected] of Object.entries(test.expected)) {
    if (actual[key] !== expected) {
      console.error(
        `FAIL: ${key} expected ${expected}, got ${actual[key]}`
      );
      failures++;
    }
  }
}

if (failures > 0) {
  console.error(`\n${failures} INTERPRETER CHECKS FAILED`);
  process.exit(1);
}

console.log("\nALL INTERPRETER CHECKS PASSED");
