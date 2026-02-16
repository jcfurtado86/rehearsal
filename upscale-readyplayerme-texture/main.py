#!/usr/bin/env python3
"""
rpm-enhance  –  Ready Player Me GLB texture upscaler
=====================================================
Dual-mode script:
  • Normal invocation  →  CLI (typer / rich)
  • Inside Blender     →  headless pipeline (bpy)

Usage:
    python main.py enhance avatar.glb enhanced.glb
    python main.py enhance avatar.glb enhanced.glb --scale 4 --model realesrgan-x4plus
"""
from __future__ import annotations

import sys
from pathlib import Path

# Blender runs this script with its own embedded Python interpreter whose
# sys.path does NOT include the project directory.  Inject it unconditionally
# so that 'blender_runtime', 'core', and 'cli' are always importable.
_project_root = str(Path(__file__).resolve().parent)
if _project_root not in sys.path:
    sys.path.insert(0, _project_root)


def _inside_blender() -> bool:
    return "--blender-runtime" in sys.argv


if _inside_blender():
    # ── Blender runtime: heavy import, no typer/rich ──────────────────────────
    from blender_runtime.pipeline import run_blender_pipeline
    run_blender_pipeline()
else:
    # ── Normal CLI ────────────────────────────────────────────────────────────
    from cli.app import app
    app()
