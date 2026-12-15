import bpy

def principled_material(name, color, roughness=0.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True

    nodes = mat.node_tree.nodes
    shader = nodes.get("Principled BSDF")

    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness

    return mat, nodes, mat.node_tree.links, shader


def plaster():
    mat, nodes, links, shader = principled_material(
        "Techuvo | Warm Architectural Plaster",
        (0.78, 0.76, 0.72),
        0.88
    )

    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 110
    noise.inputs["Detail"].default_value = 2
    noise.inputs["Roughness"].default_value = 0.65

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.012

    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])

    return mat


def oak_flooring():
    mat, nodes, links, shader = principled_material(
        "Techuvo | Natural Oak Flooring",
        (0.43, 0.27, 0.14),
        0.43
    )

    texcoord = nodes.new("ShaderNodeTexCoord")

    mapping = nodes.new("ShaderNodeVectorMath")
    mapping.operation = "MULTIPLY"
    mapping.inputs[1].default_value = (0.7, 18, 1)

    links.new(texcoord.outputs["Generated"], mapping.inputs[0])

    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3
    noise.inputs["Detail"].default_value = 5
    noise.inputs["Roughness"].default_value = 0.7

    links.new(mapping.outputs["Vector"], noise.inputs["Vector"])

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.20, 0.10, 0.045, 1)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = (0.57, 0.36, 0.19, 1)

    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], shader.inputs["Base Color"])

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.003

    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])

    return mat


def architectural_glass():
    mat, nodes, links, shader = principled_material(
        "Techuvo | Architectural Clear Glass",
        (0.90, 0.96, 1.0),
        0.035
    )

    shader.inputs["Transmission Weight"].default_value = 0.98
    shader.inputs["IOR"].default_value = 1.45

    return mat


def brushed_aluminum():
    mat, nodes, links, shader = principled_material(
        "Techuvo | Brushed Aluminum",
        (0.52, 0.56, 0.60),
        0.28
    )

    shader.inputs["Metallic"].default_value = 0.85
    return mat


def concrete():
    mat, nodes, links, shader = principled_material(
        "Techuvo | Natural Concrete",
        (0.43, 0.44, 0.43),
        0.85
    )

    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 85

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.10
    bump.inputs["Distance"].default_value = 0.008

    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])

    return mat


def create_material_library():
    return {
        "wall": plaster(),
        "floor": oak_flooring(),
        "glass": architectural_glass(),
        "metal": brushed_aluminum(),
        "concrete": concrete()
    }
