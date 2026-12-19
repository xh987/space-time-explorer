#!/usr/bin/env python3
"""Compose design deliverables from raw renders. Requires Pillow only."""
from __future__ import annotations

import csv
import hashlib
import io
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT.parents[1]
RAW = ROOT / 'qa' / 'raw'
REPORT = json.loads((ROOT / 'parameters' / 'render-report.json').read_text())
FONT_REGULAR = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
FONT_BOLD = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
INK = '#403A35'
MUTED = '#756D63'
PAPER = '#F5F2EE'
PAPER_LIGHT = '#FFFCF6'
GOLD = '#C0953C'
LINE = '#DCD2C3'
SIZES = [36, 48, 64]


def font(size: int, bold: bool = False):
    path = FONT_BOLD if bold else FONT_REGULAR
    try:
        return ImageFont.truetype(path, size, index=2)
    except OSError:
        return ImageFont.load_default()


def rgba(path: Path) -> Image.Image:
    return Image.open(path).convert('RGBA')


def alpha_bbox(im: Image.Image):
    return im.getchannel('A').getbbox()


def crop_square(im: Image.Image, center=(360, 326), height=500):
    half = height / 2
    box = (round(center[0] - half), round(center[1] - half), round(center[0] + half), round(center[1] + half))
    return im.crop(box)


