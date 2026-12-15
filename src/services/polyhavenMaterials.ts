export type PbrMaps = {
  color: string;
  normal: string;
  roughness: string;
};

type FileVariant = {
  url?: string;
};

type FileEntry = Record<string, Record<string, FileVariant>>;

type Manifest = Record<string, FileEntry>;

const manifestCache = new Map<string, Promise<PbrMaps>>();

function findMap(
  manifest: Manifest,
  keys: string[]
): string | null {
  for (const key of keys) {
    const entry = manifest[key];

    if (!entry) continue;

    for (const resolution of ["1k", "2k"]) {
      const variants = entry[resolution];

      if (!variants) continue;

      for (const format of ["jpg", "png"]) {
        const url = variants[format]?.url;

        if (url?.startsWith("https://")) {
          return url;
        }
      }
    }
  }

  return null;
}

async function resolveManifest(id: string): Promise<PbrMaps> {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new Error("Invalid Poly Haven asset ID");
  }

  const response = await fetch(
    `https://api.polyhaven.com/files/${encodeURIComponent(id)}`
  );

  if (!response.ok) {
    throw new Error(`Poly Haven request failed: ${response.status}`);
  }

  const manifest = (await response.json()) as Manifest;

  const color = findMap(manifest, [
    "Diffuse",
    "diffuse",
    "BaseColor",
    "Albedo",
  ]);

  const normal = findMap(manifest, [
    "nor_gl",
    "NormalGL",
    "normal_gl",
  ]);

  const roughness = findMap(manifest, [
    "Rough",
    "rough",
    "Roughness",
  ]);

  if (!color || !normal || !roughness) {
    throw new Error("Required PBR texture maps are unavailable");
  }

  return { color, normal, roughness };
}

export function getPolyhavenMaterial(id: string): Promise<PbrMaps> {
  let request = manifestCache.get(id);

  if (!request) {
    request = resolveManifest(id).catch(error => {
      manifestCache.delete(id);
      throw error;
    });

    manifestCache.set(id, request);
  }

  return request;
}
