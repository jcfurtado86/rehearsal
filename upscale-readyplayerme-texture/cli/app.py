"""
cli/app.py
──────────
Typer CLI — the user-facing layer that runs entirely outside Blender.

Commands
────────
  enhance   Upscale textures inside a .glb and write a new .glb.
  models    List available RealESRGAN models.
"""
from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

import typer
from rich.console import Console
from rich.markup import escape
from rich.panel import Panel
from rich.table import Table

from core.config import (
    DEFAULT_MODEL,
    DEFAULT_MODELS_DIR,
    DEFAULT_SCALE,
    MODEL_REGISTRY,
    UPSCALE_BIN,
)

app     = typer.Typer(no_args_is_help=True, help="rpm-enhance – upscale Ready Player Me GLB textures")
console = Console()

BLENDER_BIN = "blender"


# ── Commands ───────────────────────────────────────────────────────────────────

@app.command()
def enhance(
    input: Path = typer.Argument(..., exists=True, help="Input .glb file"),
    output: Path = typer.Argument(...,              help="Output .glb file"),
    scale: int = typer.Option(
        DEFAULT_SCALE, "--scale", "-s", min=1, max=4,
        help="Upscale factor (2 or 4).",
    ),
    model: str = typer.Option(
        DEFAULT_MODEL, "--model", "-m",
        help=f"RealESRGAN model. Run 'models' subcommand to list options.",
    ),
    models_dir: str = typer.Option(
        DEFAULT_MODELS_DIR, "--models-dir",
        help="Directory containing .bin/.param model files.",
    ),
    blender: str = typer.Option(
        BLENDER_BIN, "--blender",
        help="Path to Blender binary.",
    ),
    verbose: bool = typer.Option(
        False, "--verbose", "-v",
        help="Use normal intensity for streamed Blender lines (default is dim).",
    ),
) -> None:
    """
    Upscale textures inside a Ready Player Me GLB for greater realism.

    Colour maps (baseColor, emissive) are enhanced with RealESRGAN.
    Data maps (normal, metallicRoughness, occlusion) are safely resized
    with Blender's native resampler — AI upscaling corrupts encoded data maps.
    """
    if input.suffix.lower() != ".glb":
        _abort(f"Input must be a .glb file, got: {input.suffix!r}")
    if model not in MODEL_REGISTRY:
        _abort(
            f"Unknown model {model!r}. "
            f"Available: {', '.join(MODEL_REGISTRY)}. "
            "Run 'rpm-enhance models' for details."
        )

    output.parent.mkdir(parents=True, exist_ok=True)
    _check_dependencies(blender)
    _print_summary(input, output, scale, model)
    _run_blender(
        blender_bin=blender,
        input_glb=input.resolve(),
        output_glb=output.resolve(),
        scale=scale,
        model=model,
        models_dir=models_dir,
        verbose=verbose,
    )
    console.print("\n[bold green]✔ Enhancement complete[/bold green]")
    console.print(f"  Output: [cyan]{escape(str(output.resolve()))}[/cyan]")


@app.command()
def models() -> None:
    """List available RealESRGAN upscaling models."""
    table = Table(title="Available RealESRGAN Models", show_lines=True)
    table.add_column("Model",       style="bold cyan", no_wrap=True)
    table.add_column("Best for",    style="green")
    table.add_column("Max ×",       justify="center")
    table.add_column("Description", style="dim")

    for key, m in MODEL_REGISTRY.items():
        name = m.name + (" [dim]← default[/dim]" if key == DEFAULT_MODEL else "")
        table.add_row(name, m.best_for, str(m.max_scale), m.description)

    console.print(table)
    console.print(
        "\n[bold]Tip:[/bold] [cyan]realesrgan-x4plus[/cyan] gives the best skin "
        "and face detail for RPM avatars.\n"
        "Use [cyan]--scale 2[/cyan] for speed; [cyan]--scale 4[/cyan] for maximum quality."
    )


# ── Blender subprocess ─────────────────────────────────────────────────────────

def _run_blender(
    blender_bin: str,
    input_glb:   Path,
    output_glb:  Path,
    scale:       int,
    model:       str,
    models_dir:  str,
    verbose:     bool,
) -> None:
    script_path = Path(__file__).resolve().parent.parent / "main.py"

    cmd = [
        blender_bin,
        "--background",
        "--python", str(script_path),
        "--",
        "--blender-runtime",
        str(input_glb),
        str(output_glb),
        "--scale",      str(scale),
        "--model",      model,
        "--models-dir", models_dir,
    ]

    console.print(Panel.fit("🚀 Launching Blender Pipeline", style="cyan"))
    console.print("[bold blue]Macro 1/3 – Launching Blender subprocess[/bold blue]")

    try:
        process = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
    except OSError as exc:
        _abort(
            f"Could not start Blender ({blender_bin!r}): {exc}. "
            "Pass --blender /path/to/blender."
        )

    if process.stdout is None:
        _abort("Could not open Blender stdout pipe.")

    console.print("[bold blue]Macro 2/3 – Streaming Blender output[/bold blue]")
    recorded_lines: list[str] = []
    stream_style = None if verbose else "dim"
    for line in process.stdout:
        # markup=False: filenames may contain '['/']' which Rich would misparse
        stripped = line.rstrip("\n")
        recorded_lines.append(stripped)
        console.print(escape(stripped), markup=False, style=stream_style)

    code = process.wait()
    if code == 0:
        console.print("[bold green]Macro 3/3 – Blender subprocess completed[/bold green]")
    else:
        console.print("[bold red]Macro 3/3 – Blender subprocess failed[/bold red]")
    console.print(f"[bold]Blender exited with code {code}[/bold]")
    if code != 0:
        snippet = "\n  ".join(recorded_lines[-20:])
        detail = f"\n  {snippet}" if snippet else ""
        _abort(f"Blender exited with code {code}.{detail}", code)


# ── Helpers ────────────────────────────────────────────────────────────────────

def _check_dependencies(blender_bin: str) -> None:
    missing = []
    if not shutil.which(blender_bin) and not Path(blender_bin).exists():
        missing.append(blender_bin)
    if not shutil.which(UPSCALE_BIN):
        missing.append(UPSCALE_BIN)
    if missing:
        _abort(f"Required binaries not found in PATH: {', '.join(missing)}")


def _print_summary(input: Path, output: Path, scale: int, model: str) -> None:
    m = MODEL_REGISTRY[model]
    console.print(f"  [bold]Input :[/bold] {escape(str(input))}")
    console.print(f"  [bold]Output:[/bold] {escape(str(output))}")
    console.print(f"  [bold]Scale :[/bold] {scale}×  [bold]Model:[/bold] {model}")
    console.print(f"  [dim]{m.description}[/dim]")
    console.print(
        "\n  [bold yellow]Note:[/bold yellow] "
        "colour maps → RealESRGAN AI  |  normal/metallic/roughness → bpy resize\n"
    )


def _abort(msg: str, code: int = 1) -> None:
    console.print(f"\n[bold red]✖ {msg}[/bold red]")
    raise typer.Exit(code)
