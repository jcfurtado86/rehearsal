# rpm-enhance

Upscale **Ready Player Me** `.glb` avatar textures using RealESRGAN, run entirely through Blender's headless Python pipeline.

https://models.readyplayer.me/699271fb05b43df7aa7ce9b0.glb?quality=high&morphTargets=Oculus Visemes

## How it works

```
avatar.glb ──► Blender (import) ──► extract textures ──► upscale ──► re-export ──► enhanced.glb
```

### Smart texture routing

RPM avatars contain several PBR texture types. Applying AI upscaling to all of them blindly would **corrupt** the model:

| Texture type        | Content                                            | Strategy                |
| ------------------- | -------------------------------------------------- | ----------------------- |
| `baseColor`         | sRGB colour                                        | **RealESRGAN** (AI) ✔   |
| `emissive`          | sRGB colour                                        | **RealESRGAN** (AI) ✔   |
| `normal`            | XYZ surface vectors encoded as RGB                 | **Lanczos** resize only |
| `metallicRoughness` | Packed data (R=occlusion, G=roughness, B=metallic) | **Lanczos** resize only |
| `occlusion`         | Greyscale ambient occlusion                        | **Lanczos** resize only |

Normal and data maps must never be AI-upscaled because the model would hallucinate fake detail on what is actually numerical vector/scalar data, corrupting lighting and PBR shading.

---

## Installation

### Requirements

- Python ≥ 3.10
- [Blender](https://www.blender.org/download/) (≥ 4.0, in PATH or passed via `--blender`)
- [realesrgan-ncnn-vulkan](https://github.com/xinntao/Real-ESRGAN-ncnn-vulkan/releases) (in PATH)
- Model files in `/opt/realesrgan/models` (or set `--models-dir`)

```bash
# Install Python deps (recommended: uv)
uv pip install -e .

# Or with pip
pip install typer rich Pillow
```

### Model files

Download the model files from the [Real-ESRGAN releases](https://github.com/xinntao/Real-ESRGAN-ncnn-vulkan/releases) and place `.bin` + `.param` pairs in your models directory.

---

## Usage

### Enhance a GLB

```bash
# Default (realesrgan-x4plus, 2× scale) — recommended for RPM realism
python main.py enhance avatar.glb enhanced.glb

# 4× upscale for maximum quality (larger output, slower)
python main.py enhance avatar.glb enhanced.glb --scale 4

# Anime/toon style avatars
python main.py enhance avatar.glb enhanced.glb --model realesrgan-x4plus-anime

# Custom Blender path
python main.py enhance avatar.glb enhanced.glb --blender /snap/blender/current/blender

# Show all Blender output (useful for debugging)
python main.py enhance avatar.glb enhanced.glb --verbose
```

### List available models

```bash
python main.py models
```

---

## Available models

| Model                             | Best for                                   |
| --------------------------------- | ------------------------------------------ |
| `realesrgan-x4plus` ← **default** | Skin, face, photorealistic detail          |
| `realesrgan-x4plus-anime`         | Toon/stylised avatars, clean edges         |
| `realesr-animevideov3`            | Fastest, good general quality              |
| `realesrnet-x4plus`               | Noisy or highly compressed source textures |

---

## Project structure

```
rpm_enhance/
├── main.py                          # Entry point: dispatches CLI vs Blender runtime
├── pyproject.toml
│
├── core/
│   ├── config.py                    # Constants, model registry, texture-role classification
│   └── upscaler.py                  # TextureUpscaler: AI + Lanczos strategies
│
├── blender_runtime/
│   └── pipeline.py                  # bpy pipeline (only imported inside Blender)
│
└── cli/
    └── app.py                       # Typer CLI commands: enhance, models
```

---

## Tips for RPM realism

1. **Use `--scale 2` first.** RPM textures default to 256×256–1024×1024. A 2× pass already yields a dramatic improvement and keeps file sizes reasonable.

2. **`realesrgan-x4plus` vs `realesr-animevideov3`:** The `x4plus` model is trained on photographic data and reconstructs convincing skin pore-level detail. The `animevideov3` model is faster and produces slightly softer results — better for the stylised RPM look.

3. **Normal maps stay clean.** This pipeline never feeds normal maps into RealESRGAN. Running an AI upscaler on encoded vector data produces incorrect surface normals which break lighting. Lanczos is the right choice there.

4. **Output GLB size.** Upscaling 2× doubles each texture dimension, quadrupling pixel count. A typical RPM GLB (~3 MB) will grow to ~8–15 MB after 2× upscaling. Use `--scale 2` for web/mobile targets and `--scale 4` only for high-end standalone renders.

5. **Requesting higher-res textures from RPM directly.** Before upscaling, consider requesting the avatar with `textureAtlas=4096` and `quality=high` from the RPM REST API — this gives you sharper source textures to start from.

---

## Troubleshooting

| Error                                         | Cause                                      | Fix                                                      |
| --------------------------------------------- | ------------------------------------------ | -------------------------------------------------------- |
| `TypeError: expected a string enum, not bool` | Old script using `export_materials=True`   | Fixed in this version — use `export_image_format="AUTO"` |
| `ERROR: Image "" not available`               | Unnamed packed images (render layers etc.) | Fixed — these are now skipped gracefully                 |
| `realesrgan-ncnn-vulkan: not found`           | Binary not in PATH                         | `export PATH=$PATH:/path/to/realesrgan`                  |
| Blender exits with code 1                     | Import/export error                        | Run with `--verbose` to see full Blender output          |
