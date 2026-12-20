#!/usr/bin/env python3
"""Generate an offline, dependency-free achievement overview from achievements.json."""
from __future__ import annotations

import csv
import html
import json
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
DOC = json.loads((HERE / 'achievements.json').read_text(encoding='utf-8'))
ROWS = list(csv.DictReader((HERE / 'item-achievement-map.csv').open(encoding='utf-8-sig')))
BY_ACH = defaultdict(list)
for row in ROWS:
    BY_ACH[row['achievementId']].append(row)

RARITY = {
    'common': ('普通', '#64748b'),
    'rare': ('稀有', '#2563eb'),
    'epic': ('史诗', '#7c3aed'),
    'legendary': ('传说', '#d97706'),
    'mythic': ('神话', '#e11d48'),
}
SLOT = {
    'headwear': '头饰', 'hairClip': '发夹', 'ear': '耳饰', 'mask': '面饰',
    'glasses': '眼镜', 'back': '背饰', 'tool': '手持',
}

cards = []
for ach in DOC['achievements']:
    rarity_name, rarity_color = RARITY[ach['rarity']]
    held = ach['contentHold']
    rewards = []
    for item in BY_ACH[ach['id']]:
        badge = ' · 审核锁定' if item['contentHold'] == 'true' else ''
        source = f"{item['originalCollectionId']} → " if item['originalCollectionId'] else ''
        rewards.append(
            f'<li title="{html.escape(source + item["itemId"])}">'
            f'<span>{html.escape(item["itemName"])}</span>'
            f'<small>{html.escape(SLOT.get(item["slot"], item["slot"]))}{badge}</small></li>'
        )
    cards.append(f'''
    <article class="card {'held' if held else ''}" data-rarity="{ach['rarity']}" data-hold="{str(held).lower()}">
      <div class="top"><span class="rarity" style="--rarity:{rarity_color}">{rarity_name}</span><span class="count">{len(ach['rewardItemIds'])} 件</span></div>
      <h3>{html.escape(ach['name'])}</h3>
      <code>{html.escape(ach['id'])}</code>
      <p class="desc">{html.escape(ach['desc'])}</p>
      <div class="condition">{html.escape(ach['condition']['formula'])}</div>
      <div class="progress">{html.escape(ach['progress']['display'])}</div>
      {'<div class="hold">内容审核门：玩法进度可先完成，物品逐件批准后发放。</div>' if held else ''}
      <ul class="rewards">{''.join(rewards)}</ul>
    </article>''')

