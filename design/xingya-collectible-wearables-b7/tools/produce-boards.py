#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

ROOT = Path(__file__).resolve().parents[1]
QA = ROOT / 'qa'
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
BOLD = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
font = lambda size, bold=False: ImageFont.truetype(BOLD if bold else FONT, size)
doc = json.loads((ROOT / 'items.json').read_text())
items = doc['items']
slot_names = {'headwear': '头饰', 'hairClip': '发夹', 'ear': '耳饰', 'mask': '面饰', 'back': '背饰', 'tool': '手持'}
slot_counts = {slot: sum(x['slot'] == slot for x in items) for slot in slot_names}
slot_summary = ' · '.join(f'{zh} {slot_counts[slot]}' for slot, zh in slot_names.items() if slot_counts[slot])
stats = {'source': 'items.json', 'itemCount': len(items), 'bySlot': {k: v for k, v in slot_counts.items() if v}, 'sheets': {}}


def record(name, columns, rows, used):
    stats['sheets'][name] = {'columns': columns, 'rows': rows, 'capacity': columns * rows, 'used': used, 'empty': columns * rows - used}


def text_wrap(draw, text, x, y, width, size=15, line_height=24, max_lines=6, color='#5d574d'):
    line, lines = '', []
    for ch in text:
        if ch == '\n' or draw.textlength(line + ch, font=font(size)) > width:
            lines.append(line)
            line = '' if ch == '\n' else ch
        else:
            line += ch
    if line:
        lines.append(line)
    for j, value in enumerate(lines[:max_lines]):
        draw.text((x, y + j * line_height), value, font=font(size), fill=color)


# Product contact sheet: five columns, rows derived from item count.
cols = 5; rows = (len(items) + cols - 1) // cols
W, H = 1500, 126 + rows * 322
sheet = Image.new('RGB', (W, H), '#f7f5ed'); d = ImageDraw.Draw(sheet)
d.text((36, 22), f"星芽 · 藏品改配饰 b7｜{len(items)} 件透明商品图", font=font(30, True), fill='#39372f')
d.text((36, 64), f'{slot_summary}；176×176 RGBA；由 items.json 自动分组', font=font(18), fill='#777063')
for k, item in enumerate(items):
    col, row = k % cols, k // cols; x, y = 30 + col * 292, 108 + row * 316
    tile = Image.new('RGB', (272, 292), '#fffdf7')
    thumb = Image.open(ROOT / item['assets']['thumbnail176']).convert('RGBA')
    bg = Image.new('RGBA', thumb.size, '#fffdf7'); bg.alpha_composite(thumb)
    tile.paste(bg.convert('RGB'), (48, 2))
    sheet.paste(tile, (x, y))
    text_wrap(d, item['name'], x + 8, y + 184, 256, 16, 21, 2, '#39372f')
    d.text((x + 8, y + 229), f"{item['source']['id']} · {item['slot']}", font=font(14), fill='#81796b')
    d.text((x + 8, y + 253), f"{item['validation']['glbBytes'] / 1024:.0f} KiB · {item['validation']['triangles']} tris", font=font(13), fill='#81796b')
sheet.save(QA / 'products-contact-final.jpg', quality=94)
record('products-contact-final.jpg', cols, rows, len(items))

# Try-on contact sheet.
cols = 4; rows = (len(items) + cols - 1) // cols
W, H = 1440, 112 + rows * 414
sheet = Image.new('RGB', (W, H), '#f1efe6'); d = ImageDraw.Draw(sheet)
d.text((32, 20), f'星芽 b7｜{len(items)} 件单件试穿', font=font(30, True), fill='#39372f')
d.text((32, 62), '头部商品使用统一头肩相机；背饰使用全身相机。静态 v1 黄帽黄衣，不是 2D Vue 运行时截图。', font=font(17), fill='#777063')
for k, item in enumerate(items):
    col, row = k % cols, k // cols; x, y = 24 + col * 354, 104 + row * 408
    view_label = '背视' if item['slot'] == 'back' else '正面'
    im = Image.open(ROOT / item['assets']['tryOn430']).convert('RGB'); im.thumbnail((340, 340)); sheet.paste(im, (x, y))
    d.text((x + 2, y + 340), item['name'], font=font(17, True), fill='#39372f')
    d.text((x + 2, y + 367), f"{item['source']['id']} → {item['slot']} · {view_label}", font=font(14), fill='#777063')
sheet.save(QA / 'tryon-contact-final.jpg', quality=93)
record('tryon-contact-final.jpg', cols, rows, len(items))

# Front and quarter evidence in one dynamic 5-column board.
entries = [(item, angle) for item in items for angle in ('front520', 'quarter520')]
cols = 5; rows = (len(entries) + cols - 1) // cols
W, H = 1500, 112 + rows * 318
sheet = Image.new('RGB', (W, H), '#f1efe6'); d = ImageDraw.Draw(sheet)
d.text((32, 20), '星芽 b7｜正面 / 45° 实际渲染', font=font(30, True), fill='#39372f')
d.text((32, 62), f'{len(items)} 件 × 2 视角；使用最新 GLB 与 8856 harness。', font=font(17), fill='#777063')
for k, (item, angle) in enumerate(entries):
    col, row = k % cols, k // cols; x, y = 24 + col * 294, 100 + row * 312
    im = Image.open(ROOT / item['assets'][angle]).convert('RGB'); im.thumbnail((280, 280)); sheet.paste(im, (x, y))
    d.text((x + 2, y + 282), f"{item['id'].replace('cw7-', '')} · {angle}", font=font(13), fill='#615b51')
