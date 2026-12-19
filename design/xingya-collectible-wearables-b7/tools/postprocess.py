#!/usr/bin/env python3
"""Produce storefront/try-on/avatar deliverables from deterministic raw renders."""
from pathlib import Path
from PIL import Image, ImageDraw
import json
import hashlib
import csv

ROOT = Path(__file__).resolve().parents[1]
RAW = Path('/tmp/cw7-final-renders')
BG = (241, 239, 230, 255)
AVATAR_BG = (231, 241, 218, 255)
items = json.loads((ROOT / 'items.json').read_text(encoding='utf-8'))['items']
manifest = []


def save_webp(im, path, quality=88):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, 'WEBP', quality=quality, method=6, exact=True)


def content_square(im, size=176, fill=0.82):
    im = im.convert('RGBA')
    bbox = im.getchannel('A').getbbox()
    if not bbox:
        raise ValueError('transparent product render has no content')
    im = im.crop(bbox)
    target = round(size * fill)
    scale = min(target / im.width, target / im.height)
    resized = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(resized, ((size - resized.width) // 2, (size - resized.height) // 2))
    return canvas


def ear_pair_square(im, size=176):
    """Split the wide pair render and enlarge each ear within its own half."""
    im = im.convert('RGBA')
    alpha = im.getchannel('A')
    mid = im.width // 2
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    for half in range(2):
        box = (0, 0, mid, im.height) if half == 0 else (mid, 0, im.width, im.height)
        part = im.crop(box)
        bbox = part.getchannel('A').getbbox()
        if not bbox:
            continue
        part = part.crop(bbox)
        scale = min(70 / part.width, 122 / part.height)
        part = part.resize((max(1, round(part.width * scale)), max(1, round(part.height * scale))), Image.Resampling.LANCZOS)
        cx = 44 + half * 88
        canvas.alpha_composite(part, (round(cx - part.width / 2), round((size - part.height) / 2)))
    if not alpha.getbbox():
        raise ValueError('empty ear pair')
    return canvas


def quiz_avatar(raw360, size):
    """Unified v1 head/bust camera; keep the full 360 frame so tall headwear survives."""
    im = raw360.convert('RGBA').resize((256, 256), Image.Resampling.LANCZOS)
    return im.resize((size, size), Image.Resampling.LANCZOS)


for item in items:
    iid = item['id']
    product_raw = RAW / f'{iid}-product512.png'
    # product renders are captured from the transparent WebGL canvas when available
    product = Image.open(product_raw).convert('RGBA')
    thumb = ear_pair_square(product, 176) if item['slot'] == 'ear' else content_square(product, 176)
    thumb_path = ROOT / 'thumbs' / f'{iid}-176.webp'
    save_webp(thumb, thumb_path)

    for size in (430, 375):
        source = Image.open(RAW / f'{iid}-{size}.png').convert('RGBA')
        if source.size != (size, size):
            raise ValueError(f'{iid} {size}: unexpected {source.size}')
        target = ROOT / 'tryon' / f'{iid}-front{size}.png' if item['slot'] == 'back' else ROOT / 'tryon' / f'{iid}-{size}.png'
        target.parent.mkdir(exist_ok=True)
        source.convert('RGB').save(target, optimize=True)
        if item['slot'] == 'back':
            back = Image.open(RAW / f'{iid}-back{size}.png').convert('RGB')
            back.save(ROOT / 'tryon' / f'{iid}-{size}.png', optimize=True)

    for angle in ('front520', 'quarter520', 'side520'):
        source = Image.open(RAW / f'{iid}-{angle}.png').convert('RGB')
        target = ROOT / 'screenshots' / f'{iid}-{angle}.png'
        target.parent.mkdir(exist_ok=True)
        source.save(target, optimize=True)
    if item['slot'] in ('back', 'tool'):
        source = Image.open(RAW / f'{iid}-back520.png').convert('RGB')
        source.save(ROOT / 'screenshots' / f'{iid}-back520.png', optimize=True)

    if item['slot'] in ('headwear', 'hairClip', 'ear', 'mask'):
        (ROOT / 'avatars').mkdir(exist_ok=True)
        for size in (36, 48, 64):
            raw = Image.open(RAW / f'{iid}-avatar360.png').convert('RGBA')
            avatar = quiz_avatar(raw, size)
            avatar.save(ROOT / 'avatars' / f'{iid}-{size}.png', optimize=True)
            avatar.resize((size * 2, size * 2), Image.Resampling.LANCZOS).save(ROOT / 'avatars' / f'{iid}-{size}@2x.png', optimize=True)
        hero = Image.open(RAW / f'{iid}-hero327.png').convert('RGB')
        hero.save(ROOT / 'tryon' / f'{iid}-hero327.png', optimize=True)

    model = ROOT / 'models' / f'{iid}.glb'
    manifest.append({
        'id': iid, 'modelBytes': model.stat().st_size,
        'modelSha256': hashlib.sha256(model.read_bytes()).hexdigest(),
        'thumbBytes': thumb_path.stat().st_size,
        'thumbMode': 'RGBA-transparent', 'thumbSize': [176, 176]
    })

(ROOT / 'qa' / 'asset-hashes.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'processed {len(items)} items')
