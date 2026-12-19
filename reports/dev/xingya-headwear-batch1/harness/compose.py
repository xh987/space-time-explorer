#!/usr/bin/env python3
"""把 run-review.mjs 输出的单张截图合成为对比表（README/报告引用）。"""
from PIL import Image, ImageDraw
import os, glob

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
S = os.path.join(ROOT, 'screenshots')
IDS = ['hat-paper-boat', 'hat-magnifier', 'hat-hourglass', 'hat-rain-cloud', 'helm-diver', 'hat-rocket', 'hat-lighthouse', 'hat-moon-cradle']
SHORT = {'hat-paper-boat': 'paper-boat', 'hat-magnifier': 'magnifier', 'hat-hourglass': 'hourglass', 'hat-rain-cloud': 'rain-cloud',
         'helm-diver': 'helm-diver', 'hat-rocket': 'rocket', 'hat-lighthouse': 'lighthouse', 'hat-moon-cradle': 'moon-cradle'}
ANGLES = [('front', 'front'), ('45', 'side45'), ('side', 'side')]
FONT = ImageFont = None


def load(p):
    im = Image.open(p).convert('RGBA')
    bg = Image.new('RGBA', im.size, (241, 239, 230, 255))
    bg.alpha_composite(im)
    return bg.convert('RGB')


def label(draw, xy, text):
    draw.rectangle([xy[0], xy[1], xy[0] + max(len(text) * 7 + 8, 60), xy[1] + 18], fill=(255, 255, 255))
    draw.text((xy[0] + 4, xy[1] + 3), text, fill=(20, 20, 20))


def sheet_row(paths, labels, cell, out, pad=6):
    w = len(paths) * (cell + pad) + pad
    h = cell + pad * 2 + 20
    img = Image.new('RGB', (w, h), (245, 245, 245))
    d = ImageDraw.Draw(img)
    for i, (p, lb) in enumerate(zip(paths, labels)):
        if not os.path.exists(p):
            continue
        im = load(p).resize((cell, cell), Image.LANCZOS)
        img.paste(im, (pad + i * (cell + pad), pad))
        d.text((pad + i * (cell + pad) + 2, cell + pad + 3), lb, fill=(20, 20, 20))
    img.save(out, optimize=True)
    print('sheet', os.path.relpath(out, ROOT), img.size)


def make_round(src, dst, size=48, bg=(244, 252, 245)):
    im = Image.open(src).convert('RGBA').resize((size, size), Image.LANCZOS)
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
    circle = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    circle.paste(im, (0, 0), mask)
    out = Image.new('RGBA', (size, size), bg + (255,))
    out.alpha_composite(circle)
    out.convert('RGB').save(dst)


# 1. 近景 8 件 × 3 角度
for key, suffix in ANGLES:
    paths = [os.path.join(S, 'closeup', f'{i}-{key}.png') for i in IDS]
    sheet_row(paths, [SHORT[i] for i in IDS], 300, os.path.join(S, 'closeup', f'sheet-{key}.png'))

# 2. 360/375/430 全宽
for key, suffix in ANGLES:
    for w in (360, 375, 430):
        paths = [os.path.join(S, 'full', i, f'{i}-{key}-{w}.png') for i in IDS]
        sheet_row(paths, [SHORT[i] for i in IDS], 280, os.path.join(S, 'full', f'sheet-{key}-{w}.png'))

# 3. 48px 头像
for i in IDS:
    make_round(os.path.join(S, '48px', f'{i}-192.png'), os.path.join(S, '48px', f'{i}-48.png'), 48)
    make_round(os.path.join(S, '48px', f'{i}-192.png'), os.path.join(S, '48px', f'{i}-36.png'), 36)
sheet = Image.new('RGB', (8 * 224 + 12, 342), (255, 255, 255))
d = ImageDraw.Draw(sheet)
for idx, i in enumerate(IDS):
    x = 10 + idx * 224
    r48 = load(os.path.join(S, '48px', f'{i}-48.png'))
    r36 = load(os.path.join(S, '48px', f'{i}-36.png'))
    r48x = r48.resize((96, 96), Image.NEAREST)
    sheet.paste(r48, (x, 24))
    sheet.paste(r48x, (x + 54, 10))
    sheet.paste(r36, (x + 158, 30))
    d.text((x, 108), '48px / 96px / 36px', fill=(90, 90, 90))
    im192 = load(os.path.join(S, '48px', f'{i}-192.png')).resize((192, 192), Image.LANCZOS)
    sheet.paste(im192, (x, 122))
    d.text((x, 318), SHORT[i] + ' (192px snapshot)', fill=(20, 20, 20))
sheet.save(os.path.join(S, '48px', 'sheet-48.png'), optimize=True)
print('sheet 48px')

paths = [os.path.join(S, '48px', f'{i}-hero327.png') for i in IDS]
sheet_row(paths, [SHORT[i] for i in IDS], 300, os.path.join(S, '48px', 'sheet-hero327.png'))

# 4. 嫩芽四态 per item
for i in IDS:
    names = ['bare-sprout', 'hat-sprout-hidden', 'hat-sprout-visible-evidence', 'removed-restored']
    labels = ['bare + sprout (before)', 'hat: sprout hidden', 'hat + sprout forced (evidence)', 'hat removed: sprout restored']
    paths = [os.path.join(S, 'sprout', f'{i}-{n}.png') for n in names]
    sheet_row(paths, labels, 260, os.path.join(S, 'sprout', f'sheet-{i}.png'))

