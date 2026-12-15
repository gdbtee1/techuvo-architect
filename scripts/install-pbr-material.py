import json
import sys
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

CATALOG = Path("public/asset-catalog/unified.json")
DEST = Path("public/material-library/online")

HEADERS = {
    "User-Agent": "TechuvoArchitect/1.0",
    "Accept": "*/*",
}

def fetch_json(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=45) as response:
        return json.load(response)

def download(url, destination):
    req = urllib.request.Request(url, headers=HEADERS)

    temp = destination.with_suffix(destination.suffix + ".part")

    try:
        with urllib.request.urlopen(req, timeout=120) as response:
            with temp.open("wb") as file:
                while True:
                    chunk = response.read(1024 * 1024)
                    if not chunk:
                        break
                    file.write(chunk)

        if temp.stat().st_size == 0:
            raise RuntimeError("Downloaded file is empty")

        temp.replace(destination)
    finally:
        temp.unlink(missing_ok=True)

def find_texture(manifest, names):
    for name in names:
        entry = manifest.get(name)

        if not isinstance(entry, dict):
            continue

        for resolution in ("1k", "2k", "4k"):
            variants = entry.get(resolution, {})

            if not isinstance(variants, dict):
                continue

            for extension in ("jpg", "png"):
                candidate = variants.get(extension)

                if isinstance(candidate, dict):
                    url = candidate.get("url")

                    if url and urlparse(url).scheme == "https":
                        return url

    return None

def main():
    if len(sys.argv) != 2:
        print("Usage: python3 scripts/install-pbr-material.py ASSET_ID")
        print("Example: python3 scripts/install-pbr-material.py rock_wall_02")
        sys.exit(1)

    asset_id = sys.argv[1]

    catalog = json.loads(CATALOG.read_text())

    matches = [
        asset for asset in catalog["assets"]
        if asset.get("provider") == "Poly Haven"
        and asset.get("providerId") == asset_id
        and asset.get("type") == "textures"
    ]

    if not matches:
        raise SystemExit("Texture not found in Poly Haven catalog.")

    manifest = fetch_json(
        f"https://api.polyhaven.com/files/{asset_id}"
    )

    maps = {
        "color": find_texture(manifest, [
            "Diffuse", "diffuse", "BaseColor", "Albedo"
        ]),
        "normal": find_texture(manifest, [
            "nor_gl", "NormalGL", "normal_gl"
        ]),
        "roughness": find_texture(manifest, [
            "Rough", "rough", "Roughness"
        ]),
    }

    if not all(maps.values()):
        print("Available manifest keys:", list(manifest.keys()))
        raise SystemExit(
            "Required PBR maps not found. No installation performed."
        )

    target = DEST / asset_id
    target.mkdir(parents=True, exist_ok=True)

    for name, url in maps.items():
        suffix = Path(urlparse(url).path).suffix.lower()

        if suffix not in (".jpg", ".jpeg", ".png"):
            raise RuntimeError(f"Unsupported format: {suffix}")

        filename = target / f"{name}{suffix}"

        if not filename.exists():
            print(f"Downloading {name}: {url}")
            download(url, filename)

        maps[name] = filename.name

    metadata = {
        "id": f"polyhaven:{asset_id}",
        "name": matches[0]["name"],
        "provider": "Poly Haven",
        "license": "CC0",
        "maps": maps,
    }

    (target / "material.json").write_text(
        json.dumps(metadata, indent=2)
    )

    print("\nMATERIAL INSTALLED")
    print("Name:", metadata["name"])
    print("Folder:", target.resolve())
    print("Maps:", ", ".join(maps))

if __name__ == "__main__":
    main()
