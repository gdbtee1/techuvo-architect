import bpy
import json
import math
import sys
import addon_utils
from pathlib import Path
from mathutils import Vector

# Make local rendering modules available to Blender Python.
RENDERING_DIR = Path(__file__).resolve().parent
if str(RENDERING_DIR) not in sys.path:
    sys.path.insert(0, str(RENDERING_DIR))

from plan_geometry import build_plan
from architectural_details import add_architectural_details
from materials import create_material_library

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "output"
OUTPUT.mkdir(exist_ok=True)

# Accept an exported Techuvo floor-plan JSON path.
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

if not args:
    raise SystemExit(
        "Usage: Blender --background --python "
        "rendering/render_project.py -- path/to/residential-plan.json"
    )

input_path = Path(args[0]).expanduser().resolve()

if not input_path.is_file():
    raise FileNotFoundError(f"Floor plan not found: {input_path}")

with input_path.open(encoding="utf-8") as file:
    plan = json.load(file)

if plan.get("units") != "meters":
    raise ValueError("Expected a Techuvo floor plan using meters")

print("====================================")
print("TECHUVO ARCHITECT RENDER PIPELINE")
print("Project:", plan.get("name", "Untitled"))
print("Walls:", len(plan.get("walls", [])))
print("Openings:", len(plan.get("openings", [])))
print("====================================")

# Build the building directly from Techuvo floor-plan data.
bounds = build_plan(plan)

# Add physical architectural detailing to the generated building.
# Reuse the existing material datablocks to avoid duplicate materials.
materials = {
    "wall": bpy.data.materials[
        "Techuvo | Warm Architectural Plaster"
    ],
    "metal": bpy.data.materials[
        "Techuvo | Brushed Aluminum"
    ],
}

add_architectural_details(plan, materials)

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 64

# Enable denoising.
scene.cycles.use_denoising = True

# Use Apple Metal GPU when available.
try:
    addon_utils.enable("cycles", default_set=False)

    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()

    metal_devices = [
        device for device in prefs.devices
        if device.type == "METAL"
    ]

    if metal_devices:
        for device in prefs.devices:
            device.use = device.type == "METAL"

        scene.cycles.device = "GPU"
        print("Renderer: Apple Metal GPU")
    else:
        scene.cycles.device = "CPU"
        print("Renderer: CPU")

except Exception as error:
    scene.cycles.device = "CPU"
    print("GPU unavailable, using CPU:", error)

# Photographic color management.
scene.view_settings.view_transform = "AgX"

# World lighting.
world = bpy.data.worlds.new("Techuvo Daylight")
scene.world = world
world.use_nodes = True

background = world.node_tree.nodes.get("Background")
background.inputs["Color"].default_value = (0.78, 0.86, 1.0, 1)
background.inputs["Strength"].default_value = 0.7

# Natural sunlight.
sun_data = bpy.data.lights.new("Architectural Sun", "SUN")
sun = bpy.data.objects.new("Architectural Sun", sun_data)
bpy.context.collection.objects.link(sun)

sun.rotation_euler = (
    math.radians(35),
    math.radians(-25),
    math.radians(30)
)

sun_data.energy = 2.5
sun_data.angle = math.radians(8)

# Automatic architectural camera framing.
center = bounds["center"]
size = max(bounds["size"], 4)

camera_position = center + Vector((
    size * 1.15,
    -size * 1.35,
    size * 1.05
))

bpy.ops.object.camera_add(location=camera_position)
camera = bpy.context.object
camera.name = "Techuvo Architectural Camera"

direction = center - camera.location
camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
camera.data.type = "ORTHO"
camera.data.ortho_scale = size * 2.0

scene.camera = camera

# Render output.
scene.render.resolution_x = 1440
scene.render.resolution_y = 900
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(OUTPUT / "techuvo_architect_render.png")

# Save editable Blender scene.
scene_path = OUTPUT / "techuvo_architect_scene.blend"
bpy.ops.wm.save_as_mainfile(filepath=str(scene_path))

print("Starting architectural render...")
bpy.ops.render.render(write_still=True)

print("====================================")
print("RENDER COMPLETE")
print("Image:", scene.render.filepath)
print("Scene:", scene_path)
print("====================================")
