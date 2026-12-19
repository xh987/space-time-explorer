#!/usr/bin/env python3
"""Finish 176 transparent product PNGs, beige WebP shelves and review sheets.

Run from the package root after the browser capture.  Product icons for coat
entries are crops of the real v1 coat-UV preview, never independent top meshes.
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
BEIGE = (241, 239, 230, 255)
FONT_CANDIDATES = [
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc',
]


def crop_square(im, size=176, padding=10):
    im = im.convert('RGBA')
    box = im.getchannel('A').getbbox()
    if not box:
        raise ValueError('empty alpha bounds')
    im = im.crop(box)
    side = max(im.width, im.height) + padding * 2
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    canvas.alpha_composite(im, ((side - im.width) // 2, (side - im.height) // 2))
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def flatten(im):
    out = Image.new('RGBA', im.size, BEIGE)
    out.alpha_composite(im.convert('RGBA'))
    return out.convert('RGB')


def font(size):
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def main():
    specs = json.loads(__import__('subprocess').check_output([
        'node', '--input-type=module', '-e',
        "import {ITEM_SPECS} from './source/catalog.mjs'; console.log(JSON.stringify(ITEM_SPECS))"
    ], cwd=ROOT, text=True))
    (ROOT / 'thumbnails').mkdir(exist_ok=True)
    (ROOT / 'products').mkdir(exist_ok=True)
    icons = {}
    for spec in specs:
        item_id = spec['id']
        source = ROOT / 'previews' / f'{item_id}-quarter-700.png'
        icon = crop_square(Image.open(source), 176, 10)
        icon.save(ROOT / 'products' / f'{item_id}-176.png', optimize=True)
        shelf = Image.new('RGBA', icon.size, BEIGE)
        shelf.alpha_composite(icon)
        shelf.convert('RGB').save(ROOT / 'thumbnails' / f'{item_id}.webp', 'WEBP', quality=90, method=6)
        icons[item_id] = icon

    # Full/lower try-on files are delivered on the same warm shelf background.
    for folder in ['tryon/full', 'tryon/lower']:
        for path in (ROOT / folder).glob('*.png'):
            flatten(Image.open(path)).save(path, optimize=True)

    label_font, small_font = font(23), font(17)
    for group, title, columns in [
        ('all', '星芽 v1 · 身体与服饰第二批 · 18 件', 6),
        ('top', '上衣 6 · coat role=1 配色/图案（非独立网格）', 3),
        ('bottom', '裤装 4 · 下装 UV 合成 + 立体轮廓', 4),
        ('shoes', '鞋履 4 · 裤鞋 UV 合成 + 立体鞋底鞋帮', 4),
        ('back', '背饰 2 · 与已有背饰同槽互斥', 2),
        ('tool', '手持 2 · 与已有手持同槽互斥', 2),
    ]:
        rows = (len(specs) + columns - 1) // columns if group == 'all' else (
            (len([x for x in specs if x['slot'] == group]) + columns - 1) // columns
        )
        chosen = specs if group == 'all' else [x for x in specs if x['slot'] == group]
        cell_w, cell_h = 250, 288
        sheet = Image.new('RGB', (columns * cell_w + 30, rows * cell_h + 76), BEIGE)
        draw = ImageDraw.Draw(sheet)
        draw.text((24, 16), title, font=label_font, fill=(54, 55, 50))
        for i, spec in enumerate(chosen):
            x = 24 + (i % columns) * cell_w
            y = 64 + (i // columns) * cell_h
            big = icons[spec['id']].resize((204, 204), Image.Resampling.LANCZOS)
            sheet.paste(big, (x + 14, y), big)
            draw.text((x + 6, y + 208), spec['name'], font=label_font, fill=(54, 55, 50))
            draw.text((x + 6, y + 242), spec['id'], font=small_font, fill=(105, 105, 94))
        filename = '18-items-contact-sheet.png' if group == 'all' else f'{group}-contact-sheet.png'
        sheet.save(ROOT / 'qa' / filename, optimize=True)

    for kind, title, thumb in [
        ('full', '全身试穿 · 430px 图等比排版', 210),
        ('lower', '裤鞋贴合特写 · 430px 图等比排版', 240),
    ]:
        chosen = [x for x in specs if (ROOT / 'tryon' / kind / f"{x['id']}-quarter-430.png").exists()]
        columns = 6 if kind == 'full' else 4
        rows = (len(chosen) + columns - 1) // columns
        cell_h = thumb + 54
        sheet = Image.new('RGB', (columns * (thumb + 22) + 24, rows * cell_h + 72), BEIGE)
        draw = ImageDraw.Draw(sheet)
        draw.text((24, 16), title, font=label_font, fill=(54, 55, 50))
        for i, spec in enumerate(chosen):
            path = ROOT / 'tryon' / kind / f"{spec['id']}-quarter-430.png"
            im = Image.open(path).convert('RGB').resize((thumb, thumb), Image.Resampling.LANCZOS)
            x = 24 + (i % columns) * (thumb + 22)
            y = 62 + (i // columns) * cell_h
            sheet.paste(im, (x, y))
            draw.text((x, y + thumb + 8), spec['name'], font=small_font, fill=(54, 55, 50))
        sheet.save(ROOT / 'qa' / f'{kind}-contact-sheet.png', optimize=True)
    acceptance = {
        'reviewedAt': __import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat(),
        'staticViews': '18 items captured on v1 base; quarter view inspected at 700 and 430/375 outputs generated',
        'geometryViews': 'front/side/back PNGs generated for 12 GLBs; generation is not equivalent to device QA',
        'combinationChecks': ['shorts + low sneakers', 'long pants + low sneakers', 'wide denim + low sneakers', 'track pants + high canvas', 'shorts + trail boots'],
        'passed': ['18 item coverage', '12 GLB budgets and identity roots', '6 coat-UV methods without independent mesh', 'pants/boots rule unit tests', 'back/tool replacement and cache-slot tests'],
        'pending': ['real device and DPR', 'walk/raise-arm animation', 'all legacy coat and bottom/shoe combinations', 'all existing back/tool visual conflicts', 'UV motif seam close-up review after integration', 'formal catalog/price/ownership registration'],
    }
    (ROOT / 'qa/visual-review.json').write_text(json.dumps(acceptance, ensure_ascii=False, indent=2) + '\n')
    print(f'finished {len(specs)} transparent product icons, WebP shelves and contact sheets')


if __name__ == '__main__':
    main()
