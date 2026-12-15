import bpy

print("\n========== TECHUVO RENDER ENGINE ==========")
print("Blender:", bpy.app.version_string)

try:
    import addon_utils
    addon_utils.enable("cycles", default_set=False)

    bpy.context.scene.render.engine = "CYCLES"
    print("Cycles engine: AVAILABLE")

    scene = bpy.context.scene
    scene.cycles.samples = 32

    print("Cycles samples:", scene.cycles.samples)

    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.get_devices()

        print("Available rendering devices:")
        for device in prefs.devices:
            print(" -", device.name, "|", device.type)

    except Exception as error:
        print("Device detection:", error)

    print("SUCCESS: Techuvo can use Blender Cycles.")

except Exception as error:
    print("ERROR:", type(error).__name__, str(error))
    raise

print("===========================================\n")