# 5. 眼镜 coexist
for row_idx, (key, lb) in enumerate([('front', 'front'), ('45', 'side45')]):
    pass
w = 8 * 246 + 6
h = 2 * 266 + 30
img = Image.new('RGB', (w, h), (245, 245, 245))
d = ImageDraw.Draw(img)
for idx, i in enumerate(IDS):
    for r_idx, key in enumerate(['front', '45']):
        p = os.path.join(S, 'glasses', f'{i}-{key}.png')
        im = load(p).resize((240, 240), Image.LANCZOS)
        img.paste(im, (6 + idx * 246, 4 + r_idx * 262))
    d.text((6 + idx * 246, 2 * 262 + 5), SHORT[i], fill=(20, 20, 20))
d.text((6, h - 16), 'row1: front / row2: 45deg. 7 items + history-glasses coexist; helm-diver: glasses cleared by rule (no glasses)', fill=(80, 80, 80))
img.save(os.path.join(S, 'glasses', 'sheet-glasses.png'), optimize=True)
print('sheet glasses')

# 6. 改前/改后（ADJUSTED）
for iid in ['helm-diver', 'hat-rocket']:
    w = 3 * 326 + 6
    h = 2 * 346 + 10
    img = Image.new('RGB', (w, h), (245, 245, 245))
    d = ImageDraw.Draw(img)
    for r_idx, stage in enumerate(['before', 'after']):
        for c_idx, (key, lb) in enumerate(ANGLES):
            p = os.path.join(S, 'before-after', f'{iid}-{key}-{stage}.png')
            im = load(p).resize((320, 320), Image.LANCZOS)
            img.paste(im, (6 + c_idx * 326, 6 + r_idx * 346))
            d.text((6 + c_idx * 326 + 4, 6 + r_idx * 346 + 324), f'{stage} · {lb}', fill=(20, 20, 20))
    img.save(os.path.join(S, 'before-after', f'sheet-{iid}.png'), optimize=True)
    print('sheet before/after', iid)

# 7. 潜水盔专项 sheet
items = [
    ('issues/helm-diver-shell-back.png', 'shell back (final)'),
    ('issues/helm-diver-back.png', 'back opening (final)'),
    ('issues/helm-diver-xray-45.png', 'xray 45 (final)'),
    ('issues/helm-diver-xray-side.png', 'xray side (final)'),
    ('before-after/helm-diver-45-before.png', 'before 0.955 45° (poke)'),
    ('before-after/helm-diver-45-after.png', 'after 0.99 45°'),
]
w = 3 * 326 + 6
h = 2 * 346 + 10
img = Image.new('RGB', (w, h), (245, 245, 245))
d = ImageDraw.Draw(img)
for idx, (p, lb) in enumerate(items):
    im = load(os.path.join(S, p)).resize((320, 320), Image.LANCZOS)
    c, r = idx % 3, idx // 3
    img.paste(im, (6 + c * 326, 6 + r * 346))
    d.text((6 + c * 326 + 4, 6 + r * 346 + 324), lb, fill=(20, 20, 20))
img.save(os.path.join(S, 'issues', 'sheet-diver.png'), optimize=True)
print('sheet diver')

# 8. 裸头基准 sheet
paths = [os.path.join(S, 'base', n) for n in ['base-front.png', 'base-side45.png', 'base-side.png', 'base-sprout-hidden.png']]
sheet_row(paths, ['bare+sprout front', 'bare+sprout 45', 'bare+sprout side', 'bare, sprout hidden'], 280, os.path.join(S, 'base', 'sheet-base.png'))

# 8.5 回流给设计的命名（FIT-CHECK §9）：screenshots/for-design/v1-<id>-*.png
FD = os.path.join(S, 'for-design')
os.makedirs(FD, exist_ok=True)
for i in IDS:
    for key, suffix in [('front', 'front'), ('45', '45'), ('side', 'side')]:
        src = os.path.join(S, 'closeup', f'{i}-{key}.png')
        dst = os.path.join(FD, f'v1-{i}-{suffix}.png')
        Image.open(src).save(dst)
    Image.open(os.path.join(S, '48px', f'{i}-48.png')).save(os.path.join(FD, f'v1-{i}-48.png'))
    for suffix in ['front', '45', 'side']:
        for stage in ['before', 'after']:
            p = os.path.join(S, 'before-after', f'{i}-{suffix}-{stage}.png')
            if os.path.exists(p):
                Image.open(p).save(os.path.join(FD, f'v1-{i}-{suffix}-{stage}.png'))

# 9. 统一量化到 128 色，控制入库体积（评审用图，量化后目视无差异）
if '--no-quantize' not in __import__('sys').argv:
    total_before = total_after = 0
    for p in glob.glob(os.path.join(S, '**', '*.png'), recursive=True):
        if p.endswith('-48.png'):
            continue
        total_before += os.path.getsize(p)
        im = Image.open(p).convert('RGB')
        q = im.quantize(colors=128, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
        q.save(p, optimize=True)
        total_after += os.path.getsize(p)
    print('quantized screenshots: %.1f MB -> %.1f MB' % (total_before / 1e6, total_after / 1e6))
