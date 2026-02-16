"""
core/config.py
──────────────
Constants, model registry, and texture-role classification for RPM GLB upscaling.

PBR texture routing
────────────────────
GLB avatars embed several texture types with radically different semantics:

  baseColor / diffuse  → sRGB colour  → AI upscale safe (RealESRGAN)
  emissive             → sRGB colour  → AI upscale safe
  normal               → XYZ vectors encoded as RGB  → NEVER AI-upscale;
                         hallucinated detail corrupts surface lighting.
  metallicRoughness    → packed data (R=AO, G=roughness, B=metallic)
                         → NEVER AI-upscale; corrupts PBR shading.
  occlusion            → greyscale AO  → NEVER AI-upscale.

RPM texture naming conventions
───────────────────────────────
Wolf3D-style:   Wolf3D_Head_normal, Wolf3D_Body_metallicRoughness
Short-suffix:   hair-01-N, outfit-office-01-v2-m-bottom-R, body-athletic-m-N
  -D / _D  → Diffuse (baseColor)
  -N / _N  → Normal map
  -R / _R  → Roughness / metallicRoughness
  NOTE: -M / _M is the MALE mesh variant tag, NOT metallic.
        Do not classify it as a data map.
"""
from __future__ import annotations

from dataclasses import dataclass
from enum import Enum, auto
from typing import Final


@dataclass(frozen=True)
class UpscaleModel:
    name:        str
    description: str
    best_for:    str
    max_scale:   int


MODEL_REGISTRY: Final[dict[str, UpscaleModel]] = {
    "realesrgan-x4plus": UpscaleModel(
        name        = "realesrgan-x4plus",
        description = "Best photorealistic detail recovery. Ideal for skin and face textures.",
        best_for    = "Skin / face realism",
        max_scale   = 4,
    ),
    "realesrgan-x4plus-anime": UpscaleModel(
        name        = "realesrgan-x4plus-anime",
        description = "Cleaner edges, less aggressive. Best for toon/stylised RPM avatars.",
        best_for    = "Anime/toon avatars",
        max_scale   = 4,
    ),
    "realesr-animevideov3": UpscaleModel(
        name        = "realesr-animevideov3",
        description = "Fastest, lowest VRAM. Good general quality for any avatar style.",
        best_for    = "Speed / low VRAM",
        max_scale   = 4,
    ),
    "realesrnet-x4plus": UpscaleModel(
        name        = "realesrnet-x4plus",
        description = "Denoising-focused. Best when source textures are noisy or compressed.",
        best_for    = "Noisy source textures",
        max_scale   = 4,
    ),
}

DEFAULT_MODEL:      Final[str] = "realesrgan-x4plus"
DEFAULT_SCALE:      Final[int] = 2
DEFAULT_MODELS_DIR: Final[str] = "/opt/realesrgan/models"
UPSCALE_BIN:        Final[str] = "realesrgan-ncnn-vulkan"


class TextureRole(Enum):
    BASE_COLOR          = auto()  # sRGB colour   – AI upscale OK
    EMISSIVE            = auto()  # sRGB colour   – AI upscale OK
    NORMAL              = auto()  # XYZ vectors   – resize only
    METALLIC_ROUGHNESS  = auto()  # packed floats – resize only
    OCCLUSION           = auto()  # packed float  – resize only


# ── Classification tables ──────────────────────────────────────────────────────
# Long-form substrings (checked against full lowercased stem)
_NORMAL_SUB       = ("normal", "_nrm", "-nrm", "_nmap", "-nmap", "normalmap")
_METALROUGH_SUB   = ("metallicroughness", "metallic", "roughness",
                     "_orm", "-orm", "_mr", "-mr")
_OCCLUSION_SUB    = ("occlusion", "_occ", "-occ", "_ao", "-ao")
_EMISSIVE_SUB     = ("emissive", "_emi", "-emi", "_emit", "-emit")

# Short single-letter endings (RPM convention).
# -M / _M intentionally excluded: it is a male-mesh variant tag, not metallic.
_NORMAL_END       = ("-n", "_n")
_METALROUGH_END   = ("-r", "_r")
_EMISSIVE_END     = ("-e", "_e")


def classify_texture(image_name: str) -> TextureRole:
    """
    Return the PBR role of *image_name*.

    Strips Blender's deduplication suffix (.001, .002 …) before matching,
    handles both Wolf3D long-form names and RPM short-suffix names.
    """
    # Strip numeric dedup suffix added by Blender ("baseColor.001" → "baseColor")
    stem = image_name
    if "." in image_name:
        base, _, tail = image_name.rpartition(".")
        if tail.isdigit():
            stem = base

    lower = stem.lower()

    if any(k in lower for k in _NORMAL_SUB):      return TextureRole.NORMAL
    if any(k in lower for k in _METALROUGH_SUB):  return TextureRole.METALLIC_ROUGHNESS
    if any(k in lower for k in _OCCLUSION_SUB):   return TextureRole.OCCLUSION
    if any(k in lower for k in _EMISSIVE_SUB):    return TextureRole.EMISSIVE

    if any(lower.endswith(s) for s in _NORMAL_END):      return TextureRole.NORMAL
    if any(lower.endswith(s) for s in _METALROUGH_END):  return TextureRole.METALLIC_ROUGHNESS
    if any(lower.endswith(s) for s in _EMISSIVE_END):    return TextureRole.EMISSIVE

    return TextureRole.BASE_COLOR


def should_ai_upscale(role: TextureRole) -> bool:
    """True for colour maps; False for all encoded data maps."""
    return role in (TextureRole.BASE_COLOR, TextureRole.EMISSIVE)
