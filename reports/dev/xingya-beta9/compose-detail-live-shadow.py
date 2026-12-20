"""合成「静态 768（烘焙投影）vs 实时 3D（WebGL 地面投影）」舞台对比图（430/375 × DPR2/DPR3，4 件藏品）。"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE = Path(__file__).resolve().parent
SHOTS = BASE / 'detail-live-shadow-shots'
RESULTS = BASE / 'detail-live-shadow-results.json'
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'

ITEMS = [('his-001', '燧石火种'), ('his-005', '竹简'), ('his-009', '指南针'), ('che-020', '炼金瓶')]
PROFILES = ['430x932-dpr2', '430x932-dpr3', '375x812-dpr2', '375x812-dpr3']

PAD = 24
GAP = 24
TITLE_H = 96
LABEL_H = 38
BG = (244, 241, 233)
INK = (45, 48, 41)
SUB = (110, 106, 96)
LEFT_TINT = (232, 226, 213)
RIGHT_TINT = (223, 236, 226)

data = {}
if RESULTS.exists():
    payload = json.loads(RESULTS.read_text(encoding='utf-8'))
    for res in payload.get('results', []):
        for row in res.get('items', []):
            data[(res['profile'], row['id'])] = row


def fit_font(draw, text, size, max_width):
    while size > 10:
        font = ImageFont.truetype(FONT, size, index=2)
        if draw.textlength(text, font=font) <= max_width:
            return font
        size -= 1
    return ImageFont.truetype(FONT, 10, index=2)


made = []
for profile in PROFILES:
    for item_id, name in ITEMS:
        left_path = SHOTS / f'static-{profile}-{item_id}-stage.jpg'
        right_path = SHOTS / f'live-{profile}-{item_id}-stage.jpg'
        if not left_path.exists() or not right_path.exists():
            print('skip missing', profile, item_id)
            continue
        left = Image.open(left_path).convert('RGB')
        right = Image.open(right_path).convert('RGB')
        panel_w = max(left.width, right.width, 240)
        panel_h = max(left.height, right.height)
        total_w = PAD * 2 + panel_w * 2 + GAP
        total_h = PAD * 2 + TITLE_H + LABEL_H + panel_h
        canvas = Image.new('RGB', (total_w, total_h), BG)
        draw = ImageDraw.Draw(canvas)
        text_w = total_w - PAD * 2

        row = data.get((profile, item_id), {})
        cmp_info = row.get('live', {}).get('shadowCompare') or {}
        title = f'{name}（{item_id}）· {profile} · 实时 3D 阴影对比'
        title_font = fit_font(draw, title, 24, text_w)
        draw.text((PAD, PAD), title, font=title_font, fill=INK)
        line1 = '左：原 768 静态图（烘焙投影，未改动）    右：详情常开实时 3D（无开关，WebGL 地面投影）'
        sub_font = fit_font(draw, line1, 15, text_w)
        draw.text((PAD, PAD + 38), line1, font=sub_font, fill=SUB)
        if cmp_info:
            line2 = (f"投影像素占比 live {cmp_info.get('ratioLive')} / static {cmp_info.get('ratioStatic')}"
                     f"（相对 {cmp_info.get('ratioRel')}×），平均透明度 {cmp_info.get('alphaAvgLive')} / {cmp_info.get('alphaAvgStatic')}"
                     f"，右下侧占比 {cmp_info.get('lowerRightRatio')}")
            line2_font = fit_font(draw, line2, 13, text_w)
            draw.text((PAD, PAD + 62), line2, font=line2_font, fill=SUB)

        y_label = PAD + TITLE_H
        x_left = PAD
        x_right = PAD + panel_w + GAP
        tag_font = ImageFont.truetype(FONT, 15, index=2)
        draw.rounded_rectangle((x_left, y_label, x_left + panel_w, y_label + 30), radius=7, fill=LEFT_TINT)
        draw.text((x_left + 10, y_label + 5), '静态 768（含原投影）', font=tag_font, fill=(120, 88, 54))
        draw.rounded_rectangle((x_right, y_label, x_right + panel_w, y_label + 30), radius=7, fill=RIGHT_TINT)
        draw.text((x_right + 10, y_label + 5), '实时 3D（常开 + 地面投影）', font=tag_font, fill=(46, 104, 76))

        y_img = y_label + LABEL_H
        canvas.paste(left, (x_left + (panel_w - left.width) // 2, y_img + (panel_h - left.height) // 2))
        canvas.paste(right, (x_right + (panel_w - right.width) // 2, y_img + (panel_h - right.height) // 2))

        out = SHOTS / f'compare-{profile}-{item_id}.png'
        canvas.save(out, optimize=True)
        made.append(out)

print(f'composed {len(made)} comparison images')
