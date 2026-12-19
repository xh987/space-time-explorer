#!/usr/bin/env python3
"""离线给 xingya-mask.png 增加 role 5（头发区域）。

- 输入：仓库内 src/static/xingya-base.glb（取其 baseColor diffuse）与 src/static/xingya-mask.png。
- 规则：只在脸部 UV 岛头发 ROI 内、且原 role == 0 的像素中，按棕色明暗 + 8 邻域连通域提取头发；
  role 0/1-4 的其余像素保持不变；重复执行幂等（先把已有 role 5 视为 0 再提取）。
- 输出：更新 src/static/xingya-mask.png；对比图写到 reports/dev/xingya-beta9/offline/。
"""
import collections
import json
import os
import struct
import sys
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../..'))
MASK_PATH = os.path.join(ROOT, 'src/static/xingya-mask.png')
GLB_PATH = os.path.join(ROOT, 'src/static/xingya-base.glb')
OUT_DIR = os.path.dirname(os.path.abspath(__file__))

# 头发 ROI（2048 贴图坐标，face 岛内；不覆盖 1-4 role 区域）
ROI = (470, 560, 1160, 1170)
ROLE_COLORS = {0: (90, 90, 90), 1: (70, 200, 120), 2: (70, 120, 230), 3: (160, 100, 60), 4: (255, 230, 60), 5: (235, 80, 170)}


