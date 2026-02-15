#!/usr/bin/env python3
from __future__ import annotations

import sys
import subprocess
import tempfile
import shutil
from pathlib import Path

# ==========================================================
# Detect blender runtime BEFORE importing typer/rich
# ==========================================================

def running_inside_blender() -> bool:
    return "--blender-runtime" in sys.argv


# ==========================================================
# BLENDER RUNTIME
# ==========================================================

if running_inside_blender():
    import bpy  # blender only
    import os

    UPSCALE_BIN = "realesrgan-ncnn-vulkan"
    UPSCALE_MODEL = "realesr-animevideov3"
    UPSCALE_SCALE = "2"

    argv = sys.argv
    argv = argv[argv.index("--") + 1:]

    input_glb = Path(argv[1]).resolve()
    output_glb = Path(argv[2]).resolve()

    print("Blender runtime started")
    print("Input:", input_glb)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(input_glb))

    temp_dir = Path(tempfile.mkdtemp(prefix="rpm_upscale_"))

    # FIX 1: Collect images first to avoid mutating bpy.data.images while iterating
    images_to_process = list(bpy.data.images)
    processed: dict[str, str] = {}

    def upscale_texture(src: Path) -> Path:
        dst = temp_dir / src.name

        cmd = [
            UPSCALE_BIN,
            "-i", str(src),
            "-o", str(dst),
            "-n", UPSCALE_MODEL,
            "-s", UPSCALE_SCALE,
            "-m", "/opt/realesrgan/models",
        ]

        result = subprocess.run(cmd, check=True, capture_output=True, text=True)
        if result.returncode != 0:
            raise RuntimeError(
                f"realesrgan failed on {src.name}:\n{result.stderr}"
            )
        return dst

    skipped = 0
    processed_count = 0

    for img in images_to_process:
        # FIX 2: Skip images with no pixel data OR that have no name (packed unnamed images)
        if not img.pixels or not img.name or img.name == "":
            skipped += 1
            continue

        name = Path(img.name).stem + ".png"
        extracted = temp_dir / f"orig_{name}"

        # FIX 3: Use pack/unpack approach so Blender actually writes the image data.
        # Setting filepath_raw alone doesn't unpack; we must call img.save_render or
        # use pack + unpack so the pixels are flushed to disk correctly.
        img.pack()  # ensure data is in memory
        img.filepath_raw = str(extracted)
        img.file_format = "PNG"
        img.save()

        cache_key = str(extracted)
        if cache_key not in processed:
            new_tex = upscale_texture(extracted)
            processed[cache_key] = str(new_tex)
            processed_count += 1

        img.filepath = processed[cache_key]
        img.source = "FILE"   # switch from GENERATED/PACKED to FILE so reload works
        img.reload()

    print(f"Upscaled {processed_count} textures, skipped {skipped} unnamed/empty images")

    # FIX 4: export_format must be "GLB" (string), but export_materials is NOT a
    # valid boolean parameter in Blender 4+. Use export_image_format instead.
    bpy.ops.export_scene.gltf(
        filepath=str(output_glb),
        export_format="GLB",
        export_image_format="AUTO",  # was: export_materials=True (invalid bool enum → TypeError)
    )

    print("Export completed →", output_glb)

    # Cleanup temp dir
    shutil.rmtree(temp_dir, ignore_errors=True)

    sys.exit(0)


# ==========================================================
# NORMAL CLI MODE (uv python)
# ==========================================================

import typer
from rich.console import Console
from rich.panel import Panel
from rich.progress import Progress, SpinnerColumn, TextColumn

app = typer.Typer(no_args_is_help=True)
console = Console()

BLENDER_BIN = "blender"


def abort(msg: str, code: int = 1) -> None:
    console.print(f"[bold red]✖ {msg}[/bold red]")
    raise typer.Exit(code)


def check_dependencies() -> None:
    """Verify required binaries are available before launching the pipeline."""
    missing = []
    for binary in (BLENDER_BIN, "realesrgan-ncnn-vulkan"):
        if not shutil.which(binary):
            missing.append(binary)
    if missing:
        abort(f"Required binaries not found in PATH: {', '.join(missing)}")


def run_blender_self(script_path: Path, input_glb: Path, output_glb: Path) -> None:
    cmd = [
        BLENDER_BIN,
        "--background",
        "--python", str(script_path),
        "--",
        "--blender-runtime",
        str(input_glb),
        str(output_glb),
    ]

    console.print(Panel.fit("🚀 Launching Blender Pipeline", style="cyan"))

    try:
        process = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )

        # Stream output, but filter out the noisy llvmpipe percentage lines
        assert process.stdout is not None
        for line in process.stdout:
            stripped = line.rstrip()
            # Suppress repetitive vulkan/llvmpipe hardware-info and progress % spam
            if _is_noise_line(stripped):
                continue
            console.print(stripped)

        code = process.wait()
        if code != 0:
            abort(f"Blender exited with code {code}", code)

    except FileNotFoundError:
        abort("Blender not found in PATH")


def _is_noise_line(line: str) -> bool:
    """Return True for repetitive llvmpipe / percentage lines we want to suppress."""
    if not line:
        return False
    noise_prefixes = ("[0 llvmpipe",)
    if any(line.startswith(p) for p in noise_prefixes):
        return True
    # bare percentage lines like "0.00%", "11.11%", etc.
    stripped = line.strip()
    if stripped.endswith("%"):
        try:
            float(stripped[:-1])
            return True
        except ValueError:
            pass
    return False


@app.command()
def enhance(
    input: Path = typer.Argument(..., exists=True, help="Input .glb file"),
    output: Path = typer.Argument(..., help="Output .glb file"),
    scale: int = typer.Option(2, "--scale", "-s", help="Upscale factor (2 or 4)", min=1, max=4),
    model: str = typer.Option(
        "realesr-animevideov3",
        "--model", "-m",
        help="RealESRGAN model name",
    ),
    blender: str = typer.Option(BLENDER_BIN, "--blender", help="Path to blender binary"),
    verbose: bool = typer.Option(False, "--verbose", "-v", help="Show all Blender output"),
) -> None:
    """Upscale GLB textures using RealESRGAN via Blender."""

    # Validate input early
    if input.suffix.lower() != ".glb":
        abort(f"Input must be a .glb file, got: {input.suffix}")

    output.parent.mkdir(parents=True, exist_ok=True)

    console.print(f"[bold]Input :[/bold]  {input}")
    console.print(f"[bold]Output:[/bold]  {output}")
    console.print(f"[bold]Scale :[/bold]  {scale}×  [bold]Model:[/bold] {model}")

    check_dependencies()
    run_blender_self(Path(__file__).resolve(), input.resolve(), output.resolve())

    console.print("\n[bold green]✔ Enhancement completed[/bold green]")


if __name__ == "__main__":
    app()
