export type AmbientPbrMaps = {
  color: string;
  normal: string;
  roughness: string;
  normalConvention: "directx";
};

type AmbientAsset = {
  assetId?: string;
  previewLinks?: Array<{ url?: string }>;
};

type AmbientResponse = {
  foundAssets?: AmbientAsset[];
};

const cache = new Map<string, Promise<AmbientPbrMaps>>();

function extractPreviewMaps(asset: AmbientAsset): AmbientPbrMaps {
  for (const link of asset.previewLinks ?? []) {
    if (!link.url) continue;

    let parsed: URL;

    try {
      parsed = new URL(link.url);
    } catch {
      continue;
    }

    const fragment = parsed.hash.replace(/^#/, "");
    const params = new URLSearchParams(fragment);

    const color = params.get("color_url");
    const normal = params.get("normal_url");
    const roughness = params.get("roughness_url");

    if (
      color?.startsWith("https://") &&
      normal?.startsWith("https://") &&
      roughness?.startsWith("https://")
    ) {
      return {
        color,
        normal,
        roughness,
        normalConvention: "directx",
      };
    }
  }

  throw new Error("ambientCG preview PBR maps unavailable");
}

async function resolveAmbientMaterial(
  id: string
): Promise<AmbientPbrMaps> {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new Error("Invalid ambientCG asset ID");
  }

  const endpoint = new URL("https://ambientcg.com/api/v2/full_json");
  endpoint.searchParams.set("id", id);

  const response = await fetch(endpoint.toString());

  if (!response.ok) {
    throw new Error(`ambientCG API returned ${response.status}`);
  }

  const data = (await response.json()) as AmbientResponse;
  const asset = data.foundAssets?.find(item => item.assetId === id);

  if (!asset) {
    throw new Error(`ambientCG material ${id} not found`);
  }

  return extractPreviewMaps(asset);
}

export function getAmbientcgMaterial(
  id: string
): Promise<AmbientPbrMaps> {
  const existing = cache.get(id);
  if (existing) return existing;

  const request = resolveAmbientMaterial(id).catch(error => {
    cache.delete(id);
    throw error;
  });

  cache.set(id, request);
  return request;
}
