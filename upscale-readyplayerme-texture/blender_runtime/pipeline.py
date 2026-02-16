"""
blender_runtime/pipeline.py
────────────────────────────
Headless Blender pipeline for RPM GLB texture upscaling.
Only imported when running inside `blender --background --python main.py`.

Pipeline stages
───────────────
1. Parse argv injected after the "--" separator.
2. Import the GLB into a fresh Blender scene.
3. Scan bpy.data.images; classify each image's PBR role.
4. Extract packed texture bytes directly from img.packed_file.data to disk.
   (img.save() requires pixels in RAM which --background never provides.)
5. Upscale: AI batch for colour maps, bpy-native resize for data maps.
6. Patch every bpy image to point at its upscaled file; reload.
7. Export to a sibling .tmp.glb; atomically rename to final path.
8. Clean temp directory.

Atomic write guarantee
───────────────────────
The output GLB is written to <output>.tmp.glb first.  Only when the entire
pipeline succeeds is it renamed to the final path.  Any exception deletes the
temp file so a failed run never leaves a broken GLB on disk.
"""
from __future__ import annotations

import shutil
import sys
import tempfile
import time
from pathlib import Path


# ── Logging ───────────────────────────────────────────────────────────────────

def _log(msg: str) -> None:
    """
    Print *msg* with immediate flush.

    Python buffers stdout fully when connected to a pipe (the Popen pipe in
    cli/app.py).  Without flush=True every print is held in an 8 KB buffer
    and only appears when the process exits — making the pipeline look silent.
    """
    print(msg, flush=True)


# ── Entry point ───────────────────────────────────────────────────────────────

def run_blender_pipeline() -> None:
    import bpy  # only available inside Blender

    args       = _parse_blender_args(sys.argv[sys.argv.index("--") + 1:])
    input_glb  = Path(args["input"]).resolve()
    output_glb = Path(args["output"]).resolve()
    scale      = int(args.get("scale",      2))
    model      = args.get("model",          "realesrgan-x4plus")
    models_dir = args.get("models_dir",     "/opt/realesrgan/models")

    _log(f"[rpm-enhance] ── Ready Player Me texture upscaler ──────────────")
    _log(f"[rpm-enhance] Input     : {input_glb.name}")
    _log(f"[rpm-enhance] Output    : {output_glb.name}")
    _log(f"[rpm-enhance] Model     : {model}  ×{scale}")

    # ── Stage 1: import ───────────────────────────────────────────────────────
    t_total = time.monotonic()
    _log("[rpm-enhance] ── Stage 1/4  Import GLB ─────────────────────────")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    result = bpy.ops.import_scene.gltf(filepath=str(input_glb))
    if "FINISHED" not in result:
        _fatal("GLTF import did not finish successfully")
    _log(f"[rpm-enhance] Import done in {time.monotonic() - t_total:.2f}s")

    temp_dir = Path(tempfile.mkdtemp(prefix="rpm_upscale_"))
    tmp_glb  = output_glb.with_suffix(".tmp.glb")

    try:
        # ── Stage 2-3: extract + upscale ──────────────────────────────────────
        _process_images(bpy, scale, model, models_dir, temp_dir)

        # ── Stage 4: export ───────────────────────────────────────────────────
        _log("[rpm-enhance] ── Stage 4/4  Export GLB ─────────────────────────")
        t_exp = time.monotonic()
        output_glb.parent.mkdir(parents=True, exist_ok=True)
        _export_glb(bpy, tmp_glb)
        tmp_glb.rename(output_glb)
        _log(f"[rpm-enhance] Export done in {time.monotonic() - t_exp:.2f}s")
        _log(f"[rpm-enhance] ── Complete  ({time.monotonic() - t_total:.1f}s total) ─── {output_glb.name}")

    except Exception:
        tmp_glb.unlink(missing_ok=True)
        raise

    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)

    sys.exit(0)


# ── Stage 2: extract ──────────────────────────────────────────────────────────

def _extract_all(
    bpy,
    temp_dir: Path,
) -> list[tuple[object, Path, object]]:  # (bpy_image, extracted_path, TextureRole)
    """
    Extract every usable image from the scene to *temp_dir* and classify it.

    Returns a list of (bpy_image, extracted_path, role) triples — the role is
    computed here once and reused for both logging and upscaling, avoiding the
    triple-classification problem of the previous implementation.
    """
    from core.config import classify_texture

    images = list(bpy.data.images)   # snapshot: don't iterate while mutating
    skip_names = {"Render Result", "Viewer Node"}
    results: list[tuple[object, Path, object]] = []

    for img in images:
        if not img.name or img.name in skip_names:
            continue
        path = _extract_image(bpy, img, temp_dir)
        if path is None:
            _log(f"  [SKIP] {img.name}  (no packed data and no file path)")
            continue
        role = classify_texture(img.name)
        results.append((img, path, role))

    return results


