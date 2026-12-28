"""
Pre-procesa y reescala texturas 4K del Alien de Unity a texturas ligeras (512/1024px)
para empaquetado web en Blender CLI sin quemar tokens ni ancho de banda.
"""

import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
ALIEN_TEX_DIR = os.path.join(ROOT, "PROJECT", "DOMO_GAME_1", "Assets", "Alien", "Textures")
MEDIA_IMG_DIR = os.path.join(ROOT, "ASSETS", "MEDIA", "IMAGES")
CTRL_IMG = os.path.join(ROOT, "Fontend-Umbra", "ASSETS", "Gemini_Generated_Image_811k2z811k2z811k.jfif")

PROJ_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TMP_TEX_DIR = os.path.join(PROJ_DIR, "scripts", "tmp_tex")
PUB_TEX_DIR = os.path.join(PROJ_DIR, "public", "textures")

os.makedirs(TMP_TEX_DIR, exist_ok=True)
os.makedirs(PUB_TEX_DIR, exist_ok=True)

PARTS = [
    ("Body_MAT", 1024, 512),
    ("Details_MAT", 768, 512),
    ("Tentacles_MAT", 768, 512),
    ("Back_Details_MAT", 512, 256),
    ("Claws_MAT", 512, 256),
    ("Eye_Exterior_MAT", 512, 512),
    ("Eye_MAT", 512, 256),
]


def resize_save(src_path, dst_path, size, quality=85):
    im = Image.open(src_path).convert("RGB")
    im = im.resize((size, size), Image.Resampling.LANCZOS)
    im.save(dst_path, "JPEG", quality=quality, optimize=True)


def main():
    print("Optimizando texturas del Alien...")
    for mat_name, albedo_sz, norm_sz in PARTS:
        albedo_src = os.path.join(
            ALIEN_TEX_DIR, f"alien_Final_{mat_name}_AlbedoTransparency_Utility - sRGB - Texture.png"
        )
        norm_src = os.path.join(
            ALIEN_TEX_DIR, f"alien_Final_{mat_name}_Normal_Utility - Raw.png"
        )
        if os.path.exists(albedo_src):
            resize_save(albedo_src, os.path.join(TMP_TEX_DIR, f"{mat_name}_albedo.jpg"), albedo_sz, quality=84)
        if os.path.exists(norm_src):
            resize_save(norm_src, os.path.join(TMP_TEX_DIR, f"{mat_name}_normal.jpg"), norm_sz, quality=82)

    print("Optimizando fondos espaciales y preview de controlador...")
    space_im = Image.open(os.path.join(MEDIA_IMG_DIR, "Space TEX.jpg")).convert("RGB")
    space_im.resize((1280, 1280), Image.Resampling.LANCZOS).save(
        os.path.join(PUB_TEX_DIR, "space-bg.jpg"), "JPEG", quality=86, optimize=True
    )

    neb_im = Image.open(os.path.join(MEDIA_IMG_DIR, "cubemap_variation_1.jpg")).convert("RGB")
    nw, nh = neb_im.size
    neb_tile = neb_im.crop((int(nw * 0.50), int(nh * 0.34), int(nw * 0.74), int(nh * 0.66)))
    neb_tile.resize((1024, 1024), Image.Resampling.LANCZOS).save(
        os.path.join(PUB_TEX_DIR, "nebula-bg.jpg"), "JPEG", quality=86, optimize=True
    )

    if os.path.exists(CTRL_IMG):
        ctrl = Image.open(CTRL_IMG).convert("RGB")
        ctrl.resize((860, 480), Image.Resampling.LANCZOS).save(
            os.path.join(PUB_TEX_DIR, "controller-preview.jpg"), "JPEG", quality=88, optimize=True
        )

    print("Texturas listas en:", TMP_TEX_DIR, "y", PUB_TEX_DIR)


if __name__ == "__main__":
    main()
