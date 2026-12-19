#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

ROOT = Path(__file__).resolve().parents[1]
QA = ROOT / 'qa'
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
BOLD = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
font = lambda size, bold=False: ImageFont.truetype(BOLD if bold else FONT, size)
items = json.loads((ROOT / 'items.json').read_text())['items']
slot_names = {'headwear': '头饰', 'hairClip': '发夹', 'ear': '耳饰', 'mask': '面饰', 'back': '背饰', 'tool': '手持'}
slot_counts = {slot: sum(x['slot'] == slot for x in items) for slot in slot_names}
slot_summary = ' · '.join(f'{zh} {slot_counts[slot]}' for slot, zh in slot_names.items() if slot_counts[slot])

# Transparent product contact sheet on a neutral checker-free background.
W, H = 1320, 900
sheet = Image.new('RGB', (W, H), '#f7f5ed')
d = ImageDraw.Draw(sheet)
d.text((36, 24), '星芽 · 藏品改配饰 b4｜12 件透明商品图', font=font(30, True), fill='#39372f')
d.text((36, 66), f'{slot_summary}；176×176 RGBA', font=font(18), fill='#777063')
for k, item in enumerate(items):
    col, row = k % 6, k // 6
    x, y = 30 + col * 214, 112 + row * 380
    tile = Image.new('RGB', (196, 230), '#fffdf7')
    thumb = Image.open(ROOT / item['assets']['thumbnail176']).convert('RGBA')
    bg = Image.new('RGBA', thumb.size, '#fffdf7')
    bg.alpha_composite(thumb)
    tile.paste(bg.convert('RGB'), (10, 4))
    sheet.paste(tile, (x, y))
    name = item['name'].replace('发夹', '').replace('握具', '')
    d.text((x + 4, y + 240), name, font=font(16, True), fill='#39372f')
    d.text((x + 4, y + 266), f"{item['source']['id']} · {item['slot']}", font=font(14), fill='#81796b')
    size_kib = item['validation']['glbBytes'] / 1024
    d.text((x + 4, y + 289), f"{size_kib:.0f} KiB · {item['validation']['triangles']} tris", font=font(13), fill='#81796b')
sheet.save(QA / 'products-contact-final.jpg', quality=94)

# Full try-on contact sheet.
W, H = 1440, 1390
sheet = Image.new('RGB', (W, H), '#f1efe6')
d = ImageDraw.Draw(sheet)
d.text((32, 20), '星芽 b4｜单件试穿', font=font(30, True), fill='#39372f')
d.text((32, 62), '头部商品使用统一头肩相机；背饰/手持使用全身相机。静态 v1 黄帽黄衣，不是 2D Vue 运行时截图。', font=font(17), fill='#777063')
for k, item in enumerate(items):
    col, row = k % 4, k // 4
    x, y = 24 + col * 354, 104 + row * 424
    im = Image.open(ROOT / item['assets']['tryOn430']).convert('RGB')
    im.thumbnail((340, 340))
    sheet.paste(im, (x, y))
    d.text((x + 2, y + 342), item['name'], font=font(17, True), fill='#39372f')
    d.text((x + 2, y + 369), f"{item['source']['id']} → {item['slot']}", font=font(14), fill='#777063')
sheet.save(QA / 'tryon-contact-final.jpg', quality=93)

# 36/48/64 avatar overview, nearest-neighbor enlarged only for visual inspection.
heads = [x for x in items if x['validation']['avatarSizes']]
W, H = 1180, 160 + len(heads) * 104
sheet = Image.new('RGB', (W, H), '#e7f1da')
d = ImageDraw.Draw(sheet)
d.text((28, 20), 'b4 头像｜36 / 48 / 64（右侧为 64 的 3× 检查放大）', font=font(27, True), fill='#31402d')
d.text((28, 60), f'{len(heads)} 件头部商品，每件另出全部 2× 图；沿用统一头肩相机。', font=font(17), fill='#61705b')
for k, item in enumerate(heads):
    y = 104 + k * 104
    d.text((28, y + 24), item['name'], font=font(17, True), fill='#31402d')
    x = 420
    for size in (36, 48, 64):
        im = Image.open(ROOT / item['assets'][f'avatar{size}']).convert('RGBA')
        bg = Image.new('RGBA', im.size, '#e7f1da')
        bg.alpha_composite(im)
        sheet.paste(bg.convert('RGB'), (x, y + (64 - size) // 2))
        d.text((x, y + 70), str(size), font=font(13), fill='#61705b')
        x += 100
    im = Image.open(ROOT / item['assets']['avatar64']).convert('RGBA').resize((192, 192), Image.Resampling.NEAREST)
    bg = Image.new('RGBA', im.size, '#e7f1da'); bg.alpha_composite(im)
    sheet.paste(bg.convert('RGB'), (850, y - 52))
sheet.save(QA / 'avatars-final.jpg', quality=93)

# Original collectible -> transparent product -> worn result.
W, H = 1380, 160 + len(items) * 250
sheet = Image.new('RGB', (W, H), '#f7f5ed')
d = ImageDraw.Draw(sheet)
d.text((30, 22), '原藏品 → b4 商品 → 星芽试穿', font=font(30, True), fill='#39372f')
d.text((30, 64), '原图仅作来源对照；商品为程序化改造后的 GLB 渲染，不是把原 PNG 直接贴到模型上。', font=font(17), fill='#777063')
for k, item in enumerate(items):
    y = 104 + k * 250
    if k % 2 == 0:
        d.rectangle((18, y - 6, W - 18, y + 238), fill='#fffdf7')
    src = Image.open(ROOT / 'source' / f"{item['source']['id']}.webp").convert('RGBA')
    src_bg = Image.new('RGBA', src.size, '#fffdf7')
    src_bg.alpha_composite(src)
    src = src_bg.convert('RGB')
    src.thumbnail((214, 214))
    sheet.paste(src, (34, y + 8))
    thumb = Image.open(ROOT / item['assets']['thumbnail176']).convert('RGBA')
    bg = Image.new('RGBA', thumb.size, '#fffdf7'); bg.alpha_composite(thumb)
    sheet.paste(bg.convert('RGB'), (300, y + 24))
    worn = Image.open(ROOT / item['assets']['tryOn430']).convert('RGB')
    worn.thumbnail((224, 224))
    sheet.paste(worn, (540, y + 2))
    d.text((800, y + 14), item['name'], font=font(20, True), fill='#39372f')
    d.text((800, y + 48), f"{item['source']['id']} / {item['source']['name']} → {item['slot']}", font=font(15), fill='#777063')
    # Wrap conversion text to 34 Chinese-ish display columns.
    text = item['source']['conversion']
    line = ''
    lines = []
    for ch in text:
        line += ch
        if len(line) >= 32:
            lines.append(line); line = ''
    if line: lines.append(line)
    for j, line_text in enumerate(lines[:5]):
        d.text((800, y + 82 + j * 25), line_text, font=font(15), fill='#5d574d')
    d.text((800, y + 210), f"识别：{item['source']['recognition']}", font=font(14), fill='#81796b')
sheet.save(QA / 'source-to-wear.jpg', quality=92)
print('boards written')
