#!/usr/bin/env python3
"""生成「时空印记」PWA 图标（纯几何绘制，无外部依赖除 Pillow）。

用法: python3 scripts/gen-pwa-icons.py
输出: src/static/pwa/{icon-192,icon-512,icon-maskable-512,apple-touch-icon}.png
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'src', 'static', 'pwa')
BASE = 1024

# 配色
DEEP = (6, 10, 28)          # 深空底色
BLUE = (24, 52, 126)        # 中心亮蓝
GOLD = (255, 214, 130)      # 沙漏金
GOLD_DIM = (222, 176, 96)
RING = (124, 178, 255)


def radial_background(size, inner=BLUE, outer=DEEP):
    """中心亮、边缘暗的径向渐变背景。"""
    grad = Image.radial_gradient('L').resize((size, size), Image.LANCZOS)
    # radial_gradient 中心为 0 → 需要反相：中心要亮
    grad = grad.point(lambda v: 255 - v)
    bg = Image.new('RGB', (size, size), outer)
    tint = Image.new('RGB', (size, size), inner)
    return Image.composite(tint, bg, grad.point(lambda v: int(v * 0.85)))


def draw_stars(img, count=90, seed=7):
    """细碎星点，越靠外越淡。"""
    rnd = random.Random(seed)
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx = cy = img.size[0] / 2
    max_r = img.size[0] / 2
    for _ in range(count):
        ang = rnd.uniform(0, math.tau)
        dist = rnd.uniform(0.15, 0.98) * max_r
        x = cx + math.cos(ang) * dist
        y = cy + math.sin(ang) * dist
        r = rnd.choice([1.2, 1.6, 2.0, 2.6]) * (img.size[0] / BASE)
        alpha = int(rnd.uniform(60, 200) * (1 - dist / max_r * 0.55))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, alpha))
    return Image.alpha_composite(img.convert('RGBA'), layer)


def draw_hourglass(draw, cx, cy, h, color, width):
    """沙漏轮廓：上下两个三角 + 盖板 + 中颈。"""
    w = h * 0.56
    top_y = cy - h / 2
    bot_y = cy + h / 2
    cap = h * 0.05

    # 上下盖板（略宽于三角，形成经典沙漏轮廓）
    draw.rounded_rectangle(
        (cx - w / 2 - h * 0.035, top_y - cap, cx + w / 2 + h * 0.035, top_y + cap * 0.35),
        radius=cap * 0.8, fill=color)
    draw.rounded_rectangle(
        (cx - w / 2 - h * 0.035, bot_y - cap * 0.35, cx + w / 2 + h * 0.035, bot_y + cap),
        radius=cap * 0.8, fill=color)

    # 上三角（沙漏上半）
    draw.line([(cx - w / 2, top_y + cap), (cx, cy), (cx + w / 2, top_y + cap)],
              fill=color, width=width, joint='curve')
    # 下三角（沙漏下半）
    draw.line([(cx - w / 2, bot_y - cap), (cx, cy), (cx + w / 2, bot_y - cap)],
              fill=color, width=width, joint='curve')

    # 上部余沙（倒三角，紧贴瓶颈）
    top_inner = top_y + cap + h * 0.05
    draw.polygon([
        (cx - w * 0.26, top_inner),
        (cx + w * 0.26, top_inner),
        (cx, top_inner + h * 0.20),
    ], fill=color)

    # 下部沙堆
    bot_inner = bot_y - cap
    draw.polygon([
        (cx - w * 0.32, bot_inner),
        (cx + w * 0.32, bot_inner),
        (cx + w * 0.18, bot_inner - h * 0.15),
        (cx - w * 0.18, bot_inner - h * 0.15),
    ], fill=color)


def draw_ring(draw, cx, cy, radius, width, color):
    """外圈时间环，带四段缺口更像刻度。"""
    box = (cx - radius, cy - radius, cx + radius, cy + radius)
    for start, end in ((-8, 82), (92, 172), (188, 268), (278, 352)):
        draw.arc(box, start=start, end=end, fill=color, width=width)


def build(size, content_scale=1.0, rounded=False):
    img = radial_background(size)
    img = draw_stars(img)

    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    cx = cy = size / 2
    unit = size * content_scale  # 内容参考尺寸

    # 外环光晕
    ring_glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(ring_glow)
    draw_ring(gd, cx, cy, unit * 0.345, int(unit * 0.018), RING + (110,))
    ring_glow = ring_glow.filter(ImageFilter.GaussianBlur(size * 0.008))
    layer = Image.alpha_composite(layer, ring_glow)
    d = ImageDraw.Draw(layer)  # composite 返回新对象，必须重建 draw 上下文

    # 外环本体
    draw_ring(d, cx, cy, unit * 0.345, int(unit * 0.013), RING + (235,))

    # 环上刻度点
    for ang in (0, 90, 180, 270):
        rad = math.radians(ang - 90)
        px = cx + math.cos(rad) * unit * 0.345
        py = cy + math.sin(rad) * unit * 0.345
        r = unit * 0.017
        d.ellipse((px - r, py - r, px + r, py + r), fill=GOLD + (255,))

    # 沙漏柔光
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    gdd = ImageDraw.Draw(glow)
    draw_hourglass(gdd, cx, cy, unit * 0.50, GOLD + (70,), int(unit * 0.034))
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.010))
    layer = Image.alpha_composite(layer, glow)
    d = ImageDraw.Draw(layer)  # 同样需要重建

    # 沙漏主线
    draw_hourglass(d, cx, cy, unit * 0.50, GOLD + (255,), int(unit * 0.026))

    img = Image.alpha_composite(img.convert('RGBA'), layer)

    if rounded:
        mask = Image.new('L', (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size, size), radius=int(size * 0.22), fill=255)
        out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask)
        return out
    return img


def main():
    os.makedirs(OUT_DIR, exist_ok=True)

    base = build(BASE, content_scale=1.0)

    targets = [
        ('icon-512.png', 512, 1.0, True),
        ('icon-192.png', 192, 1.0, True),
        ('icon-maskable-512.png', 512, 0.74, False),  # 安全区内居中
        ('apple-touch-icon.png', 180, 0.92, False),   # iOS 自动裁圆
    ]
    for name, size, scale, rounded in targets:
        img = base if (scale == 1.0) else build(BASE, content_scale=scale)
        img = img.resize((size, size), Image.LANCZOS)
        if not rounded:
            # 不透明底，避免 iOS 上黑底
            flat = Image.new('RGB', (size, size), DEEP)
            flat.paste(img, (0, 0), img)
            img = flat
        out = os.path.join(OUT_DIR, name)
        img.save(out, 'PNG', optimize=True)
        print('generated', out, os.path.getsize(out) // 1024, 'KB')

    # 预览图放在 scripts 下，避免被打进应用产物
    preview = build(BASE).resize((512, 512), Image.LANCZOS)
    preview_path = os.path.join(ROOT, 'scripts', 'pwa-icon-preview.jpg')
    preview.convert('RGB').save(preview_path, quality=90)
    print('preview saved:', preview_path)


if __name__ == '__main__':
    main()
