#!/usr/bin/env python3
"""Turn a source photo into the blurred hero backgrounds the site uses.

Optional helper: the site itself has no build step. Run this only when you
swap the hero photo, then commit the files it writes to images/.

    pip install Pillow
    python3 tools/make_images.py                 # uses background-site.jpg
    python3 tools/make_images.py my-photo.jpg --blur 0.005 --focus-x 0.4

Writes:
    images/hero-wide.webp  1600x900 landscape (tablets/desktops)
    images/hero-tall.webp  720x1280 portrait crop (phones)
    images/hero-tall.jpg   720x1280 JPEG fallback for very old browsers

The source photo itself is git-ignored: only the blurred copies are published.

The blur is baked into the files instead of done with CSS `filter: blur()`:
blurred images compress to a fraction of the size, and the browser doesn't
have to re-blur a full-screen layer while scrolling.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

try:
    from PIL import Image, ImageFilter, ImageOps
except ImportError:
    sys.exit("Pillow is required: pip install Pillow")

ROOT = Path(__file__).resolve().parent.parent

WIDE_SIZE = (1600, 900)    # 16:9
TALL_SIZE = (720, 1280)    # 9:16
WEBP_QUALITY = 82
JPEG_QUALITY = 78


def crop_to_ratio(img: Image.Image, ratio: float, focus_x: float, focus_y: float) -> Image.Image:
    """Crop to width/height == ratio. focus_x/focus_y (0..1) pick which part
    survives: 0 keeps the left/top edge, 0.5 the middle, 1 the right/bottom."""
    w, h = img.size
    if w / h > ratio:  # too wide: trim the sides
        new_w = round(h * ratio)
        left = round((w - new_w) * focus_x)
        return img.crop((left, 0, left + new_w, h))
    new_h = round(w / ratio)  # too tall: trim top/bottom
    top = round((h - new_h) * focus_y)
    return img.crop((0, top, w, top + new_h))


def blurred(crop: Image.Image, size: tuple[int, int], source_radius: float) -> Image.Image:
    """Resize a crop to `size` and blur it by `source_radius` source-photo pixels.

    The radius is converted to output pixels so the wide and tall versions look
    equally soft even though they're scaled down by different amounts.
    """
    out = crop.resize(size, Image.Resampling.LANCZOS)
    return out.filter(ImageFilter.GaussianBlur(radius=source_radius * size[0] / crop.width))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("source", nargs="?", default=ROOT / "background-site.jpg", type=Path,
                        help="source photo (default: background-site.jpg at the repo root)")
    parser.add_argument("--out", default=ROOT / "images", type=Path,
                        help="output folder (default: images/)")
    parser.add_argument("--blur", default=0.003, type=float,
                        help="blur radius as a fraction of the photo's long side (default: 0.003)")
    parser.add_argument("--focus-x", default=0.5, type=float,
                        help="where to crop horizontally: 0 = left, 1 = right (default: 0.5)")
    parser.add_argument("--focus-y", default=0.5, type=float,
                        help="where to crop vertically: 0 = top, 1 = bottom (default: 0.5)")
    args = parser.parse_args()

    if not args.source.is_file():
        sys.exit(f"Source photo not found at {args.source}. Pass a path: "
                 f"python3 tools/make_images.py path/to/photo.jpg")
    if not (0 <= args.focus_x <= 1 and 0 <= args.focus_y <= 1):
        sys.exit("--focus-x and --focus-y must be between 0 and 1")

    args.out.mkdir(parents=True, exist_ok=True)
    # exif_transpose applies the phone's rotation flag; converting to RGB
    # and re-encoding drops all metadata (EXIF, GPS) from the outputs.
    src = ImageOps.exif_transpose(Image.open(args.source)).convert("RGB")

    focus = (args.focus_x, args.focus_y)
    radius = args.blur * max(src.size)
    wide = blurred(crop_to_ratio(src, WIDE_SIZE[0] / WIDE_SIZE[1], *focus), WIDE_SIZE, radius)
    tall = blurred(crop_to_ratio(src, TALL_SIZE[0] / TALL_SIZE[1], *focus), TALL_SIZE, radius)

    outputs = {
        "hero-wide.webp": lambda p: wide.save(p, "WEBP", quality=WEBP_QUALITY, method=6),
        "hero-tall.webp": lambda p: tall.save(p, "WEBP", quality=WEBP_QUALITY, method=6),
        "hero-tall.jpg": lambda p: tall.save(p, "JPEG", quality=JPEG_QUALITY,
                                             optimize=True, progressive=True),
    }
    for name, save in outputs.items():
        path = args.out / name
        save(path)
        print(f"wrote {path.relative_to(ROOT) if path.is_relative_to(ROOT) else path}"
              f"  ({path.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