sheet.save(QA / 'screenshots-final.jpg', quality=92)
record('screenshots-final.jpg', cols, rows, len(entries))

# Back-only board; no avatar requirement for back items.
backs = [x for x in items if x['slot'] == 'back']
cols = max(1, len(backs)); rows = 1
W, H = max(900, cols * 430), 520
sheet = Image.new('RGB', (W, H), '#f1efe6'); d = ImageDraw.Draw(sheet)
d.text((28, 18), 'b7 背饰｜背视贴背与肩带', font=font(27, True), fill='#39372f')
for k, item in enumerate(backs):
    x = 20 + k * 430; y = 70
    im = Image.open(ROOT / item['assets']['back520']).convert('RGB'); im.thumbnail((400, 400)); sheet.paste(im, (x, y))
    d.text((x + 4, y + 402), item['name'], font=font(16, True), fill='#39372f')
sheet.save(QA / 'back-contact-final.jpg', quality=93)
record('back-contact-final.jpg', cols, rows, len(backs))

# 36/48/64 avatar overview.
heads = [x for x in items if x['validation']['avatarSizes']]
row_h = 218
W, H = 1180, 132 + len(heads) * row_h
sheet = Image.new('RGB', (W, H), '#e7f1da'); d = ImageDraw.Draw(sheet)
d.text((28, 20), 'b7 头像｜36 / 48 / 64（右侧为 64 的 3× 检查放大）', font=font(27, True), fill='#31402d')
d.text((28, 60), f'{len(heads)} 件头部商品（5 发夹 + 2 头饰），每件另出全部 2× 图。', font=font(17), fill='#61705b')
for k, item in enumerate(heads):
    y = 96 + k * row_h
    if k % 2 == 0:
        d.rectangle((16, y - 4, W - 16, y + row_h - 12), fill='#eef6e7')
    d.text((28, y + 64), item['name'], font=font(17, True), fill='#31402d')
    x = 420
    for size in (36, 48, 64):
        im = Image.open(ROOT / item['assets'][f'avatar{size}']).convert('RGBA')
        bg = Image.new('RGBA', im.size, '#eef6e7'); bg.alpha_composite(im)
        sheet.paste(bg.convert('RGB'), (x, y + 64 + (64 - size) // 2))
        d.text((x, y + 140), str(size), font=font(13), fill='#61705b'); x += 100
    im = Image.open(ROOT / item['assets']['avatar64']).convert('RGBA').resize((192, 192), Image.Resampling.NEAREST)
    bg = Image.new('RGBA', im.size, '#eef6e7'); bg.alpha_composite(im)
    sheet.paste(bg.convert('RGB'), (880, y + 4))
sheet.save(QA / 'avatars-final.jpg', quality=93)
record('avatars-final.jpg', len(heads), 1, len(heads))

# Original collectible -> transparent product -> worn result.
W = 1380; row_h = 250; H = 160 + len(items) * row_h
sheet = Image.new('RGB', (W, H), '#f7f5ed'); d = ImageDraw.Draw(sheet)
d.text((30, 22), '原藏品 → b7 商品 → 星芽试穿', font=font(30, True), fill='#39372f')
d.text((30, 64), '原图仅作来源对照；商品为改造后的 GLB 实际渲染，不是把原 PNG 直接贴到模型上。', font=font(17), fill='#777063')
for k, item in enumerate(items):
    y = 104 + k * row_h
    if k % 2 == 0: d.rectangle((18, y - 6, W - 18, y + 238), fill='#fffdf7')
    src = Image.open(ROOT / 'source' / f"{item['source']['id']}.webp").convert('RGBA')
    src_bg = Image.new('RGBA', src.size, '#fffdf7'); src_bg.alpha_composite(src); src = src_bg.convert('RGB'); src.thumbnail((214, 214)); sheet.paste(src, (34, y + 8))
    thumb = Image.open(ROOT / item['assets']['thumbnail176']).convert('RGBA')
    bg = Image.new('RGBA', thumb.size, '#fffdf7'); bg.alpha_composite(thumb); sheet.paste(bg.convert('RGB'), (300, y + 24))
    worn = Image.open(ROOT / item['assets']['tryOn430']).convert('RGB'); worn.thumbnail((224, 224)); sheet.paste(worn, (540, y + 2))
    d.text((800, y + 14), item['name'], font=font(20, True), fill='#39372f')
    d.text((800, y + 48), f"{item['source']['id']} / {item['source']['name']} → {item['slot']}", font=font(15), fill='#777063')
    text_wrap(d, item['source']['conversion'], 800, y + 82, 540, 15, 24, 5)
    text_wrap(d, f"识别：{item['source']['recognition']}", 800, y + 210, 540, 13, 18, 1, '#81796b')
sheet.save(QA / 'source-to-wear.jpg', quality=92)
record('source-to-wear.jpg', 1, len(items), len(items))
(QA / 'contact-sheet-stats.json').write_text(json.dumps(stats, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(stats, ensure_ascii=False))
