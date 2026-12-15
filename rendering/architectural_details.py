import bpy
import math

EPS = 0.001


def add_box(name, location, dimensions, material, angle=0):
    if min(dimensions) <= EPS:
        return None

    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions

    bpy.ops.object.transform_apply(
        location=False,
        rotation=False,
        scale=True
    )

    obj.rotation_euler.z = angle
    obj.data.materials.append(material)

    return obj


def add_architectural_details(plan, materials):
    windows = 0
    doors = 0
    baseboards = 0

    openings = plan.get("openings", [])

    for wall in plan.get("walls", []):
        start = wall["start"]
        end = wall["end"]

        dx = end["x"] - start["x"]
        dy = end["y"] - start["y"]

        length = math.hypot(dx, dy)

        if length <= EPS:
            continue

        angle = math.atan2(dy, dx)

        ux = dx / length
        uy = dy / length

        nx = -uy
        ny = ux

        thickness = wall.get("thickness", 0.15)

        wall_openings = sorted(
            [
                opening for opening in openings
                if opening["wallId"] == wall["id"]
            ],
            key=lambda item: item["offset"]
        )

        def place(
            name,
            along,
            elevation,
            width,
            height,
            depth,
            material,
            normal_offset=0
        ):
            x = start["x"] + ux * along + nx * normal_offset
            y = start["y"] + uy * along + ny * normal_offset

            return add_box(
                name,
                (x, y, elevation),
                (width, depth, height),
                material,
                angle
            )

        # Interior and exterior baseboards.
        cursor = 0

        for opening in wall_openings:
            left = opening["offset"] - opening["width"] / 2
            right = opening["offset"] + opening["width"] / 2

            if left > cursor + EPS:
                segment_length = left - cursor

                for side in (-1, 1):
                    place(
                        "Architectural Baseboard",
                        (cursor + left) / 2,
                        0.055,
                        segment_length,
                        0.11,
                        0.018,
                        materials["wall"],
                        side * (thickness / 2 + 0.01)
                    )

                    baseboards += 1

            cursor = max(cursor, right)

        if cursor < length - EPS:
            for side in (-1, 1):
                place(
                    "Architectural Baseboard",
                    (cursor + length) / 2,
                    0.055,
                    length - cursor,
                    0.11,
                    0.018,
                    materials["wall"],
                    side * (thickness / 2 + 0.01)
                )

                baseboards += 1

        # Window and door framing.
        for opening in wall_openings:
            width = opening["width"]
            height = opening["height"]
            sill = opening["sillHeight"]
            offset = opening["offset"]

            frame_width = 0.055
            frame_depth = thickness + 0.055

            frame_material = materials["wall"]

            # Vertical jambs.
            for side in (-1, 1):
                place(
                    "Opening Vertical Frame",
                    offset + side * width / 2,
                    sill + height / 2,
                    frame_width,
                    height,
                    frame_depth,
                    frame_material
                )

            # Top lintel trim.
            place(
                "Opening Header Frame",
                offset,
                sill + height,
                width + frame_width,
                frame_width,
                frame_depth,
                frame_material
            )

            if opening["type"] == "window":
                # Window sill.
                place(
                    "Window Sill",
                    offset,
                    sill,
                    width + frame_width,
                    0.045,
                    frame_depth + 0.05,
                    frame_material
                )

                # Central vertical mullion for wide windows.
                if width >= 1.5:
                    place(
                        "Window Mullion",
                        offset,
                        sill + height / 2,
                        0.035,
                        height,
                        frame_depth,
                        materials["metal"]
                    )

                windows += 1

            elif opening["type"] == "door":
                doors += 1

    print("Architectural detailing complete:")
    print("Windows framed:", windows)
    print("Door surrounds:", doors)
    print("Baseboard sections:", baseboards)