page = f'''<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>星芽 · 100 件配饰成就获取设计</title>
<style>
:root{{--ink:#18231c;--muted:#66736a;--paper:#f5f3ea;--card:#fffdf7;--line:#dfe3d8;--green:#285943}}
*{{box-sizing:border-box}}body{{margin:0;background:radial-gradient(circle at 10% 0,#e1eee2,transparent 34rem),var(--paper);color:var(--ink);font:14px/1.65 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}}
header{{max-width:1320px;margin:auto;padding:44px 28px 22px}}.eyebrow{{color:var(--green);font-weight:750;letter-spacing:.12em;font-size:12px}}
h1{{font-size:clamp(28px,4vw,46px);line-height:1.15;margin:10px 0 14px;letter-spacing:-.03em}}header p{{max-width:850px;color:var(--muted);margin:6px 0}}
.stats{{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}}.stat{{background:#ffffffa8;border:1px solid var(--line);border-radius:14px;padding:10px 16px;min-width:110px}}.stat b{{display:block;font-size:24px;color:var(--green)}}.stat span{{font-size:12px;color:var(--muted)}}
nav{{position:sticky;top:0;z-index:3;background:#f5f3eae8;backdrop-filter:blur(12px);border-block:1px solid var(--line)}}.nav-inner{{max-width:1320px;margin:auto;padding:12px 28px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}}
button,select{{font:inherit;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:7px 13px;cursor:pointer}}button.active{{background:var(--green);color:white;border-color:var(--green)}}select{{margin-left:auto;border-radius:10px}}
main{{max-width:1320px;margin:26px auto 70px;padding:0 28px;display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:18px}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:20px;box-shadow:0 8px 26px #263d2b08;display:flex;flex-direction:column;min-width:0}}.card.held{{border-style:dashed;border-color:#c59342;background:#fffaf0}}
.top{{display:flex;justify-content:space-between;align-items:center}}.rarity{{color:var(--rarity);background:color-mix(in srgb,var(--rarity) 9%,white);border:1px solid color-mix(in srgb,var(--rarity) 28%,white);padding:2px 10px;border-radius:999px;font-weight:700;font-size:12px}}.count{{color:var(--muted);font-size:12px}}
h3{{font-size:19px;margin:13px 0 2px}}code{{font-size:10.5px;color:#78847c;word-break:break-all}}.desc{{color:#46534a;min-height:46px}}.condition{{font:11px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;background:#eef2eb;border-radius:9px;padding:8px 10px;overflow-wrap:anywhere}}.progress{{font-size:12px;color:var(--green);margin:9px 0}}.hold{{font-size:12px;color:#8a5815;background:#fff0d4;border-radius:9px;padding:8px 10px;margin-bottom:8px}}
.rewards{{list-style:none;padding:12px 0 0;margin:10px 0 0;border-top:1px solid var(--line);display:grid;gap:7px}}.rewards li{{display:flex;justify-content:space-between;gap:10px;align-items:baseline}}.rewards small{{color:var(--muted);white-space:nowrap;font-size:11px}}
footer{{max-width:1320px;margin:0 auto 50px;padding:0 28px;color:var(--muted);font-size:12px}}.note{{background:#fff8e8;border:1px solid #ead7ad;border-radius:14px;padding:14px 18px;margin-top:16px}}[hidden]{{display:none!important}}
@media(max-width:600px){{header{{padding-top:28px}}main{{grid-template-columns:1fr;padding-inline:16px}}nav .nav-inner{{padding-inline:16px}}select{{margin-left:0}}}}
</style></head><body>
<header><div class="eyebrow">XINGYA · ACHIEVEMENT DESIGN</div><h1>让 100 件配饰<br>通过正常玩法找到主人</h1>
<p>23 个新成就，每件物品恰好绑定一次。4 个普通、9 个稀有、6 个史诗、3 个传说、1 个神话；另设 3 个内容审核门。</p>
<div class="note"><b>待开发核对：</b>五科“不同题至少答对一次”selector、去重收藏、残片余额和 30 日首通双指标需要接入；神话成就页样式需补充。生物/化学当前已开放，仍需回归学科可见性开关。此页只是交付示意，不是正式 UI。</div>
<div class="stats"><div class="stat"><b>100</b><span>唯一物品</span></div><div class="stat"><b>23</b><span>成就</span></div><div class="stat"><b>86</b><span>普通玩法发放</span></div><div class="stat"><b>14</b><span>审核后逐件发放</span></div></div></header>
<nav><div class="nav-inner"><button class="active" data-filter="all">全部</button><button data-filter="normal">普通玩法</button><button data-filter="hold">内容审核门</button><select id="rarity" aria-label="按稀有度筛选"><option value="all">全部稀有度</option><option value="common">普通</option><option value="rare">稀有</option><option value="epic">史诗</option><option value="legendary">传说</option><option value="mythic">神话</option></select></div></nav>
<main id="cards">{''.join(cards)}</main>
<footer>数据源：achievements.json / item-achievement-map.csv。未改业务代码、未注册正式成就、未 push。mor-007 国旗款只在 content hold 组，审核通过前保持锁定且不售卖。</footer>
<script>
const buttons=[...document.querySelectorAll('button[data-filter]')];const rarity=document.querySelector('#rarity');let mode='all';
function apply(){{document.querySelectorAll('.card').forEach(c=>{{const okMode=mode==='all'||(mode==='hold'?c.dataset.hold==='true':c.dataset.hold==='false');const okRarity=rarity.value==='all'||c.dataset.rarity===rarity.value;c.hidden=!(okMode&&okRarity)}})}}
buttons.forEach(b=>b.addEventListener('click',()=>{{buttons.forEach(x=>x.classList.remove('active'));b.classList.add('active');mode=b.dataset.filter;apply()}}));rarity.addEventListener('change',apply);
</script></body></html>'''
(HERE / 'achievement-overview.html').write_text(page, encoding='utf-8')
print(f'wrote {len(achievements) if False else len(DOC["achievements"])} cards, {len(ROWS)} item rows')