def contain(im: Image.Image, size: int, padding=0):
    bbox = alpha_bbox(im)
    if bbox:
        im = im.crop(bbox)
    avail = max(1, size - padding * 2)
    scale = min(avail / im.width, avail / im.height)
    out = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(out, ((size - out.width) // 2, (size - out.height) // 2))
    return canvas


def avatar_source_bbox(raw: Image.Image):
    return alpha_bbox(raw)


def readability_outline(im: Image.Image, item_id: str):
    if item_id != 'hat-paper-boat':
        return im
    # Very subtle warm rim only for pale folded paper. This is an image-export
    # treatment, not a GLB outline material.
    alpha = im.getchannel('A')
    spread = max(1, round(im.width / 720 * 2))
    rim = alpha.filter(ImageFilter.MaxFilter(spread * 2 + 1))
    rim_color = Image.new('RGBA', im.size, (91, 83, 72, 62))
    rim.putalpha(rim.point(lambda a: round(a * 0.24)))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.paste(rim_color, (0, 0), rim)
    out.alpha_composite(im)
    return out


def round_avatar(raw: Image.Image, size: int, item_id: str):
    # Keep the entire hat silhouette. Tall items necessarily show a smaller face;
    # this is preferable to cropping the rocket nose / lighthouse roof. Files are
    # square transparent PNGs and remain safe inside the app's circular mask.
    raw = readability_outline(raw, item_id)
    return contain(raw, size, padding=max(1, round(size * 0.035)))


def product_image(raw: Image.Image, size=176, item_id=''):
    # Same warm paper field and 12px optical margin for every item.
    base = Image.new('RGBA', (size, size), PAPER)
    raw = readability_outline(raw, item_id)
    item = contain(raw, size * 4, padding=34)
    item = item.resize((size - 24, size - 24), Image.Resampling.LANCZOS)
    base.alpha_composite(item, (12, 12))
    return base.convert('RGB')


def save_webp(im: Image.Image, path: Path, quality=88):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, 'WEBP', quality=quality, method=6)


def save_png(im: Image.Image, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, 'PNG', optimize=True)


def make_2d_companion(item):
    """Approximate anchor proof using real 2D layers and a 3D hat overlay."""
    item_id = item['id']
    partner = REPO / 'src' / 'static' / 'partner'
    canvas = Image.new('RGBA', (512, 768), (0, 0, 0, 0))
    for name in ['base-1', 'expr-happy']:
        canvas.alpha_composite(rgba(partner / f'{name}.png'))
    if item_id != 'helm-diver':
        canvas.alpha_composite(rgba(partner / 'glass-round.png'))
        canvas.alpha_composite(rgba(partner / 'hair-short-front.png'))
        canvas.alpha_composite(rgba(partner / 'ear-hoop.png'))
    contract = rgba(RAW / f'{item_id}-contract-720.png')
    # Orthographic unit scale is 109 px/unit in the 512 square. HeadCenter
    # projects to (256,256); paste at (10,44) to match measured (266,300).
    hat = contract.resize((512, 512), Image.Resampling.LANCZOS)
    layer = Image.new('RGBA', (512, 768), (0, 0, 0, 0))
    layer.alpha_composite(hat, (10, 44))
    canvas.alpha_composite(layer)
    d = ImageDraw.Draw(canvas)
    d.rectangle((8, 8, 330, 42), fill=(255, 252, 246, 220))
    d.text((16, 14), 'ANCHOR PROOF · 非正式 2D 切图', font=font(18, True), fill=INK)
    backed = Image.new('RGBA', canvas.size, PAPER)
    backed.alpha_composite(canvas)
    return backed.convert('RGB')


def main():
    items = REPORT['items']
    full_items = json.loads((ROOT / 'parameters' / 'design-items.json').read_text())['items']
    previous_manifest = {}
    manifest_path = ROOT / 'parameters' / 'asset-manifest.json'
    if manifest_path.exists():
        try:
            previous_manifest = {x['id']: x for x in json.loads(manifest_path.read_text()).get('items', [])}
        except (json.JSONDecodeError, KeyError):
            previous_manifest = {}
    manifest = []
    for item in items:
        item_id = item['id']
        front = rgba(RAW / f'{item_id}-front-720.png')
        product_raw = rgba(RAW / f'{item_id}-product-720.png')
        prod = product_image(product_raw, item_id=item_id)
        prod_path = ROOT / 'product' / f'{item_id}-176.webp'
        save_webp(prod, prod_path, quality=90)

        avatar_paths = {}
        for size in SIZES:
            av = round_avatar(front, size, item_id)
            p = ROOT / 'avatars' / f'{item_id}-{size}.png'
            save_png(av, p)
            avatar_paths[str(size)] = str(p.relative_to(ROOT))
        # 176 master avatar for review and high-density screens.
        save_png(round_avatar(front, 176, item_id), ROOT / 'avatars' / f'{item_id}-176.png')

        # Three-view plate, transparent and 1200×520; each view gets equal area.
        plate = Image.new('RGBA', (1200, 560), (0, 0, 0, 0))
        draw = ImageDraw.Draw(plate)
        labels = [('front', '正面'), ('three-quarter', '45°'), ('side', '侧视')]
        for i, (view, label) in enumerate(labels):
            im = rgba(RAW / f'{item_id}-{view}-720.png')
            im = contain(im, 470)
            x = i * 400 + (400 - im.width) // 2
            y = 24 + (470 - im.height) // 2
            plate.alpha_composite(im, (x, y))
            f = font(24, True)
            tw = draw.textbbox((0, 0), label, font=f)[2]
            draw.text((i * 400 + (400 - tw) // 2, 510), label, font=f, fill=INK)
        save_webp(plate, ROOT / 'views' / f'{item_id}-three-views.webp', quality=90)
        save_png(plate, ROOT / 'views' / f'{item_id}-three-views.png')

        before = contain(rgba(RAW / f'{item_id}-sprout-before.png'), 520)
        removed = contain(rgba(RAW / f'{item_id}-sprout-removed.png'), 520)
        compare = Image.new('RGBA', (1100, 620), PAPER)
        cd = ImageDraw.Draw(compare)
        compare.alpha_composite(before, (20, 54))
        compare.alpha_composite(removed, (560, 54))
        cd.text((48, 18), '戴帽：Sprout 隐藏', font=font(26, True), fill=INK)
        cd.text((588, 18), '卸下：Sprout 恢复', font=font(26, True), fill=INK)
        cd.text((360, 570), '设计参考头模 · 仅验证显隐契约', font=font(20), fill=MUTED)
        save_webp(compare.convert('RGB'), ROOT / 'qa' / f'{item_id}-sprout-toggle.webp', quality=88)

        bbox = alpha_bbox(readability_outline(front, item_id))
        source_crop = [bbox[0], bbox[1], bbox[2] - bbox[0], bbox[3] - bbox[1]] if bbox else None
        proof = make_2d_companion(item)
        proof.thumbnail((256, 384), Image.Resampling.LANCZOS)
        proof.save(ROOT / 'qa' / '2d-source' / f'{item_id}-anchor-proof.webp', 'WEBP', quality=86, method=6)

        record = {
            'id': item_id,
            'name': item['name'],
            'avatarFit': 'full-alpha-bbox contain, 3.5% padding; no per-item top crop',
            'avatarSourceBBox720': source_crop,
            'product176': str(prod_path.relative_to(ROOT)),
            'avatars': avatar_paths,
            'threeViews': f'views/{item_id}-three-views.webp',
            'sproutToggle': f'qa/{item_id}-sprout-toggle.webp',
            'glb': f'models/{item_id}.glb',
            'bytes': {
                'glb': (ROOT / 'models' / f'{item_id}.glb').stat().st_size,
                'product176': prod_path.stat().st_size,
                'avatars': {str(s): (ROOT / 'avatars' / f'{item_id}-{s}.png').stat().st_size for s in SIZES}
            }
        }
        for key in ['glbSha256', 'v1Height', 'phase2Results']:
            if key in previous_manifest.get(item_id, {}):
                record[key] = previous_manifest[item_id][key]
        if 'glbSha256' not in record:
            record['glbSha256'] = hashlib.sha256((ROOT / 'models' / f'{item_id}.glb').read_bytes()).hexdigest()
        manifest.append(record)

    # Parameter CSV: one row per item, with explicit transform and conflict fields.
    # Preserve v1 review columns across design-only recomposition; those values
    # are produced by the separate formal-harness measurement pass.
    csv_path = ROOT / 'parameters' / 'headwear-parameters.csv'
    previous_rows = {}
    previous_fields = []
    if csv_path.exists():
        with csv_path.open(encoding='utf-8-sig', newline='') as f:
            previous_reader = csv.DictReader(f)
            previous_fields = list(previous_reader.fieldnames or [])
            previous_rows = {r['id']: r for r in previous_reader}
    v1_fields = ['v1Position', 'v1Rotation', 'v1Scale', 'v1MaxY', 'v1Quiz48Margin',
                 'v1Hero327Margin', 'v1OutsideCircleVerts', 'heightRevision', 'v1GlbSha256',
                 'v1OutsideRectVerts', 'v1MinY', 'v1BeforeMaxY', 'v1Phase2Results']
    with csv_path.open('w', newline='', encoding='utf-8-sig') as f:
        fields = ['id', 'name', 'slot', 'attach', 'position', 'rotationXYZ', 'scale', 'headCenterPx512',
                  'referencePixelsPerUnit', 'roundCropPx', 'headCropPx', 'priceCoins', 'achievement',
                  'condition', 'clearSlots', 'visualSuppress', 'hoodRule', 'glassesRule', 'earRule',
                  'sproutOnWear', 'sproutOnRemove', 'minAvatarSize', 'glbBytes', 'meshCount', 'vertexCount', 'risk']
        fields += [x for x in v1_fields if x in previous_fields or x in {
            'v1Position', 'v1Rotation', 'v1Scale', 'v1MaxY', 'v1Quiz48Margin',
            'v1Hero327Margin', 'v1OutsideCircleVerts', 'heightRevision', 'v1GlbSha256',
            'v1OutsideRectVerts', 'v1MinY', 'v1BeforeMaxY', 'v1Phase2Results'
        }]
        w = csv.DictWriter(f, fieldnames=fields, lineterminator='\n')
        w.writeheader()
        for item in items:
            t = item['transform']
            acq = item['acquisition']
            row = {
                'id': item['id'], 'name': item['name'], 'slot': 'headwear', 'attach': 'Head',
                'position': ';'.join(map(str, t['translation'])),
                'rotationXYZ': ';'.join(map(str, t['rotation'])),
                'scale': ';'.join(map(str, t['scale'])),
                'headCenterPx512': '266;300', 'referencePixelsPerUnit': 109,
                'roundCropPx': '86;76;360;360 (existing 2D app; 3D proof uses full-alpha contain, see asset-manifest.json)',
                'headCropPx': '128;61;256;371',
                'priceCoins': item['price'], 'achievement': acq.get('achievement', ''),
                'condition': acq.get('condition', ''),
                'clearSlots': '|'.join(item['clearSlots']),
                'visualSuppress': '|'.join(item['suppressVisualSlots']),
                'hoodRule': item['hoodPolicy'], 'glassesRule': item['glasses'], 'earRule': item['ear'],
                'sproutOnWear': 'hide Sprout only', 'sproutOnRemove': 'restore if no other sprout-hiding hat',
                'minAvatarSize': item['minAvatarSize'], 'glbBytes': item['glb']['bytes'],
                'meshCount': item['glb']['reload']['meshes'], 'vertexCount': item['glb']['reload']['vertices'],
                'risk': item['risk']
            }
            old = previous_rows.get(item['id'], {})
            for col in v1_fields:
                if col in fields:
                    row[col] = old.get(col, '')
            model = ROOT / 'models' / f"{item['id']}.glb"
            if 'v1GlbSha256' in fields:
                row['v1GlbSha256'] = hashlib.sha256(model.read_bytes()).hexdigest()
            w.writerow(row)

    (ROOT / 'parameters' / 'asset-manifest.json').write_text(json.dumps({
        'batch': REPORT['batch'], 'version': REPORT['version'],
        'canvas2d': REPORT['headRig']['canvas2d'],
        'avatarProofCrop': {
            'source': '720×720 raw 3D head render',
            'fit': 'full non-transparent bounding box contain with 3.5% padding; entire hat remains visible',
            'faceScale': 'not fixed across tall items; tall hats have smaller faces by design',
            'productionWarning': 'These are 3D reference-head avatar proofs, not production 2D layer PNGs.'
        },
        'items': manifest
    }, ensure_ascii=False, indent=2) + '\n')

    make_overview(items, manifest)
    make_size_sheet(items)
    make_conflict_sheet(items)
    make_2d_proof_sheet(items)
    make_duplicate_audit(items)
    print('Composed product images, avatars, view plates, parameters and overview.')


def draw_text_fit(draw, xy, text, max_width, size=25, color=INK, bold=False, min_size=18):
    s = size
    while s > min_size:
        f = font(s, bold)
        if draw.textbbox((0, 0), text, font=f)[2] <= max_width:
            break
        s -= 1
    draw.text(xy, text, font=f, fill=color)
    return s


def make_overview(items, manifest):
    W, H = 1800, 1480
    im = Image.new('RGB', (W, H), PAPER)
    d = ImageDraw.Draw(im)
    d.text((70, 48), '星芽 3D 头饰 · 第一批 8 件', font=font(50, True), fill=INK)
    d.text((72, 120), 'DESIGN PROPOSAL  /  轮廓优先 · 48px 主验收 · 未接入正式商品配置', font=font(23), fill=MUTED)
    d.rounded_rectangle((70, 170, 1730, 218), radius=14, fill='#EAE1D3')
    d.text((92, 181), 'v1 降高 7 件通过：纸船 4.4978 / 放大镜 4.5398 / 雨云 4.5126 / 月牙 4.4950；潜水盔未改', font=font(21), fill=INK)

    card_w, card_h = 398, 540
    for i, item in enumerate(items):
        col, row = i % 4, i // 4
        x = 62 + col * 424
        y = 250 + row * 584
        d.rounded_rectangle((x, y, x + card_w, y + card_h), radius=26, fill=PAPER_LIGHT, outline=LINE, width=2)
        prod = rgba(ROOT / 'product' / f"{item['id']}-176.webp").convert('RGB')
        prod = prod.resize((176, 176), Image.Resampling.LANCZOS)
        mask = Image.new('L', (176, 176), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, 175, 175), radius=24, fill=255)
        im.paste(prod, (x + 22, y + 22), mask)
        for size, dx, dy in [(64, 224, 34), (48, 296, 48), (36, 354, 60)]:
            av_size = circular_preview(rgba(ROOT / 'avatars' / f"{item['id']}-{size}.png"))
            im.paste(av_size, (x + dx, y + dy), av_size)
            d.text((x + dx + max(0, size // 2 - 12), y + 126), str(size), font=font(16), fill=MUTED)
        d.text((x + 226, y + 154), '头像尺寸 / px', font=font(17), fill=MUTED)

        draw_text_fit(d, (x + 24, y + 224), item['name'], 350, 29, bold=True)
        d.text((x + 24, y + 266), item['silhouette'], font=font(19), fill=MUTED)
        acq = item['acquisition']
        acq_text = f"{item['price']} 金币" if acq['type'] == 'coins' else f"成就 · {acq['achievement']}"
        d.rounded_rectangle((x + 22, y + 306, x + 196, y + 344), radius=12, fill='#E7F0E8')
        d.text((x + 36, y + 312), acq_text, font=font(20, True), fill='#37634B')
        rule = '摘眼镜 / 耳饰' if item['id'] == 'helm-diver' else '眼镜 / 耳饰可共存'
        d.text((x + 214, y + 313), rule, font=font(18), fill=MUTED)

        # Three tiny view silhouettes.
        for j, view in enumerate(['front', 'three-quarter', 'side']):
            thumb = contain(rgba(RAW / f"{item['id']}-{view}-720.png"), 106)
            thumb = thumb.resize((92, 92), Image.Resampling.LANCZOS)
            im.paste(thumb, (x + 22 + j * 112, y + 364), thumb)
        d.line((x + 24, y + 474, x + 374, y + 474), fill=LINE, width=1)
        risk_short = {
            'hat-paper-boat': '已降高；48余量 +0.1027',
            'hat-magnifier': '已降高；48余量 +0.0607',
            'hat-hourglass': '已降高；48余量 +0.0967',
            'hat-rain-cloud': '已降高；48余量 +0.0879',
            'helm-diver': '未降高；正式发型/胡子待测',
            'hat-rocket': '已降高；48余量 +0.0593',
            'hat-lighthouse': '已降高；48余量 +0.0537',
            'hat-moon-cradle': '已降高；48余量 +0.1055'
        }[item['id']]
        draw_text_fit(d, (x + 24, y + 488), '风险：' + risk_short, 350, 19, MUTED)

    d.text((72, 1420), '完整参数见 parameters/headwear-parameters.csv ｜ 三视图见 views/ ｜ 已知限制见 README.md', font=font(20), fill=MUTED)
    save_webp(im, ROOT / 'overview-8.webp', quality=91)
    im.save(ROOT / 'overview-8.png', optimize=True)


def circular_preview(av: Image.Image):
    size = av.width
    scale = 4
    big = av.resize((size * scale, size * scale), Image.Resampling.LANCZOS)
    mask = Image.new('L', (size * scale, size * scale), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size * scale - 1, size * scale - 1), fill=255)
    out = Image.new('RGBA', big.size, (234, 228, 218, 255))
    out.paste(big, (0, 0), big)
    out.putalpha(mask)
    return out.resize((size, size), Image.Resampling.LANCZOS)


def make_size_sheet(items):
    cell_w, cell_h = 330, 210
    W = 120 + cell_w * 4
    H = 250 + cell_h * 2
    im = Image.new('RGB', (W, H), PAPER_LIGHT)
    d = ImageDraw.Draw(im)
    d.text((56, 38), '48px 答题页头像 · 缩小验收', font=font(38, True), fill=INK)
    d.text((58, 98), '每格展示 64 / 48 / 36px；圆形底仅用于检查边缘。实际文件为透明 PNG。', font=font(21), fill=MUTED)
    for i, item in enumerate(items):
        col, row = i % 4, i // 4
        x = 50 + col * cell_w
        y = 150 + row * cell_h
        d.rounded_rectangle((x, y, x + 300, y + 180), radius=20, fill=PAPER, outline=LINE)
        for j, size in enumerate([64, 48, 36]):
            av = circular_preview(rgba(ROOT / 'avatars' / f"{item['id']}-{size}.png"))
            px = x + 24 + j * 88
            py = y + 24
            im.paste(av, (px, py), av)
            d.text((px + max(0, size // 2 - 14), y + 104), f'{size}', font=font(17), fill=MUTED)
        draw_text_fit(d, (x + 22, y + 140), item['shortName'], 256, 23, bold=True)
    save_webp(im, ROOT / 'contact-sheets' / 'avatar-sizes.webp', quality=92)


def make_conflict_sheet(items):
    # Before/worn/after for sprout plus the diver conflict state.
    by_id = {item['id']: item for item in items}
    W, H = 1500, 900
    im = Image.new('RGB', (W, H), PAPER)
    d = ImageDraw.Draw(im)
    d.text((56, 38), '穿戴互斥与嫩芽显隐', font=font(38, True), fill=INK)
    d.text((58, 96), '可见性变化不等于删除：Sprout / Hair 只隐藏节点；眼镜、面具、耳饰被摘下但保留拥有状态。', font=font(22), fill=MUTED)
    ids = ['hat-paper-boat', 'helm-diver']
    for row, item_id in enumerate(ids):
        y0 = 150 + row * 350
        item = by_id[item_id]
        d.text((60, y0), item['name'], font=font(26, True), fill=INK)
        paths = [RAW / f'{item_id}-sprout-before.png', RAW / f'{item_id}-front-720.png', RAW / f'{item_id}-sprout-removed.png']
        labels = ['① 未戴帽：嫩芽可见', '② 戴上后：嫩芽隐藏' + ('；发/眼镜/耳饰隐藏或摘下' if item_id == 'helm-diver' else ''), '③ 卸下后：嫩芽恢复；已摘装备不自动恢复']
        for j, p in enumerate(paths):
            x = 60 + j * 470
            thumb = contain(rgba(p), 270)
            im.paste(thumb, (x + 70, y0 + 40), thumb)
            draw_text_fit(d, (x, y0 + 310), labels[j], 430, 19, MUTED)
    d.text((60, 840), '帽兜：与本批同属 headwear，同槽替换。若未来拆成独立 hood 槽，默认仍为新帽替换帽兜。', font=font(21), fill=INK)
    save_webp(im, ROOT / 'contact-sheets' / 'conflict-rules.webp', quality=90)


def make_2d_proof_sheet(items):
    W, H = 1240, 1080
    im = Image.new('RGB', (W, H), PAPER)
    d = ImageDraw.Draw(im)
    d.text((48, 30), '现有 2D 分层 · 正面对位 proof', font=font(34, True), fill=INK)
    d.text((50, 82), '底模 / 表情 / 前发 / 眼镜 / 短耳圈来自仓库；帽子为 3D 投影，仅验证锚点，不是正式 2D 切图。', font=font(19), fill=MUTED)
    for i, item in enumerate(items):
        col, row = i % 4, i // 4
        x, y = 42 + col * 300, 130 + row * 450
        proof = Image.open(ROOT / 'qa' / '2d-source' / f"{item['id']}-anchor-proof.webp").convert('RGB')
        proof.thumbnail((256, 350), Image.Resampling.LANCZOS)
        im.paste(proof, (x + 20, y))
        draw_text_fit(d, (x + 12, y + 360), item['name'], 276, 22, bold=True)
        note = '发/镜/耳隐藏或摘下' if item['id'] == 'helm-diver' else '保留发 / 镜 / 短耳圈'
        d.text((x + 12, y + 394), note, font=font(18), fill=MUTED)
    save_webp(im, ROOT / 'contact-sheets' / '2d-anchor-proof.webp', quality=90)


def make_duplicate_audit(items):
    existing = [
        ('五顶学科帽', 'history-cap / geography-hat / morality-beret / biology-leafhat / chemistry-beret', '本批无学科标识、无叶片、无贝雷帽/方帽。'),
        ('三顶王冠', 'crown-cards / crown-atlas / headwear-fivecrown', '无三尖王冠、无宝石冠带；纸船采用宽船舷与单侧纸帆，不做三尖折峰。'),
        ('近期配饰', '灵感双星天线帽 / 全对星环 / 翻开答案书 / 星球通讯耳机', '无天线双星、无完整星环、无打开书本、无双侧通讯耳罩。')
    ]
    lines = ['# 轮廓排重审计', '', '依据任务给出的旧件清单逐项人工比对；仓库主线未检索到近期四件的正式 ID 或模型，因此按名称与描述避重。', '', '| 已有系列 | 已知 ID / 名称 | 本批差异 |', '|---|---|---|']
    for a, b, c in existing:
        lines.append(f'| {a} | {b} | {c} |')
    lines += ['', '## 小尺寸判定', '', '- 48px：8 件均可由主轮廓辨认；潜水盔优先看圆窗，不要求看见螺栓。', '- 36px：纸船/月牙/光束的细折角或挂星可能合并，只保留主轮廓；不建议在 36px 展示挂件细节。', '- 本结论来自 3D 参考头模，不是对正式 2D 星芽切图的实机验收。', '']
    (ROOT / 'parameters' / 'duplicate-audit.md').write_text('\n'.join(lines))


if __name__ == '__main__':
    main()
