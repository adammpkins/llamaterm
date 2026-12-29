"""Exports the logo's round badge at the exact sizes the site shows, into src/assets/logo/.

Usage: python scripts/export-mark.py <docs/brand/sizes/badge-1024.png of the lt repo>
Needs Pillow. The mark is only ever scaled, never redrawn.
"""
import sys
from pathlib import Path

from PIL import Image

# 42, 48 and 72 CSS pixels (--mark-* in src/styles/tokens.css), times 1, 2 and 3.
SIZES = (42, 48, 72, 84, 96, 126, 144, 216)
OUT = Path(__file__).parent.parent / "src/assets/logo"

badge = Image.open(sys.argv[1]).convert("RGBA").convert("RGBa")  # premultiplied: no dark or light rim
OUT.mkdir(exist_ok=True)
for size in SIZES:
    badge.resize((size, size), Image.LANCZOS).convert("RGBA").save(OUT / f"mark-{size}.png", optimize=True)