def extract_diffuse():
    with open(GLB_PATH, 'rb') as fh:
        data = fh.read()
    magic, _ver, _length = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF'
    off = 12
    json_len, json_type = struct.unpack_from('<I4s', data, off)
    assert json_type == b'JSON'
    gltf = json.loads(data[off + 8: off + 8 + json_len])
    bin_off = off + 8 + json_len
    bin_len, bin_type = struct.unpack_from('<I4s', data, bin_off)
    assert bin_type == b'BIN\x00'
    bin_data = data[bin_off + 8: bin_off + 8 + bin_len]

    mat = gltf['materials'][0]
    tex_index = mat['pbrMetallicRoughness']['baseColorTexture']['index']
    tex = gltf['textures'][tex_index]
    img = gltf['images'][tex.get('source', 0)]
    bv = gltf['bufferViews'][img['bufferView']]
    raw = bin_data[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']]
    import io
    return Image.open(io.BytesIO(raw)).convert('RGB')


def is_hair_color(r, g, b):
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if lum >= 170:
        return False
    # 棕色系：红 > 绿 > 蓝，且与皮肤/亮黄/红边/蓝色区分
    if r > 205 or g > 150 or b > 135:
        return False
    if not (6 <= r - g <= 85 and -4 <= g - b <= 48 and r - b >= 14):
        return False
    # 排除偏红/偏紫（眼眶边、红边）
    if g - b < 0 and r - g < 22:
        return False
    return True


def build():
    diffuse = extract_diffuse()
    dp = diffuse.load()
    mask = Image.open(MASK_PATH).convert('RGB')
    W, H = mask.size
    mp = mask.load()
    x0, y0, x1, y1 = ROI
    rw, rh = x1 - x0, y1 - y0
    cand = bytearray(rw * rh)
    for y in range(y0, y1):
        for x in range(x0, x1):
            role = mp[x, y][0]
            if role == 5:
                role = 0
            if role != 0:
                continue
            r, g, b = dp[x, y]
            if is_hair_color(r, g, b):
                cand[(y - y0) * rw + (x - x0)] = 1

    # 8 邻域连通域，保留最大头发主体；再并入面积 >= 40 的邻近发束
    seen = bytearray(rw * rh)
    comps = []
    for y in range(rh):
        for x in range(rw):
            i = y * rw + x
            if not cand[i] or seen[i]:
                continue
            stack = [(x, y)]
            seen[i] = 1
            pts = []
            while stack:
                cx, cy = stack.pop()
                pts.append((cx, cy))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        if dx == 0 and dy == 0:
                            continue
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < rw and 0 <= ny < rh:
                            ni = ny * rw + nx
                            if cand[ni] and not seen[ni]:
                                seen[ni] = 1
                                stack.append((nx, ny))
            comps.append(pts)
    comps.sort(key=len, reverse=True)
    print('components:', [len(c) for c in comps[:12]])
    keep = bytearray(rw * rh)
    # 主连通域 + 面积 >= 800 的大发束；保留发丝间小缝会在运行时靠颜色混合自然过渡
    for pts in comps:
        if len(pts) < 800:
            break
        # 只保留与最大主体边界距离不太远的（避免远处杂点）；当前 ROI 内理论上只有头发主体
        for x, y in pts:
            keep[y * rw + x] = 1

    # 形态学闭运算（半径 1）填掉发丝内 1-2px 小洞；再删除孤立小噪点
    def dilate(buf):
        out = bytearray(rw * rh)
        for y in range(rh):
            for x in range(rw):
                if not buf[y * rw + x]:
                    continue
                for dy in (-1, 0, 1):
                    ny = y + dy
                    if ny < 0 or ny >= rh:
                        continue
                    for dx in (-1, 0, 1):
                        nx = x + dx
                        if 0 <= nx < rw:
                            out[ny * rw + nx] = 1
        return out

    def erode(buf):
        out = bytearray(rw * rh)
        for y in range(rh):
            for x in range(rw):
                if not buf[y * rw + x]:
                    continue
                ok = True
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        nx, ny = x + dx, y + dy
                        if nx < 0 or nx >= rw or ny < 0 or ny >= rh or not buf[ny * rw + nx]:
                            ok = False
                            break
                    if not ok:
                        break
                if ok:
                    out[y * rw + x] = 1
        return out

    # 不扩张到非 role0 或非头发颜色很远的位置：先闭运算，再与候选膨胀相交
    closed = erode(dilate(keep))
    near = dilate(keep)
    for i in range(rw * rh):
        if closed[i]:
            keep[i] = 1
        elif near[i] and cand[i]:
            keep[i] = 1
    # 删除闭运算后仍孤立的小连通域
    seen = bytearray(rw * rh)
    cleaned = bytearray(rw * rh)
    for y in range(rh):
        for x in range(rw):
            i = y * rw + x
            if not keep[i] or seen[i]:
                continue
            stack = [(x, y)]
            seen[i] = 1
            pts = []
            while stack:
                cx, cy = stack.pop()
                pts.append((cx, cy))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < rw and 0 <= ny < rh:
                            ni = ny * rw + nx
                            if keep[ni] and not seen[ni]:
                                seen[ni] = 1
                                stack.append((nx, ny))
            if len(pts) >= 200:
                for px, py in pts:
                    cleaned[py * rw + px] = 1

    # 写回：仅 role 0/5 且被选中的像素改为 5，其他像素保持原值
    changed = 0
    new_mask = mask.copy()
    np_ = new_mask.load()
    for y in range(y0, y1):
        for x in range(x0, x1):
            if not cleaned[(y - y0) * rw + (x - x0)]:
                # 清掉旧 role5（幂等重跑）
                if mp[x, y][0] == 5:
                    np_[x, y] = (0, 0, 0)
                continue
            role = mp[x, y][0]
            if role == 5:
                role = 0
            if role == 0:
                np_[x, y] = (5, 0, 0)
                changed += 1

    # 保存前后对比图（先备份原图到 offline）
    before_path = os.path.join(OUT_DIR, 'xingya-mask-before.png')
    if not os.path.exists(before_path):
        mask.save(before_path)

    # 统计与对比图
    def stats(img):
        cnt = collections.Counter()
        p = img.load()
        for y in range(H):
            for x in range(W):
                cnt[p[x, y][0]] += 1
        total = W * H
        return {k: v / total * 100 for k, v in sorted(cnt.items())}

    before = Image.open(before_path).convert('RGB')
    # before 仅映射 0-4（若已有 5 归并到 0）
    bp = before.load()
    for y in range(H):
        for x in range(W):
            if bp[x, y][0] == 5:
                bp[x, y] = (0, 0, 0)
    new_mask.save(MASK_PATH)
    after = Image.open(MASK_PATH).convert('RGB')

    def colorize(img, scale=2):
        out = Image.new('RGB', (W // scale, H // scale))
        op = out.load()
        p = img.load()
        for y in range(0, H, scale):
            for x in range(0, W, scale):
                op[x // scale, y // scale] = ROLE_COLORS.get(p[x, y][0], (255, 0, 255))
        return out

    cb, ca = colorize(before), colorize(after)
    side = Image.new('RGB', (cb.width * 2, cb.height))
    side.paste(cb, (0, 0))
    side.paste(ca, (cb.width, 0))
    side.save(os.path.join(OUT_DIR, 'mask-before-after.png'))

    # 脸部 ROI 叠加图（diffuse 上叠 role5 半透明洋红）
    face_box = (450, 600, 1150, 1100)
    overlays = []
    for img in (before, after):
        crop = diffuse.crop(face_box).convert('RGB')
        p = img.load()
        op = crop.load()
        w, h = crop.size
        for yy in range(h):
            ay = face_box[1] + yy
            for xx in range(w):
                ax = face_box[0] + xx
                if p[ax, ay][0] == 5:
                    r, g, b = op[xx, yy]
                    op[xx, yy] = (int(r * 0.35 + 235 * 0.65), int(g * 0.35 + 80 * 0.65), int(b * 0.35 + 170 * 0.65))
        overlays.append(crop)
    roi_side = Image.new('RGB', (overlays[0].width * 2, overlays[0].height))
    roi_side.paste(overlays[0], (0, 0))
    roi_side.paste(overlays[1], (overlays[0].width, 0))
    roi_side.save(os.path.join(OUT_DIR, 'hair-role5-before-after.png'))

    print('changed pixels (role5):', changed)
    print('before roles %:', {k: round(v, 3) for k, v in stats(before).items()})
    print('after  roles %:', {k: round(v, 3) for k, v in stats(after).items()})
    print('mask bytes:', os.path.getsize(MASK_PATH))


if __name__ == '__main__':
    build()
