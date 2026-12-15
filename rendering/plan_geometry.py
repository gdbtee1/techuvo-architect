import bpy
import math
import json
from pathlib import Path
from mathutils import Vector
from materials import create_material_library

EPS = 0.001

def create_material(name, color, roughness=0.8, transmission=0):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True

    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Transmission Weight"].default_value = transmission

    return material

def create_box(name, location, dimensions, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(
        location=False,
        rotation=False,
        scale=True
    )
    obj.data.materials.append(material)
    return obj

def build_wall(wall, openings, materials):
    start = wall["start"]
    end = wall["end"]

    dx = end["x"] - start["x"]
    dz = end["y"] - start["y"]
    length = math.hypot(dx, dz)

    if length < EPS:
        return

    thickness = wall.get("thickness", 0.15)
    height = wall.get("height", 2.7)

    center_x = (start["x"] + end["x"]) / 2
    center_y = (start["y"] + end["y"]) / 2

    angle = math.atan2(dz, dx)

    def section(label, x0, x1, bottom, top, mat):
        width = x1 - x0
        section_height = top - bottom

        if width <= EPS or section_height <= EPS:
            return

        local_x = (x0 + x1) / 2 - length / 2

        world_x = center_x + local_x * math.cos(angle)
        world_y = center_y + local_x * math.sin(angle)

        obj = create_box(
            label,
            (world_x, world_y, bottom + section_height / 2),
            (width, thickness, section_height),
            mat
        )

        obj.rotation_euler[2] = angle

    wall_openings = sorted(
        [o for o in openings if o["wallId"] == wall["id"]],
        key=lambda o: o["offset"]
    )

    cursor = 0

    for opening in wall_openings:
        left = opening["offset"] - opening["width"] / 2
        right = opening["offset"] + opening["width"] / 2

        sill = opening["sillHeight"]
        opening_top = sill + opening["height"]

        if (
            left < cursor - EPS
            or left < 0
            or right > length
            or sill < 0
            or opening_top > height
        ):
            continue

        section(
            "Wall Segment",
            cursor, left, 0, height,
            materials["wall"]
        )

        section(
            "Window Sill Wall",
            left, right, 0, sill,
            materials["wall"]
        )

        section(
            "Wall Header",
            left, right, opening_top, height,
            materials["wall"]
        )

        if opening["type"] == "window":
            section(
                "Architectural Glass",
                left + 0.025,
                right - 0.025,
                sill + 0.025,
                opening_top - 0.025,
                materials["glass"]
            )

        cursor = right

    section(
        "Wall Final Segment",
        cursor, length, 0, height,
        materials["wall"]
    )

def build_plan(plan):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)

    # Shared physically based architectural materials.
    materials = create_material_library()

    walls = plan.get("walls", [])
    openings = plan.get("openings", [])

    for wall in walls:
        build_wall(wall, openings, materials)

    points = []

    for wall in walls:
        points.append(wall["start"])
        points.append(wall["end"])

    if not points:
        raise ValueError("Floor plan contains no walls")

    min_x = min(p["x"] for p in points)
    max_x = max(p["x"] for p in points)
    min_y = min(p["y"] for p in points)
    max_y = max(p["y"] for p in points)

    width = max_x - min_x + 1
    depth = max_y - min_y + 1

    create_box(
        "Architectural Floor Base",
        (
            (min_x + max_x) / 2,
            (min_y + max_y) / 2,
            -0.10
        ),
        (width, depth, 0.20),
        materials["floor"]
    )

    return {
        "center": Vector((
            (min_x + max_x) / 2,
            (min_y + max_y) / 2,
            1
        )),
        "size": max(width, depth)
    }

if __name__ == "__main__":
    print("Techuvo architectural geometry module ready.")
