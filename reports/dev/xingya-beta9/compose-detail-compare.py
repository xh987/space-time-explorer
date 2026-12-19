"""合成「改前 702×620 大厚卡 vs 改后原版 440×640 厚卡」左右对比图（430×932 DPR2 / 375×812 DPR3）。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE = Path(__file__).resolve().parent
SHOTS = BASE / 'detail-shell-v1-shots'
OLD = BASE / 'collection-small-shots'
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'

CASES = [
    ('430x932', 'v1-430x932-dpr2-detail-static.png', 'detail-430x932-detail-static.png', 2),
    ('375x812', 'v1-375x812-dpr3-detail-static.png', 'detail-375x812-detail-static.png', 3),
]

PAD = 28
GAP = 28
TITLE_H = 108
BG = (244, 241, 233)
CARD = (255, 253, 248)
INK = (45, 48, 41)
SUB = (110, 106, 96)


def fit_height(img: Image.Image, width: int) -> Image.Image:
    h = round(img.height * width / img.width)
    return img.resize((width, h), Image.LANCZOS)


for vp, new_name, old_name, dpr in CASES:
    left = Image.open(OLD / old_name).convert('RGB')
    right = Image.open(SHOTS / new_name).convert('RGB')
    panel_w = 560
    left = fit_height(left, panel_w)
    right = fit_height(right, panel_w)
    panel_h = max(left.height, right.height)
    total_w = PAD * 2 + panel_w * 2 + GAP
    total_h = PAD * 2 + TITLE_H + panel_h
    canvas = Image.new('RGB', (total_w, total_h), BG)
    draw = ImageDraw.Draw(canvas)
    title_font = ImageFont.truetype(FONT, 26, index=2)
    sub_font = ImageFont.truetype(FONT, 17, index=2)
    tag_font = ImageFont.truetype(FONT, 18, index=2)

    # 顶部标题
    draw.text((PAD, PAD), f'详情页卡壳对比 · {vp} @ DPR{dpr}', font=title_font, fill=INK)
    draw.text((PAD, PAD + 38), '规范：card-shell-v1-history.md §2–§3 + v1.1 开窗材质；列表小卡 / 映射 / 相机未动', font=sub_font, fill=SUB)

    x_left = PAD
    x_right = PAD + panel_w + GAP
    y_panel = PAD + TITLE_H

    # 面板标题
    draw.rounded_rectangle((x_left, y_panel - 4, x_left + panel_w, y_panel + 40), radius=8, fill=(232, 226, 213))
    draw.text((x_left + 14, y_panel + 4), '改前：702×620 大厚卡（旧版）', font=tag_font, fill=(120, 88, 54))
    draw.rounded_rectangle((x_right, y_panel - 4, x_right + panel_w, y_panel + 40), radius=8, fill=(223, 236, 226))
    draw.text((x_right + 14, y_panel + 4), '改后：原版 440×640 厚卡（8 层纸坯 · 7°/−22°）', font=tag_font, fill=(46, 104, 76))

    y_img = y_panel + 52
    canvas.paste(left, (x_left, y_img))
    canvas.paste(right, (x_right, y_img))

    out = SHOTS / f'compare-702-vs-v1-{vp}.png'
    canvas.save(out, optimize=True)
    print(out, canvas.size)
