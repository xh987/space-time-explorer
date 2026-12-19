#!/usr/bin/env python3
"""Six v1 coat role-1 color-block/stripe maps and color cards.

These are texture designs, not independent tops. For each front-torso triangle,
world X/Y is interpolated into its own UV chart, so small/disconnected UV islands
do not break the design. Buttons, skin, hair and bright yellow seams are protected.
"""
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
import argparse
import os

DEFAULT_BASE = os.environ.get(
    'XINGYA_BASE_GLB',
    str(ROOT / 'uv/xingya-base-reference.glb'),
)
W = H = 2048
OW = OH = 1024

# id, base, accent, design kind, display name
TOPS = [
    ('b7-coat-cloud', '#74b9a5', '#f5edda', 'pockets', '云青研学衣'),
    ('b7-coat-orbit', '#5e83b8', '#f1cd68', 'placket', '星轨探索衣'),
    ('b7-coat-wave', '#4f9fb4', '#d9f0ec', 'stripes', '海浪条纹衣'),
    ('b7-coat-leaf', '#79a96b', '#f2e7bc', 'sidepanels', '叶脉拼色衣'),
    ('b7-coat-atom', '#8878b8', '#bfe7e2', 'pockets', '原子实验衣'),
    ('b7-coat-sun', '#d48a61', '#ffe6a3', 'yoke', '暖阳拼色衣'),
]


def read_glb(path):
    raw = path.read_bytes()
    n = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+n])
    off = 20+n
    nb = struct.unpack_from('<I', raw, off)[0]
    binary = raw[off+8:off+8+nb]

    def acc(i):
        a = doc['accessors'][i]
        v = doc['bufferViews'][a['bufferView']]
        start = v.get('byteOffset', 0)+a.get('byteOffset', 0)
        nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        fmt = {5126: 'f', 5125: 'I', 5123: 'H'}[a['componentType']]
        size = {5126: 4, 5125: 4, 5123: 2}[a['componentType']]
        stride = v.get('byteStride', nc*size)
        return [struct.unpack_from('<'+fmt*nc, binary, start+k*stride) for k in range(a['count'])]

    pr = doc['meshes'][0]['primitives'][0]
    image = doc['images'][0]
    view = doc['bufferViews'][image['bufferView']]
    start = view.get('byteOffset', 0)
    diffuse = Image.open(io.BytesIO(binary[start:start+view['byteLength']])).convert('RGB')
    return acc(pr['attributes']['POSITION']), acc(pr['attributes']['TEXCOORD_0']), [x[0] for x in acc(pr['indices'])], diffuse


