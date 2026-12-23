"""Draws the app icons: Kili, an original green parrot. Run: python scripts/make-icons.py"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
SCALE = 4  # draw large, then shrink, for smooth edges


def draw(size: int, pad: float) -> Image.Image:
    s = size * SCALE
    img = Image.new("RGB", (s, s), "#fff3c4")
    d = ImageDraw.Draw(img)

    def box(x0, y0, x1, y1):
        inner = 1 - 2 * pad
        return [(pad + x0 * inner) * s, (pad + y0 * inner) * s,
                (pad + x1 * inner) * s, (pad + y1 * inner) * s]

    def pts(*xy):
        inner = 1 - 2 * pad
        return [((pad + x * inner) * s, (pad + y * inner) * s) for x, y in xy]

    d.ellipse(box(0.22, 0.52, 0.66, 0.97), fill="#0f8a5f")  # body
    d.ellipse(box(0.18, 0.12, 0.80, 0.74), fill="#18b07a")  # head
    d.polygon(pts((0.40, 0.14), (0.50, 0.00), (0.53, 0.14)), fill="#18b07a")  # tuft
    d.polygon(pts((0.52, 0.14), (0.66, 0.04), (0.63, 0.19)), fill="#f2a900")
    d.pieslice(box(0.58, 0.30, 0.95, 0.72), 270, 90, fill="#f25c3b")  # beak
    d.polygon(pts((0.74, 0.60), (0.86, 0.63), (0.72, 0.72)), fill="#c63b22")
    d.ellipse(box(0.44, 0.27, 0.66, 0.49), fill="#ffffff")  # eye
    d.ellipse(box(0.53, 0.33, 0.63, 0.43), fill="#1c1c28")
    d.ellipse(box(0.57, 0.35, 0.60, 0.38), fill="#ffffff")
    return img.resize((size, size), Image.LANCZOS)


OUT.mkdir(parents=True, exist_ok=True)
draw(192, 0.04).save(OUT / "icon-192.png", optimize=True)
draw(512, 0.04).save(OUT / "icon-512.png", optimize=True)
draw(512, 0.14).save(OUT / "icon-maskable-512.png", optimize=True)
