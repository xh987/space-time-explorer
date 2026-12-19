#!/usr/bin/env python3
"""Finish transparent 176 product PNGs, beige shelf WebPs and QA contact sheets.
Requires Pillow. Run from the package root after rendering previews/tryon.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
BEIGE = (241, 239, 230, 255)
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
if not Path(FONT).exists():
    FONT = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'


def crop_square(im, size, padding):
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


def main():
    ids = sorted(p.stem.replace('-quarter-700', '') for p in (ROOT / 'previews').glob('*-quarter-700.png'))
    (ROOT / 'thumbnails').mkdir(exist_ok=True)
    (ROOT / 'products').mkdir(exist_ok=True)
    for item_id in ids:
        source = ROOT / 'previews' / f'{item_id}-quarter-700.png'
        icon = crop_square(Image.open(source), 176, 10)
        icon.save(ROOT / 'products' / f'{item_id}-176.png', optimize=True)
        shelf = Image.new('RGBA', icon.size, BEIGE)
        shelf.alpha_composite(icon)
        shelf.convert('RGB').save(ROOT / 'thumbnails' / f'{item_id}.webp', 'WEBP', quality=90, method=6)

    for folder in ['tryon/full', 'tryon/lower']:
        for path in (ROOT / folder).glob('*.png'):
            flatten(Image.open(path)).save(path, optimize=True)

    font_path = FONT if Path(FONT).exists() else None
    label_font = ImageFont.truetype(font_path, 22) if font_path else ImageFont.load_default()
    small_font = ImageFont.truetype(font_path, 17) if font_path else ImageFont.load_default()
    names = {
        'bot-pants': '长裤', 'bot-cargo': '工装裤',
        'b7-bottom-cloud-jogger': '云朵束脚裤', 'b7-bottom-star-shorts': '星章短裤',
        'shoe-sneaker': '帆布鞋', 'shoe-boot': '短靴', 'shoe-tall': '长靴',
        'b7-shoe-orbit-runner': '星轨运动鞋'
    }
    sheet = Image.new('RGB', (4 * 280 + 40, 2 * 315 + 70), BEIGE)
    draw = ImageDraw.Draw(sheet)
    draw.text((24, 16), '星芽 v1 · 首批裤鞋 4 + 4', font=label_font, fill=(54, 55, 50))
    for i, item_id in enumerate(ids):
        x = 24 + (i % 4) * 280
        y = 62 + (i // 4) * 315
        icon = Image.open(ROOT / 'products' / f'{item_id}-176.png')
        sheet.paste(icon.resize((210, 210), Image.Resampling.LANCZOS), (x + 24, y), icon.resize((210, 210), Image.Resampling.LANCZOS))
        draw.text((x + 10, y + 216), names.get(item_id, item_id), font=label_font, fill=(54, 55, 50))
        draw.text((x + 10, y + 248), item_id, font=small_font, fill=(105, 105, 94))
    sheet.save(ROOT / 'qa' / 'eight-items-contact-sheet.png', optimize=True)

    for kind, title, thumb in [('full', '全身试穿 · 430px 等比缩略', 220), ('lower', '裤鞋贴合特写 · 430px 等比缩略', 260)]:
        rows = 2
        cols = 4
        cell_h = thumb + 54
        sheet = Image.new('RGB', (cols * (thumb + 24) + 24, rows * cell_h + 72), BEIGE)
        draw = ImageDraw.Draw(sheet)
        draw.text((24, 16), title, font=label_font, fill=(54, 55, 50))
        for i, item_id in enumerate(ids):
            path = ROOT / 'tryon' / kind / f'{item_id}-quarter-430.png'
            im = Image.open(path).convert('RGB').resize((thumb, thumb), Image.Resampling.LANCZOS)
            x = 24 + (i % cols) * (thumb + 24)
            y = 62 + (i // cols) * cell_h
            sheet.paste(im, (x, y))
            draw.text((x, y + thumb + 8), names.get(item_id, item_id), font=small_font, fill=(54, 55, 50))
        sheet.save(ROOT / 'qa' / f'{kind}-contact-sheet.png', optimize=True)
    print(f'finished {len(ids)} product icons, shelf WebPs and contact sheets')


if __name__ == '__main__':
    main()
