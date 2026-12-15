import fs from "node:fs";
import path from "node:path";

const root = "public/asset-library";
const output = "public/asset-library/manifest.json";

function walk(directory) {
  if (!fs.existsSync(directory)) return [];

  return fs.readdirSync(directory, {
    withFileTypes: true,
  }).flatMap((entry) => {
    const full = path.join(directory, entry.name);

    if (entry.isDirectory()) return walk(full);

    return [full];
  });
}

const models = walk(path.join(root, "models"))
  .filter((file) => /\.(glb|gltf)$/i.test(file))
  .map((file) => {
    const relative = path.relative(
      path.join(root, "models"),
      file
    );

    const segments = relative.split(path.sep);
    const filename = segments.pop();

    return {
      id: relative
        .replace(/\.(glb|gltf)$/i, "")
        .replaceAll(path.sep, "."),
      name: filename
        .replace(/\.(glb|gltf)$/i, "")
        .replace(/[-_]/g, " "),
      category: segments.join("/"),
      url: "/" + file.replace(/^public\//, "").split(path.sep).join("/"),
      source: null,
      license: null,
      attribution: null,
      dimensions: null,
    };
  });

fs.writeFileSync(
  output,
  JSON.stringify(
    {
      version: 1,
      generatedAt: new Date().toISOString(),
      models,
    },
    null,
    2
  )
);

console.log(`Manifest generated: ${models.length} models`);
console.log(output);
