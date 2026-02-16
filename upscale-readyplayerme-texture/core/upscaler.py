"""
core/upscaler.py
────────────────
TextureUpscaler: one realesrgan subprocess for all AI textures,
bpy-native resize for data maps, live progress streaming throughout.
"""
from __future__ import annotations

import shutil
import subprocess
import time
from collections.abc import Callable
from pathlib import Path

from core.config import UPSCALE_BIN, TextureRole, should_ai_upscale


class UpscaleError(RuntimeError):
    pass


class TextureUpscaler:
    """
    Batch upscaler with an in-process cache.

    All AI-bound textures are staged into a temp directory and passed to
    realesrgan-ncnn-vulkan in a single directory-mode invocation, loading
    the neural network model exactly once regardless of texture count.

    Data maps (normal, metallicRoughness, occlusion) are resized with
    bpy.data.images.scale(), which requires no subprocess and no GL context.
    """

    def __init__(
        self,
        scale:      int,
        model:      str,
        models_dir: str,
        out_dir:    Path,
        log:        Callable[[str], None],
    ) -> None:
        self.scale      = scale
        self.model      = model
        self.models_dir = models_dir
        self.out_dir    = out_dir
        self._log       = log
        self._cache:    dict[str, Path] = {}  # resolved src → upscaled path

    def process_batch(
        self,
        items: list[tuple[Path, TextureRole]],
    ) -> dict[str, Path]:
        """
        Upscale every (src, role) pair in *items*.

        Returns a mapping of resolved-src-path-string → upscaled Path.
        Already-cached textures are returned immediately without reprocessing.
        """
        result:    dict[str, Path]            = {}
        ai_items:  list[tuple[Path, TextureRole]] = []
        bpy_items: list[tuple[Path, TextureRole]] = []

        for src, role in items:
            key = str(src.resolve())
            if key in self._cache:
                result[key] = self._cache[key]
            elif should_ai_upscale(role):
                ai_items.append((src, role))
            else:
                bpy_items.append((src, role))

        if ai_items:
            t0 = time.monotonic()
            self._log(
                f"[rpm-enhance] AI upscaling {len(ai_items)} texture(s) "
                f"with {self.model} ×{self.scale} …"
            )
            ai_results = self._run_realesrgan_batch(ai_items)
            self._log(f"[rpm-enhance] AI batch done in {time.monotonic() - t0:.1f}s")
            for src, _ in ai_items:
                key = str(src.resolve())
                self._cache[key] = ai_results[key]
                result[key]      = ai_results[key]

        if bpy_items:
            self._log(f"[rpm-enhance] Resizing {len(bpy_items)} data-map texture(s) …")
            for i, (src, role) in enumerate(bpy_items, 1):
                key  = str(src.resolve())
                dst  = self.out_dir / (src.stem + f"_x{self.scale}.png")
                t0   = time.monotonic()
                self._log(f"  [{i}/{len(bpy_items)}] {src.name}  ({role.name})")
                self._run_bpy_resize(src, dst)
                self._log(f"         done in {time.monotonic() - t0:.2f}s")
                self._cache[key] = dst
                result[key]      = dst

        return result

    # ── AI batch ───────────────────────────────────────────────────────────────

    def _run_realesrgan_batch(
        self,
        items: list[tuple[Path, TextureRole]],
    ) -> dict[str, Path]:
        """
        Copy all AI textures into batch_in as .png files, run one realesrgan
        process in directory mode, scan the output for actual produced files.

        Design decisions:
        • Copy (not symlink): snap/AppImage sandboxes block symlink traversal.
        • Rename inputs to .png: guarantees realesrgan outputs .png.
        • Sanitise dots in stem: Blender's "baseColor.001" becomes
          "orig_baseColor_001.png" — exactly one dot, unambiguous extension.
        • Scan output dir after run: never predict filenames; accept whatever
          the binary actually produced regardless of version differences.
        • Stream merged process output live: stdout and stderr are forwarded
          without filtering so long-running jobs stay visible.
        """
        batch_in  = self.out_dir / "ai_batch_in"
        batch_out = self.out_dir / "ai_batch_out"
        batch_in.mkdir(exist_ok=True)
        batch_out.mkdir(exist_ok=True)

        # Stage inputs ─────────────────────────────────────────────────────────
        stem_to_src: dict[str, Path] = {}
        for src, _ in items:
            # Replace dots so "baseColor.001" → "orig_baseColor_001" (one dot only)
            safe_stem = src.stem.replace(".", "_")
            candidate = safe_stem
            n = 1
            while candidate in stem_to_src:
                candidate = f"{safe_stem}_{n}"
                n += 1
            shutil.copy2(src, batch_in / (candidate + ".png"))
            stem_to_src[candidate] = src

        # Run realesrgan ───────────────────────────────────────────────────────
        cmd = [
            UPSCALE_BIN,
            "-i", str(batch_in),
            "-o", str(batch_out),
            "-n", self.model,
            "-s", str(self.scale),
            "-m", self.models_dir,
            "-f", "png",
        ]
        self._log("[rpm-enhance] ── Macro 1/3  Launch RealESRGAN batch ─────────────")
        try:
            proc = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
            )
        except OSError as exc:
            raise UpscaleError(
                f"failed to start realesrgan process: {exc}"
            ) from exc

        recorded_lines: list[str] = []
        if proc.stdout is None:
            raise UpscaleError("realesrgan subprocess started without an output pipe")

        self._log("[rpm-enhance] ── Macro 2/3  Streaming RealESRGAN output ─────────")
        for line in proc.stdout:
            stripped = line.rstrip("\n")
            recorded_lines.append(stripped)
            self._log(f"  {stripped}")

        returncode = proc.wait()
        if returncode == 0:
            self._log("[rpm-enhance] ── Macro 3/3  RealESRGAN batch complete ─────────")
        else:
            self._log("[rpm-enhance] ── Macro 3/3  RealESRGAN batch failed ───────────")
        self._log(f"[rpm-enhance] RealESRGAN exited with code {returncode}")
        if returncode != 0:
            snippet = "\n  ".join(recorded_lines[-20:])
            detail = f"\n  {snippet}" if snippet else ""
            raise UpscaleError(
                f"realesrgan exited {returncode}.{detail}"
            )

        # Map outputs ──────────────────────────────────────────────────────────
        # Scan the actual output directory; never assume the filename.
        produced: dict[str, Path] = {f.stem: f for f in batch_out.iterdir()}
        out: dict[str, Path] = {}
        for stem, src in stem_to_src.items():
            if stem not in produced:
                actual = [f.name for f in batch_out.iterdir()]
                raise UpscaleError(
                    f"realesrgan produced no output for '{src.name}' "
                    f"(expected stem '{stem}', batch_out contains: {actual})"
                )
            out[str(src.resolve())] = produced[stem]
        return out

    # ── bpy resize ─────────────────────────────────────────────────────────────

    def _run_bpy_resize(self, src: Path, dst: Path) -> None:
        """
        Scale *src* by self.scale using bpy's built-in resampler and write to *dst*.

        bpy.data.images.load() + img.scale() works in --background mode without
        a GL context.  The temporary image is always removed from bpy.data.images
        regardless of success or failure.
        """
        import bpy  # only reachable inside the Blender runtime
        tmp = bpy.data.images.load(str(src))
        try:
            tmp.scale(tmp.size[0] * self.scale, tmp.size[1] * self.scale)
            tmp.filepath_raw = str(dst)
            tmp.file_format  = "PNG"
            tmp.save()
        finally:
            bpy.data.images.remove(tmp)
