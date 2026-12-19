#!/usr/bin/env python3
"""Create a design-only lower-body supplement mask for Xingya v1.

Usage:
  python3 build-lower-mask.py XINGYA_BASE.glb XINGYA_MASK.png XINGYA_DIFFUSE.jpg OUT.png

The original mask file is never overwritten. Measured lower-body triangles may
correct mislabeled coat=1 islands below the coat hem; other role IDs outside the
lower-body candidate regions are preserved. Trouser candidates additionally
require original pants=2 or blue cloth. Triangles crossing a UV seam are skipped.
"""
import argparse
import json
import struct
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]


def read_glb(path):
    raw = Path(path).read_bytes()
    length = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20 + length])
    offset = 20 + length
    bin_length = struct.unpack_from('<I', raw, offset)[0]
    binary = raw[offset + 8:offset + 8 + bin_length]

    def accessor(index):
        acc = doc['accessors'][index]
        view = doc['bufferViews'][acc['bufferView']]
        start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
        components = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[acc['type']]
        fmt = {5126: 'f', 5125: 'I', 5123: 'H'}[acc['componentType']]
        size = {5126: 4, 5125: 4, 5123: 2}[acc['componentType']]
        stride = view.get('byteStride', components * size)
        return [struct.unpack_from('<' + fmt * components, binary, start + i * stride)
                for i in range(acc['count'])]

    prim = doc['meshes'][0]['primitives'][0]
    return accessor(prim['attributes']['POSITION']), accessor(prim['attributes']['TEXCOORD_0']), accessor(prim['indices'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base_glb', nargs='?', default=str(ROOT / 'uv/xingya-base-reference.glb'))
    parser.add_argument('original_mask', nargs='?', default=str(ROOT / 'uv/xingya-mask-original.png'))
    parser.add_argument('diffuse', nargs='?', default=str(ROOT / 'uv/xingya-base-diffuse.jpg'))
    parser.add_argument('output', nargs='?', default=str(ROOT / 'uv/xingya-lower-mask.png'))
    args = parser.parse_args()
    base_path, mask_path, diffuse_path, out_path = args.base_glb, args.original_mask, args.diffuse, args.output
    positions, uvs, indices = read_glb(base_path)
    ys = [p[1] for p in positions]
    ymin, ymax = min(ys), max(ys)
    scale = 4.15 / (ymax - ymin)
    heights = [(p[1] - ymin) * scale for p in positions]

    mask = Image.open(mask_path).convert('RGB')
    diffuse = Image.open(diffuse_path).convert('RGB')
    if mask.size != diffuse.size:
        raise ValueError('mask and diffuse must match')
    w, h = mask.size
    region = Image.new('L', (w, h), 0)
    draw = ImageDraw.Draw(region)
    flat = [i[0] for i in indices]
    for i in range(0, len(flat), 3):
        ids = flat[i:i + 3]
        mean_y = sum(heights[k] for k in ids) / 3
        if mean_y > 1.03:
            continue
        # Keep the same UV-to-CPU-row convention as the reference renderer
        # (row = V * height); never flip mask independently of diffuse.
        points = [(uvs[k][0] * w, uvs[k][1] * h) for k in ids]
        xs = [p[0] for p in points]
        ys2 = [p[1] for p in points]
        if max(xs) - min(xs) > w * 0.45 or max(ys2) - min(ys2) > h * 0.45:
            continue
        value = 3 if mean_y < 0.68 else 2
        draw.polygon(points, fill=value)

    source = mask.load()
    colors = diffuse.load()
    areas = region.load()
    out = mask.copy()
    target = out.load()
    added = {2: 0, 3: 0}
    for y in range(h):
        for x in range(w):
            area = areas[x, y]
            if area == 0:
                continue
            original = source[x, y][0]
            r, g, b = colors[x, y]
            blue = b > 85 and b > r * 1.22 and b > g * 1.03
            yellow = r > 150 and g > 130 and b < r * 0.82 and r - b > 45
            # The original UV mask mislabels some blue trouser and red boot
            # pixels as coat=1. Boot triangles are wholly below the coat hem,
            # so the measured boot region wins. Trouser triangles additionally
            # require original pants=2 or the blue cloth color, preserving the
            # yellow coat hem that shares the same vertical interval.
            part = None
            if area == 3 and not yellow:
                part = 3
            elif area == 2 and not yellow and (original == 2 or blue):
                part = 2
            if part and original != part:
                target[x, y] = (part, 0, 0)
                added[part] += 1
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    out.save(out_path)
    print(json.dumps({'output': out_path, 'size': [w, h], 'addedPixels': added}, ensure_ascii=False))


if __name__ == '__main__':
    main()