def design_mask(kind, x, y):
    """World-space front-torso design; x/y in normalized avatar units.

    The front body narrows toward the shoulders.  Keep every motif inside that
    envelope so the sleeve/side triangles cannot receive large color blocks.
    """
    half_width = np.interp(y, [1.02, 1.30, 1.70, 2.12, 2.38, 2.50], [.53, .52, .49, .47, .40, .30])
    central = np.abs(x) < half_width
    ax = np.abs(x)
    if kind == 'pockets':
        # Pocket-edge piping rather than large filled rectangles.  The v1
        # pocket relief stays visible and small UV interruptions are harmless.
        in_x = (ax > .19) & (ax < .43)
        in_y = (y > 1.27) & (y < 1.52)
        border = in_x & in_y & ~((ax > .218) & (ax < .402) & (y > 1.298) & (y < 1.492))
        return central & border
    if kind == 'placket':
        # Two narrow orbit lines beside (not over) the original yellow opening.
        return central & (ax > .17) & (ax < .215) & (y > 1.69) & (y < 2.18)
    if kind == 'stripes':
        stripe = np.zeros_like(x, dtype=bool)
        for center in [1.30, 1.58, 1.86]:
            stripe |= (y > center) & (y < center+.032)
        return central & stripe
    if kind == 'sidepanels':
        return central & (ax > .315) & (ax < .385) & (y > 1.38) & (y < 2.00)
    if kind == 'yoke':
        # Hem line only; the hood/collar has separate UV islands and must not
        # inherit a jagged pale band.
        hem = (y > 1.055) & (y < 1.125)
        return central & hem
    return np.zeros_like(x, dtype=bool)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base_glb', nargs='?', default=DEFAULT_BASE)
    args = parser.parse_args()
    base_path = Path(args.base_glb).resolve()
    if not base_path.is_file():
        raise SystemExit(f'base GLB not found: {base_path}; pass XINGYA_BASE_GLB or argv[1]')
    pos, uv, idx, diffuse = read_glb(base_path)
    ys = [p[1] for p in pos]
    s = 4.15/(max(ys)-min(ys))
    ymin = min(ys)
    xc = (min(p[0] for p in pos)+max(p[0] for p in pos))/2
    zc = (min(p[2] for p in pos)+max(p[2] for p in pos))/2
    world = [((p[0]-xc)*s, (p[1]-ymin)*s, (p[2]-zc)*s) for p in pos]
    mask_img = Image.open(ROOT/'uv/xingya-lower-mask.png').convert('RGB')
    mask = np.asarray(mask_img)
    original = np.asarray(diffuse)
    tris = []
    for i in range(0, len(idx), 3):
        ids = idx[i:i+3]
        P = [world[k] for k in ids]
        U = [uv[k] for k in ids]
        cy = sum(p[1] for p in P)/3
        cz = sum(p[2] for p in P)/3
        cx = sum(p[0] for p in P)/3
        # Front body only: front-facing normal + a conservative central X/Y
        # envelope in design_mask.  Side/back sleeve islands must stay clean.
        nx = ((P[1][1]-P[0][1])*(P[2][2]-P[0][2])
              -(P[1][2]-P[0][2])*(P[2][1]-P[0][1]))
        nz = ((P[1][0]-P[0][0])*(P[2][1]-P[0][1])
              -(P[1][1]-P[0][1])*(P[2][0]-P[0][0]))
        normal_len = (nx*nx+nz*nz) ** .5 or 1.0
        front_facing = nz / normal_len > .48 and cz > .30
        if 1.00 < cy < 2.52 and front_facing and abs(cx) < .54:
            tris.append((P, U))
    print('front torso triangles', len(tris))

    for item_id, coat, accent, kind, name in TOPS:
        color = np.array([int(accent[i:i+2],16) for i in (1,3,5)], dtype=np.uint8)
        arr = np.zeros((OH, OW, 4), dtype=np.uint8)
        accepted = 0
        accepted_world = []
        for P, U in tris:
            # Match the reference renderer's ImageBitmap/Canvas UV convention:
            # CPU row = V * height for diffuse, mask and overlay alike.
            uvp = np.array([[u[0]*OW, u[1]*OH] for u in U])
            x0 = max(0, int(np.floor(min(uvp[:,0]))))
            x1 = min(OW-1, int(np.ceil(max(uvp[:,0]))))
            y0 = max(0, int(np.floor(min(uvp[:,1]))))
            y1 = min(OH-1, int(np.ceil(max(uvp[:,1]))))
            if x1 <= x0 or y1 <= y0:
                continue
            v0 = uvp[1]-uvp[0]
            v1 = uvp[2]-uvp[0]
            den = v0[0]*v1[1]-v0[1]*v1[0]
            if abs(den) < 1e-6:
                continue
            yy, xx = np.mgrid[y0:y1+1, x0:x1+1]
            vp = np.stack([xx-uvp[0,0], yy-uvp[0,1]], axis=-1)
            w1 = (vp[...,0]*v1[1]-vp[...,1]*v1[0])/den
            w2 = (v0[0]*vp[...,1]-v0[1]*vp[...,0])/den
            w0 = 1-w1-w2
            inside = (w1 >= -.002) & (w2 >= -.002) & (w0 >= -.002)
            wx = w0*P[0][0]+w1*P[1][0]+w2*P[2][0]
            wy = w0*P[0][1]+w1*P[1][1]+w2*P[2][1]
            pattern = inside & design_mask(kind, wx, wy)
            if not pattern.any():
                continue
            mx = np.minimum(W-1, xx*2)
            my = np.minimum(H-1, yy*2)
            role = mask[my, mx, 0] == 1
            rgb = original[my, mx]
            # Protect white buttons, skin and hair.  The original coat itself
            # is yellow, so a broad "protect yellow" rule would erase every
            # motif; the placket geometry is avoided spatially instead.
            gi, bi = rgb[...,1].astype(int), rgb[...,2].astype(int)
            neutral_or_skin = (gi-bi < 48) & (bi > gi*0.52)
            protect = ~neutral_or_skin
            write = pattern & role & protect
            block = arr[y0:y1+1, x0:x1+1]
            block[write] = [*color, 255]
            accepted += int(write.sum())
            if write.any() and len(accepted_world) < 3:
                ys, xs = np.where(write)
                accepted_world.append({'world': [float(wx[ys, xs].mean()), float(wy[ys, xs].mean())], 'uv': [float(xx[ys, xs].mean()/OW), float(1-yy[ys, xs].mean()/OH)], 'pixels': int(write.sum())})
        if os.environ.get('COAT_DEBUG'):
            print(item_id, 'sample projections', accepted_world)
        Image.fromarray(arr, 'RGBA').resize((W,H), Image.Resampling.LANCZOS).save(ROOT/'coat/overlays'/f'{item_id}-pattern.png', optimize=True)

        card = Image.new('RGB',(900,520),'#f1efe6')
        cd = ImageDraw.Draw(card)
        # PIL's bundled font is portable; cards are specs, not app UI.
        from PIL import ImageFont
        font_path = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
        if not Path(font_path).exists():
            font_path = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'
        title_font = ImageFont.truetype(font_path, 27) if Path(font_path).exists() else ImageFont.load_default()
        text_font = ImageFont.truetype(font_path, 20) if Path(font_path).exists() else ImageFont.load_default()
        cd.rounded_rectangle((36,36,864,484),radius=28,fill='#fbf8ee',outline='#d5cfbd',width=3)
        cd.text((70,66),f'{item_id} · {name}',font=title_font,fill='#34362f')
        cd.rectangle((70,125,250,305),fill=coat)
        cd.rectangle((270,125,450,305),fill=accent)
        # Simple schematic of the color-block placement.
        cd.rounded_rectangle((540,118,760,315),radius=42,fill=coat)
        if kind == 'pockets':
            cd.rectangle((558,220,625,282),fill=accent);cd.rectangle((675,220,742,282),fill=accent)
        elif kind == 'placket':
            cd.rectangle((637,135,663,300),fill=accent)
        elif kind == 'stripes':
            for yy in [160,195,230,265]:cd.rectangle((552,yy,748,yy+12),fill=accent)
        elif kind == 'sidepanels':
            cd.rectangle((540,170,585,290),fill=accent);cd.rectangle((715,170,760,290),fill=accent)
        elif kind == 'yoke':
            cd.rectangle((548,130,752,166),fill=accent);cd.rectangle((548,286,752,306),fill=accent)
        cd.text((70,330),'coat role=1 · no independent top mesh',font=text_font,fill='#34362f')
        cd.text((70,365),f'base {coat}',font=text_font,fill='#66675d')
        cd.text((270,365),f'accent {accent}',font=text_font,fill='#66675d')
        cd.text((70,415),'Front torso UV map · preserve AO / buttons / yellow seams',font=text_font,fill='#66675d')
        card.save(ROOT/'coat/cards'/f'{item_id}-card.png',optimize=True)
        print(item_id, 'accent pixels', accepted)


if __name__ == '__main__':
    main()
