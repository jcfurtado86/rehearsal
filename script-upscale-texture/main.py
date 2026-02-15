import bpy
import sys
import os
import subprocess
import shutil

# ==========================
# CONFIG (EDIT THESE PATHS)
# ==========================

REALESRGAN_PATH = r"C:/ai/realesrgan/realesrgan-ncnn-vulkan.exe"
UPSCALE_MODEL = "realesr-animevideov3"  # BEST for Ready Player Me style
UPSCALE_FACTOR = "2"  # 2x = best web performance

TEMP_DIR = os.path.abspath("./temp_textures")

# ==========================
# ARGUMENTS FROM CLI
# ==========================

argv = sys.argv
argv = argv[argv.index("--") + 1:]

INPUT_GLB = os.path.abspath(argv[0])
OUTPUT_GLB = os.path.abspath(argv[1])

print("INPUT:", INPUT_GLB)
print("OUTPUT:", OUTPUT_GLB)

# ==========================
# CLEAN SCENE
# ==========================

bpy.ops.wm.read_factory_settings(use_empty=True)

# ==========================
# IMPORT GLB
# ==========================

print("Importing GLB...")
bpy.ops.import_scene.gltf(filepath=INPUT_GLB)

# ==========================
# PREP TEMP DIR
# ==========================

if os.path.exists(TEMP_DIR):
    shutil.rmtree(TEMP_DIR)

os.makedirs(TEMP_DIR)

# ==========================
# UPSCALE FUNCTION
# ==========================

def upscale_texture(input_path):

    filename = os.path.basename(input_path)
    output_path = os.path.join(TEMP_DIR, filename)

    command = [
        REALESRGAN_PATH,
        "-i", input_path,
        "-o", output_path,
        "-n", UPSCALE_MODEL,
        "-s", UPSCALE_FACTOR,
        "-f", "png"
    ]

    print("Running ESRGAN:", " ".join(command))

    subprocess.run(command, check=True)

    return output_path


# ==========================
# PROCESS ALL TEXTURES
# ==========================

print("Processing textures...")

processed = {}

for img in bpy.data.images:

    if not img.filepath:
        continue

    original_path = bpy.path.abspath(img.filepath)

    if not os.path.exists(original_path):
        continue

    if original_path in processed:
        img.filepath = processed[original_path]
        continue

    print("Upscaling:", original_path)

    new_path = upscale_texture(original_path)

    processed[original_path] = new_path

    img.filepath = new_path
    img.reload()

print("Textures replaced:", len(processed))

# ==========================
# EXPORT ENHANCED GLB
# ==========================

print("Exporting enhanced GLB...")

bpy.ops.export_scene.gltf(
    filepath=OUTPUT_GLB,
    export_format='GLB',
    export_materials=True,
    export_texcoords=True,
    export_normals=True,
    export_skins=True,
    export_animations=True,
    export_yup=True
)

print("DONE.")

#🧠 BEFORE YOU USE THIS, INSTALL
# realesrgan-ncnn-vulkan.exe
