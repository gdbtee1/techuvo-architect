import bpy
import math
from pathlib import Path
from mathutils import Vector

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 32

# Try Apple Metal GPU, fall back to CPU.
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    scene.cycles.device = "GPU"
    print("Rendering with Apple Metal GPU")
except Exception as e:
    scene.cycles.device = "CPU"
    print("Using CPU:", e)

scene.render.resolution_x = 960
scene.render.resolution_y = 600
scene.render.resolution_percentage = 100

scene.view_settings.view_transform = "AgX"

def material(name, color, roughness=0.7, metallic=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat

wall = material("Warm White Plaster", (0.78, 0.75, 0.70))
wood = material("Oak Flooring", (0.42, 0.25, 0.12), 0.45)
glass = material("Window Glass", (0.75, 0.88, 0.95), 0.08)

glass.node_tree.nodes["Principled BSDF"].inputs[
    "Transmission Weight"
].default_value = 0.9

def cube(name, location, scale, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    return obj

cube("Floor", (0, 0, -0.1), (8, 7, 0.2), wood)
cube("Back Wall", (0, 3.4, 1.5), (8, 0.2, 3), wall)
cube("Left Wall", (-3.9, 0, 1.5), (0.2, 7, 3), wall)

cube("Glass Panel", (1.5, 3.28, 1.65), (2.6, 0.04, 1.8), glass)

# Sunlight
sun_data = bpy.data.lights.new("Soft Sun", "SUN")
sun = bpy.data.objects.new("Soft Sun", sun_data)
bpy.context.collection.objects.link(sun)
sun.rotation_euler = (math.radians(35), math.radians(-25), math.radians(25))
sun_data.energy = 2.5
sun_data.angle = math.radians(12)

# World illumination
world = bpy.data.worlds.new("Daylight Environment")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (
    0.72, 0.82, 1.0, 1
)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.65

# Camera
bpy.ops.object.camera_add(location=(10, -12, 9))
camera = bpy.context.object
direction = Vector((0, 0, 1)) - camera.location
camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
camera.data.lens = 35
scene.camera = camera

scene.render.image_settings.file_format = "PNG"
scene.render.filepath = str(
    Path("rendering/output/first_cycles_render.png").resolve()
)

bpy.ops.wm.save_as_mainfile(
    filepath=str(Path("rendering/output/test_scene.blend").resolve())
)

print("Starting Cycles render...")
bpy.ops.render.render(write_still=True)
print("RENDER COMPLETE:", scene.render.filepath)
