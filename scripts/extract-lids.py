"""Takes the outlines of a few words out of the font Heavy Lids Dusk, into src/assets/lids/.

Usage: python scripts/extract-lids.py <HeavyLidsDusk.ttf>
Needs fontTools and uharfbuzz. The site draws these outlines itself (src/lib/lids.ts): a
browser redraws text with changed font axes on whole pixels, which looks jerky.
The files are never edited by hand: change WORDS and run this again.

What is written, in units of the font (2000 per em), y up from the baseline:
the fleece (axis FLCE) is baked in; `lids` is what the axis LIDS adds at 100; the tide
(axes TIDE and SWEL) is not written, because in this font it is a pure wave through x.
That is checked here.
"""
import json
import math
import sys
from pathlib import Path

import uharfbuzz as hb
from fontTools.ttLib import TTFont

# File: [text, fleece 0..100]
WORDS = {"finale": ["That's all.", 80], "missing": ["404", 100], "caption": ["not amused", 65], "llama": [":llama:", 0]}
TIDE = {"length": 2800, "height": 128}
OUT = Path(__file__).parent.parent / "src/assets/lids"

path = sys.argv[1]
font = TTFont(path)
glyf, gvar, order = font["glyf"], font["gvar"].variations, font.getGlyphOrder()
assert "avar" not in font and font["head"].unitsPerEm == 2000
colr = font["COLR"].table
paints = {record.BaseGlyph: record.Paint for record in colr.BaseGlyphList.BaseGlyphPaintRecord}
palette = ["#%02x%02x%02x" % (c.red, c.green, c.blue) for c in font["CPAL"].palettes[0]]


def deltas(name, axis, sign=1):
    region = {axis: (0.0, 1.0, 1.0) if sign > 0 else (-1.0, -1.0, 0.0)}
    for variation in gvar[name]:
        assert len(variation.axes) == 1, "a region over two axes"
        if variation.axes == region:
            assert None not in variation.coordinates
            return variation.coordinates
    return [(0, 0)] * (len(glyf[name].coordinates) + 4)


def quads(points, flags):
    """A contour as start, control, end, control, end ...; lines get a control in their middle."""
    middle = lambda a, b: [(p + q) / 2 for p, q in zip(a, b)]
    full = []
    for i, point in enumerate(points):
        full.append((point, flags[i]))
        after = (i + 1) % len(points)
        if flags[i] == flags[after]:
            full.append((middle(point, points[after]), not flags[i]))
    first = next(i for i, (_, on) in enumerate(full) if on)
    full = full[first:] + full[:first] + [full[first]]
    assert all(on == (i % 2 == 0) for i, (_, on) in enumerate(full))
    return [point for point, _ in full]


def shape(name, fleece):
    glyph = glyf[name]
    thick, lids = deltas(name, "FLCE"), deltas(name, "LIDS")
    for i, (x, y) in enumerate(glyph.coordinates):
        for sign in (1, -1):
            for axis, wave in (("TIDE", math.sin), ("SWEL", math.cos)):
                dx, dy = deltas_of[name, axis, sign][i] if (name, axis, sign) in deltas_of else deltas_of.setdefault((name, axis, sign), deltas(name, axis, sign))[i]
                assert dx == 0 and abs(dy - sign * TIDE["height"] * wave(2 * math.pi * x / TIDE["length"])) < 1.01
    rest, sink, start = [], [], 0
    for end in glyph.endPtsOfContours:
        points = [
            [x + thick[i][0] * fleece / 100, y + thick[i][1] * fleece / 100, *lids[i]]
            for i, (x, y) in list(enumerate(glyph.coordinates))[start : end + 1]
        ]
        flags = [bool(flag & 1) for flag in glyph.flags[start : end + 1]]
        path = quads(points, flags)
        rest.append([round(value, 1) for point in path for value in point[:2]])
        sink.append([round(value, 1) for point in path for value in point[2:]])
        start = end + 1
    tidy = lambda paths: [[int(v) if v == int(v) else v for v in p] for p in paths]
    return {"rest": tidy(rest), **({"lids": tidy(sink)} if any(map(any, sink)) else {})}


def fill(paint):
    if paint.getFormatName() == "PaintSolid":
        color = palette[paint.PaletteIndex]
        return {"color": color + ("%02x" % round(paint.Alpha * 255) if paint.Alpha < 1 else "")}
    assert paint.getFormatName() == "PaintLinearGradient" and paint.x0 == paint.x1
    return {"from": paint.y0, "to": paint.y1, "stops": [[round(s.StopOffset, 2), palette[s.PaletteIndex]] for s in paint.ColorLine.ColorStop]}


def layers(name, fleece):
    paint = paints[name]
    parts = [paint]
    if paint.getFormatName() == "PaintColrLayers":
        parts = colr.LayerList.Paint[paint.FirstLayerIndex : paint.FirstLayerIndex + paint.NumLayers]
    return [{**fill(part.Paint), **shape(part.Glyph, fleece)} for part in parts]


deltas_of = {}
face = hb.Font(hb.Face(hb.Blob.from_file_path(path)))
OUT.mkdir(exist_ok=True)
for file, (text, fleece) in WORDS.items():
    face.set_variations({"FLCE": fleece})
    buffer = hb.Buffer()
    buffer.add_str(text)
    buffer.guess_segment_properties()
    # Letters stay single, so that each can sleep by itself; the llama is one ligature.
    hb.shape(face, buffer, {"liga": file == "llama"})
    pen, glyphs = 0, []
    for info, position in zip(buffer.glyph_infos, buffer.glyph_positions):
        name = order[info.codepoint]
        if name in paints and glyf[name].numberOfContours or name == "llama":
            glyphs.append({"x": pen + position.x_offset, "width": position.x_advance, "layers": layers(name, fleece)})
        print(file, name, pen)
        pen += position.x_advance
    (OUT / f"{file}.json").write_text(json.dumps({"width": pen, "glyphs": glyphs}, separators=(",", ":")) + "\n", newline="\n")
