from pathlib import Path, PurePosixPath
from zipfile import ZipFile, BadZipFile
import argparse
import json
import re
import subprocess
import sys

ROOT = Path("public/asset-library/models").resolve()
ALLOWED = {".glb", ".gltf", ".obj", ".bin"}
MAX_TOTAL_SIZE = 2 * 1024 * 1024 * 1024

parser = argparse.ArgumentParser(
    description="Import a 3D model pack into Techuvo Architect"
)

parser.add_argument("archive", type=Path)
parser.add_argument("--category", required=True)
parser.add_argument("--source", required=True)
parser.add_argument("--license", required=True)
parser.add_argument("--attribution", default="")

args = parser.parse_args()

category = args.category.strip("/")

if not re.fullmatch(r"[a-z0-9-]+(?:/[a-z0-9-]+)*", category):
    sys.exit("Invalid category path.")

destination = (ROOT / category).resolve()

if not destination.is_relative_to(ROOT):
    sys.exit("Category escapes asset library.")

if not args.archive.is_file():
    sys.exit("Archive not found.")

try:
    with ZipFile(args.archive) as archive:
        selected = []
        total_size = 0

        for info in archive.infolist():
            if info.is_dir():
                continue

            name = PurePosixPath(info.filename)

            if (
                name.is_absolute()
                or ".." in name.parts
                or "\\" in info.filename
            ):
                sys.exit("Unsafe archive path detected.")

            if name.suffix.lower() not in ALLOWED:
                continue

            total_size += info.file_size

            if total_size > MAX_TOTAL_SIZE:
                sys.exit("Archive exceeds 2 GB extraction limit.")

            selected.append((info, name))

        models = [
            entry for entry in selected
            if entry[1].suffix.lower() in {".glb", ".gltf", ".obj"}
        ]

        if not models:
            sys.exit("No supported 3D models found.")

        destination.mkdir(parents=True, exist_ok=True)

        for info, name in selected:
            output = destination.joinpath(*name.parts).resolve()

            if not output.is_relative_to(destination):
                sys.exit("Unsafe output path.")

            output.parent.mkdir(parents=True, exist_ok=True)

            if output.exists():
                sys.exit(f"File already exists: {output}")

        import shutil

        for info, name in selected:
            output = destination.joinpath(*name.parts)

            with archive.open(info) as source:
                with output.open("wb") as target:
                    shutil.copyfileobj(source, target)

except BadZipFile:
    sys.exit("Invalid ZIP archive.")

metadata = {
    "source": args.source,
    "license": args.license,
    "attribution": args.attribution,
    "category": category,
    "modelCount": len(models),
}

(destination / "import-metadata.json").write_text(
    json.dumps(metadata, indent=2)
)

print(f"Imported {len(models)} models into {destination}")
print("Source:", args.source)
print("License:", args.license)

subprocess.run(
    ["node", "scripts/generate-asset-manifest.mjs"],
    check=True
)

print("Import complete.")