def _extract_image(bpy, img, temp_dir: Path) -> Path | None:
    """
    Write *img* bytes to *temp_dir* and return the path.

    GLB embeds textures as raw compressed bytes in img.packed_file.data.
    We write those bytes directly — this is the only approach that works in
    --background mode because img.save() requires pixels loaded into RAM,
    which needs a GL context that headless Blender does not have.

    For GLTF_SEPARATE imports (file-referenced, not packed) we copy the file.
    """
    stem = Path(img.name).stem or "image"

    if img.packed_file is not None:
        raw  = bytes(img.packed_file.data)
        dest = temp_dir / f"orig_{stem}{_detect_image_ext(raw)}"
        dest.write_bytes(raw)
        return dest

    if img.filepath:
        src = Path(bpy.path.abspath(img.filepath)).resolve()
        if src.exists():
            dest = temp_dir / f"orig_{stem}{src.suffix}"
            shutil.copy2(src, dest)
            return dest

    return None


def _detect_image_ext(data: bytes) -> str:
    """Identify image format from magic bytes and return the file extension."""
    if data[:4] == b"\x89PNG":                            return ".png"
    if data[:3] == b"\xff\xd8\xff":                       return ".jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":    return ".webp"
    return ".png"  # safe default; realesrgan accepts PNG


# ── Stage 3: upscale ──────────────────────────────────────────────────────────

def _process_images(
    bpy,
    scale:      int,
    model:      str,
    models_dir: str,
    temp_dir:   Path,
) -> None:
    from core.config import should_ai_upscale
    from core.upscaler import TextureUpscaler

    # ── Extract ───────────────────────────────────────────────────────────────
    _log("[rpm-enhance] ── Stage 2/4  Extract textures ──────────────────")
    t_ext = time.monotonic()
    triples = _extract_all(bpy, temp_dir)
    _log(f"[rpm-enhance] Extracted {len(triples)} texture(s) in "
         f"{time.monotonic() - t_ext:.2f}s")

    if not triples:
        raise RuntimeError("No textures could be extracted — aborting")

    # ── Classify + log plan ───────────────────────────────────────────────────
    _log("[rpm-enhance] ── Stage 3/4  Upscale textures ──────────────────")
    ai_total  = sum(1 for _, _, r in triples if should_ai_upscale(r))
    bpy_total = len(triples) - ai_total
    _log(f"[rpm-enhance] Plan: {ai_total} AI  +  {bpy_total} bpy-resize  "
         f"({len(triples)} total)")

    for img, path, role in triples:
        tag = "AI " if should_ai_upscale(role) else "bpy"
        _log(f"  [{tag}] {img.name}  ({role.name})")

    # ── Upscale ───────────────────────────────────────────────────────────────
    upscaler = TextureUpscaler(
        scale=scale, model=model, models_dir=models_dir,
        out_dir=temp_dir, log=_log,
    )
    work = [(path, role) for _, path, role in triples]

    t_up    = time.monotonic()
    results = upscaler.process_batch(work)
    _log(f"[rpm-enhance] Upscaling done in {time.monotonic() - t_up:.1f}s")

    # ── Patch images back into Blender ────────────────────────────────────────
    ai_count = bpy_count = kept = 0
    for img, path, role in triples:
        key     = str(path.resolve())
        upscaled = results.get(key)
        if upscaled is None:
            _log(f"  [WARN] No result for '{img.name}' — keeping original")
            kept += 1
            continue
        img.filepath = str(upscaled)
        img.source   = "FILE"
        img.reload()
        if should_ai_upscale(role):
            ai_count += 1
        else:
            bpy_count += 1

    _log(f"[rpm-enhance] Patched: {ai_count} AI  {bpy_count} bpy  {kept} kept original")

    if ai_count + bpy_count == 0:
        raise RuntimeError(
            "No textures were upscaled — aborting to avoid exporting a blank GLB"
        )


# ── Stage 4: export ───────────────────────────────────────────────────────────

def _export_glb(bpy, output_glb: Path) -> None:
    bpy.ops.export_scene.gltf(
        filepath=str(output_glb),
        export_format="GLB",
        export_image_format="AUTO",
        export_apply=False,          # preserve shape keys / modifiers
    )


# ── Arg parsing ───────────────────────────────────────────────────────────────

def _parse_blender_args(args: list[str]) -> dict[str, str]:
    """
    Parse the argv tail passed after '--' by the CLI.

    Layout: --blender-runtime <input> <output> [--scale N] [--model M] [--models-dir D]
    Named flags use --key value; dashes in keys are normalised to underscores.
    """
    result:     dict[str, str] = {}
    positional: list[str]      = []
    i = 0
    while i < len(args):
        token = args[i]
        if token == "--blender-runtime":
            i += 1
            continue
        if token.startswith("--"):
            key = token.lstrip("-").replace("-", "_")
            if i + 1 < len(args) and not args[i + 1].startswith("--"):
                result[key] = args[i + 1]
                i += 2
            else:
                result[key] = "true"
                i += 1
        else:
            positional.append(token)
            i += 1

    if len(positional) >= 1: result.setdefault("input",  positional[0])
    if len(positional) >= 2: result.setdefault("output", positional[1])
    return result


def _fatal(msg: str) -> None:
    print(f"[rpm-enhance] FATAL: {msg}", file=sys.stderr, flush=True)
    sys.exit(1)
