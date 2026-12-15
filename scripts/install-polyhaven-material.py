#!/usr/bin/env python3
import json
import re
import sys
import urllib.request
import urllib.error
from pathlib import Path
from datetime import datetime

ROOT = Path(__file__).resolve().parent.parent
REGISTRY = ROOT / "src/data/installedPbrMaterials.json"
DESTINATION = ROOT / "public/material-library/online"

def get_json(url):
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "TechuvoArchitect/1.0"}
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)

def find_map(manifest, names):
    for name in names:
        entry = manifest.get(name, {})
        for resolution in ("1k", "2k"):
            for extension in ("jpg", "png"):
                url = entry.get(resolution, {}).get(extension, {}).get("url")
                if isinstance(url, str) and url.startswith("https://"):
                    return url
    return None

def download(url, destination):
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "TechuvoArchitect/1.0"}
    )
    with urllib.request.urlopen(request, timeout=90) as response:
        data = response.read()

    if len(data) < 1024:
        raise ValueError(f"Downloaded file is suspiciously small: {url}")

    # Validate basic JPEG/PNG signatures.
    if not (
        data.startswith(b"\xff\xd8\xff")
        or data.startswith(b"\x89PNG\r\n\x1a\n")
    ):
        raise ValueError(f"Downloaded file is not a JPEG or PNG: {url}")

    destination.write_bytes(data)

def main():
    if len(sys.argv) != 2:
        print("Usage: python3 scripts/install-polyhaven-material.py <asset_id>")
        sys.exit(1)

    asset_id = sys.argv[1].strip()

    if not re.fullmatch(r"[A-Za-z0-9_-]+", asset_id):
        raise ValueError("Invalid Poly Haven material ID")

    print(f"\nFetching Poly Haven material: {asset_id}")

    manifest = get_json(
        f"https://api.polyhaven.com/files/{asset_id}"
    )

    color = find_map(
        manifest,
        ["Diffuse", "diffuse", "BaseColor", "Albedo"]
    )
    normal = find_map(
        manifest,
        ["nor_gl", "NormalGL", "normal_gl"]
    )
    roughness = find_map(
        manifest,
        ["Rough", "rough", "Roughness"]
    )

    if not color:
        raise RuntimeError("Material has no usable color texture.")

    if not normal or not roughness:
        raise RuntimeError(
            "Material lacks a complete PBR texture set."
        )

    folder = DESTINATION / asset_id
    folder.mkdir(parents=True, exist_ok=True)

    maps = {
        "color": color,
        "normal": normal,
        "roughness": roughness,
    }

    for name, url in maps.items():
        print(f"Downloading {name}...")
        download(url, folder / f"{name}.jpg")

    installed = json.loads(REGISTRY.read_text())

    record = {
        "id": f"polyhaven:{asset_id}",
        "name": asset_id.replace("_", " ").title(),
        "provider": "Poly Haven",
        "color": f"material-library/online/{asset_id}/color.jpg",
        "normal": f"material-library/online/{asset_id}/normal.jpg",
        "roughness": f"material-library/online/{asset_id}/roughness.jpg",
        "installedAt": datetime.now().isoformat()
    }

    installed = [
        item for item in installed
        if item.get("id") != record["id"]
    ]

    installed.append(record)

    REGISTRY.write_text(json.dumps(installed, indent=2) + "\n")
    (folder / "material.json").write_text(
        json.dumps(record, indent=2) + "\n"
    )

    print("\nMATERIAL INSTALLED SUCCESSFULLY")
    print("Name:", record["name"])
    print("Location:", folder)
    print("Registered:", record["id"])

if __name__ == "__main__":
    main()
