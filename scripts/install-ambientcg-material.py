#!/usr/bin/env python3
import io
import json
import re
import shutil
import sys
import tempfile
import urllib.parse
import urllib.request
import zipfile
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "public/asset-catalog/unified.json"
REGISTRY = ROOT / "src/data/installedPbrMaterials.json"
DESTINATION = ROOT / "public/material-library/online"
MAX_BYTES = 100 * 1024 * 1024
MIN_FREE = 3 * 1024 * 1024 * 1024

def download(asset_id):
    filename = f"{asset_id}_1K-JPG.zip"
    url = "https://ambientcg.com/get?file=" + urllib.parse.quote(filename)

    request = urllib.request.Request(
        url, headers={"User-Agent": "TechuvoArchitect/1.0"}
    )

    with urllib.request.urlopen(request, timeout=120) as response:
        final = urllib.parse.urlparse(response.url)

        if final.scheme != "https" or final.hostname not in {
            "ambientcg.com",
            "acg-download.struffelproductions.com",
        }:
            raise RuntimeError("Unexpected download host")

        data = response.read(MAX_BYTES + 1)

    if len(data) > MAX_BYTES:
        raise RuntimeError("Archive exceeds 100 MB")

    if not zipfile.is_zipfile(io.BytesIO(data)):
        raise RuntimeError("Download is not a ZIP archive")

    return data

def extract_maps(data, folder):
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        matches = {}

        for entry in archive.infolist():
            name = Path(entry.filename).name.lower()

            if entry.is_dir() or not name.endswith((".jpg", ".jpeg")):
                continue

            if entry.file_size > 30 * 1024 * 1024:
                continue

            if "normalgl" in name:
                matches["normal"] = entry
            elif "roughness" in name:
                matches["roughness"] = entry
            elif "color" in name:
                matches["color"] = entry

        if "color" not in matches or "normal" not in matches:
            raise RuntimeError("Archive missing Color or NormalGL maps")

        for key, entry in matches.items():
            contents = archive.read(entry)

            if not contents.startswith(bytes.fromhex("ffd8ff")):
                raise RuntimeError(f"Invalid JPEG: {key}")

            (folder / f"{key}.jpg").write_bytes(contents)

        if "roughness" not in matches:
            from PIL import Image
            Image.new("L", (1024, 1024), 200).save(
                folder / "roughness.jpg",
                quality=95
            )

def main():
    if len(sys.argv) != 2:
        raise RuntimeError("Usage: installer.py ASSET_ID")

    asset_id = sys.argv[1].strip()

    if not re.fullmatch(r"[A-Za-z0-9_-]+", asset_id):
        raise RuntimeError("Invalid asset ID")

    catalog = json.loads(CATALOG.read_text())

    asset = next((
        item for item in catalog["assets"]
        if item.get("id") == f"ambientcg:{asset_id}"
        and item.get("provider") == "ambientCG"
        and item.get("type") == "textures"
    ), None)

    if not asset:
        raise RuntimeError("Material not in catalog")

    destination = DESTINATION / f"ambientcg_{asset_id}"

    if destination.exists():
        raise RuntimeError("Material already installed")

    if shutil.disk_usage(ROOT).free < MIN_FREE + MAX_BYTES:
        raise RuntimeError("Insufficient free disk space")

    print("Downloading official ambientCG 1K archive:", asset_id, flush=True)
    data = download(asset_id)

    DESTINATION.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(
        prefix="techuvo-ambientcg-", dir=DESTINATION
    ) as temp:
        folder = Path(temp)
        extract_maps(data, folder)

        material = {
            "id": f"ambientcg:{asset_id}",
            "name": asset.get("name", asset_id),
            "provider": "ambientCG",
            "color": f"material-library/online/ambientcg_{asset_id}/color.jpg",
            "normal": f"material-library/online/ambientcg_{asset_id}/normal.jpg",
            "roughness": f"material-library/online/ambientcg_{asset_id}/roughness.jpg",
            "installedAt": datetime.now().isoformat()
        }

        (folder / "material.json").write_text(
            json.dumps(material, indent=2) + "\n"
        )

        registry = json.loads(REGISTRY.read_text())
        registry = [
            item for item in registry
            if item.get("id") != material["id"]
        ]
        registry.append(material)

        folder.rename(destination)

        try:
            temp_registry = REGISTRY.with_suffix(".json.tmp")
            temp_registry.write_text(
                json.dumps(registry, indent=2) + "\n"
            )
            temp_registry.replace(REGISTRY)
        except Exception:
            shutil.rmtree(destination, ignore_errors=True)
            raise

    print("\nOFFICIAL 1K MATERIAL INSTALLED")
    print("Material:", material["name"])
    print("Location:", destination)

if __name__ == "__main__":
    main()
