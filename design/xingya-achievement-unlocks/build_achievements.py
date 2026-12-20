#!/usr/bin/env python3
"""Build the design-only achievement binding for the 100 pending apparel items."""
from __future__ import annotations

import csv
import hashlib
import json
import os
import re
import tarfile
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORKSPACE = Path(os.environ.get('XINGYA_WORKSPACE', HERE.parents[1]))
SHARED = Path(os.environ.get(
    'XINGYA_PACK_ROOT',
    '/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15',
))
PACKS = SHARED
TOTAL_LEDGER = WORKSPACE / 'design/xingya-collectible-wearables-total/xingya-100-ledger.csv'
SRC_ACHIEVEMENTS = WORKSPACE / 'src/utils/achievements.js'
SRC_PARTNER_ITEMS = WORKSPACE / 'src/utils/partnerItems.js'
DATE = '2026-12-20'
SUBJECT_NAMES = {'history': '历史', 'geography': '地理', 'morality': '道德与法治', 'biology': '生物', 'chemistry': '化学'}


def condition(metric: str, target: int, *, subject: str | None = None,
              window: str = 'lifetime', first_correct_only: bool = False,
              daily_cap: str = 'none-new', counting: str = '',
              formula: str | None = None, sample: int | None = None,
              rate: int | None = None) -> dict:
    if metric == 'firstPassAccuracy30d':
        formula = (
            f'firstPassAnswered30d >= {sample} AND '
            f'floor(100 * firstPassCorrect30d / firstPassAnswered30d) >= {rate}'
        )
    elif metric == 'subjectCorrectDistinct' and subject:
        formula = f'subjectCorrectDistinct.{subject} >= {target}'
    else:
        formula = formula or f'{metric} >= {target}'
    return {
        'metric': metric,
        'subject': subject,
        'operator': '>=',
        'target': target,
        'window': window,
        'firstCorrectOnly': first_correct_only,
        'dailyCap': daily_cap,
        'counting': counting,
        'formula': formula,
        'sample': sample,
        'rate': rate,
        'latchOnThreshold': True,
        'revokeOnSpendOrDecay': False,
    }


def progress(metric: str, target: int, unit: str = '', *, subject: str | None = None,
             sample: int | None = None, rate: int | None = None) -> dict:
    if metric == 'firstPassAccuracy30d':
        return {
            'type': 'sample-and-rate',
            'fields': ['firstPassAnswered30d', 'firstPassCorrect30d', 'firstPassAccuracy30d'],
            'targets': {'answered': sample, 'accuracyPercent': rate},
            'display': f'首通 {{answered}}/{sample} 题 · 正确率 {{accuracy}}%（需 ≥{rate}%）',
            'percentageFormula': (
                'answeredDone && rateDone ? 100 : '
                'min(99, round(50 * min(answered / sample, 1) + '
                '50 * min(accuracy / rate, 1)))'
            ),
        }
    field = f'subjectCorrectDistinct.{subject}' if subject else metric
    return {
        'type': 'single-number',
        'fields': [field],
        'currentField': field,
        'target': target,
        'unit': unit,
        'display': f'{{current}}/{target}{unit}',
        'percentageFormula': 'min(100, floor(100 * current / target))',
        'completionText': '已达成，奖励按审核状态发放' if unit == '审核' else '已达成',
    }


def ach(aid: str, name: str, desc: str, category: str, rarity: str,
        cond: dict, prog: dict, rewards: list[str], *, hold: bool = False,
        note: str = '') -> dict:
    assert aid.startswith('ach-')
    assert 3 <= len(rewards) <= 6, (aid, len(rewards))
    return {
        'id': aid,
        'name': name,
        'desc': desc,
        'category': category,
        'rarity': rarity,
        'condition': cond,
        'progress': prog,
        'rewardItemIds': rewards,
        'contentHold': hold,
        'contentHoldItemIds': rewards[:] if hold else [],
        'rewardRelease': (
            'For each listed item: record achievement completion; create a pending reward; '
            'grant only after that item has explicit content approval. Approval later needs no replay.'
            if hold else
            'Grant all rewardItemIds once when the condition first evaluates true; no coins or exp are added by this design.'
        ),
        'designNote': note,
    }


A: list[dict] = []

# 4 common, immediate goals; all 18 original head/face items are included here.
A.append(ach(
    'ach-first-answers', '开学新装扮', '累计作答 30 题，领取五件音符与蝴蝶结发夹。',
    'answer', 'common', condition('totalAnsweredAll', 30,
        counting='复用 getUnifiedAnswerTotals 的累计答题口径；该字段包含其现有各模式与重答写入，不改成首通。'),
    progress('totalAnsweredAll', 30, ' 题'),
    ['ah1-clip-music', 'ah1-clip-bow', 'ah1-clip-daisy', 'ah1-clip-pearl', 'ah1-clip-key']))
A.append(ach(
    'ach-study-seven-days', '七日共读', '累计学习 7 天，领取五件轻量眼镜与画笔画夹。',
    'study', 'common', condition('studyDays', 7,
        counting='user.studyDays；每个本地自然日首次有效作答只增加 1，挑战、复习等现有标记学习日路径沿用。'),
    progress('studyDays', 7, ' 天'),
    ['ah1-glass-hex', 'ah1-glass-browline', 'ah1-glass-rimless', 'ah1-glass-shutter', 'ah1-clip-brush']))
A.append(ach(
    'ach-streak-seven', '连续一周', '统一天数口径下连续打卡 7 天。',
    'streak', 'common', condition('streakDays', 7,
        counting='store.streakDays；沿用现有统一打卡/每日一题连续天数，断档后按现有规则重新计算。'),
    progress('streakDays', 7, ' 天'),
    ['ah1-hat-crane', 'ah1-hat-windmill', 'ah1-hat-strawberry', 'ah1-hat-acorn']))
A.append(ach(
    'ach-first-ten-collectibles', '初次拾遗', '旅途收藏达到 10 种，领取樱桃、圆铃与两顶小帽。',
    'collection', 'common', condition('collectionUniqueOwned', 10,
        counting='从 user.companionCollection.owned 提取当前 100 种收藏品并去重；重复 ID 不计数，不改变旧 collectionOwned 成就。'),
    progress('collectionUniqueOwned', 10, ' 种'),
    ['ah1-ear-cherry', 'ah1-ear-bell', 'ah1-hat-teapot', 'ah1-hat-kite']))

# 9 rare tracks: practice, review, first-pass accuracy, five subjects, fragments.
A.append(ach(
    'ach-mastered-thirty', '错题修补师', '彻底掌握 30 道不同的错题。',
    'wrong', 'rare', condition('masteredCount', 30,
        counting='store.masteredQuestionIds 按题目 ID 去重后的数量；手动掌握、复习毕业和现有同步掌握路径均沿用。题目之后答错被移出名册时，成就已闩锁不回收。'),
    progress('masteredCount', 30, ' 题'),
    ['cw3-back-seedbag', 'cw3-ear-shell', 'cw4-clip-honeycomb', 'cw2-mask-butterfly']))
A.append(ach(
    'ach-card-read-fifty', '卡片研读五十', '翻开 50 张不同的知识卡。',
    'cards', 'rare', condition('cardReadDistinct', 50,
        counting='沿用 calculateStats 的 cardReadDistinct：cardReview 中 views>0 的不同 canonical 卡 ID；重复翻看同一卡不增加。'),
    progress('cardReadDistinct', 50, ' 张'),
    ['cw7-hat-frog', 'cw3-mask-scale', 'cw2-hat-nest', 'cw3-clip-eco']))
A.append(ach(
    'ach-first-pass-accuracy-75', '稳准第一步', '近 30 个本地自然日首通作答满 100 题，且首通正确率不低于 75%。',
    'accuracy', 'rare', condition('firstPassAccuracy30d', 75, sample=100, rate=75,
        window='rolling-local-30-days', first_correct_only=True,
        daily_cap='沿用 dailyStats 每设备每日 2,000 题异常截断；不另设新上限。',
        counting='使用 dailyStats 首通 answered/correct；旧关重打、挑战、冲刺和复习只记学习日，不进入该分子/分母。'),
    progress('firstPassAccuracy30d', 75, sample=100, rate=75),
    ['cw8-clip-ammonite', 'cw8-clip-cell-slide', 'cw2-clip-molecule', 'cw8-clip-charcoal']))

for subject, target, rewards in [
    ('history', 100, ['cw2-clip-coin', 'cw3-clip-oracle', 'cw5-clip-silkroll', 'cw5-clip-porcelain']),
    ('geography', 100, ['cw5-clip-dates', 'cw5-ear-coffee', 'cw8-clip-rubber-drop', 'cw5-clip-woodenshoe', 'cw6-clip-leaf']),
    ('morality', 100, ['cw7-clip-balance', 'cw4-clip-volunteer-heart', 'cw6-clip-family-house', 'cw6-tool-honesty-seal']),
    ('biology', 100, ['cw2-ear-leaf', 'cw7-clip-insect', 'cw3-hat-feather', 'cw3-clip-pinecone', 'cw6-clip-mushroom']),
    ('chemistry', 100, ['cw3-clip-element', 'cw6-ear-blue-glass-pair', 'cw2-ear-crystal', 'cw4-clip-ph-strip']),
]:
    A.append(ach(
        f'ach-subject-{subject}-100', f'{SUBJECT_NAMES[subject]}百题掌握',
        f'{SUBJECT_NAMES[subject]}学科有 100 道不同题目至少答对一次。',
        'subject', 'rare', condition('subjectCorrectDistinct', target, subject=subject,
            counting='遍历 questionStats，按 getQuestionSubjectById 的 history/geography/morality/biology/chemistry 分类；同一 question.id 只计一次，correct>=1 即计入。允许之后答对，但禁止重复刷同一题充数；这不是首次尝试正确率，也不等同 masteredQuestionIds。'),
        progress('subjectCorrectDistinct', target, ' 题', subject=subject), rewards))

A.append(ach(
    'ach-fragments-120', '残片储蓄罐', '当前通用残片余额达到 120。达成后即永久解锁，之后兑换消耗不回收饰品。',
    'collection', 'rare', condition('fragmentsBalance', 120,
        counting='读取 user.companionCollection.fragments 当前余额，不把兑换消耗或 3:1 转换计成累计获得；每次残片增加后先检查解锁，再允许消费。'),
    progress('fragmentsBalance', 120, ' 片'),
    ['cw6-clip-ore', 'cw8-tool-weight', 'cw6-tool-protection-handbook', 'cw6-tool-red-storybook']))

# 4 epic tracks.
A.append(ach(
    'ach-collection-forty', '收藏成册', '旅途收藏达到 40 种。',
    'collection', 'epic', condition('collectionUniqueOwned', 40,
        counting='仅当前配置内的收藏 ID，重复 ID 去重；出游和残片兑换获得都算，重复获取不增加种数。'),
    progress('collectionUniqueOwned', 40, ' 种'),
    ['cw5-back-paintedpot', 'cw2-back-yarn', 'cw4-back-spicepouch', 'cw5-back-teatin', 'cw2-tool-sand']))
A.append(ach(
    'ach-challenge-stars-80', '挑战星途', '真实挑战关累计获得 80 星。',
    'challenge', 'epic', condition('challengeStarsSum', 80,
        counting='沿用 calculateStats：只累计当前真实挑战 key 的 challengeStars 最佳星级；重复挑战不重复累加。'),
    progress('challengeStarsSum', 80, ' 星'),
    ['cw4-back-icecore', 'cw7-hat-camel', 'cw7-back-folded-carpet', 'cw8-ear-yak-tassel']))
A.append(ach(
    'ach-levels-100', '百关行者', '累计完成 100 个真实关卡。',
    'levels', 'epic', condition('completedLevels', 100,
        counting='沿用 levelProgress 中当前配置仍存在且 completed=true 的唯一关卡；旧占位课不计，重打同一关不增加数量。'),
    progress('completedLevels', 100, ' 关'),
    ['cw4-tool-compass-history', 'cw5-tool-telephone', 'cw3-tool-gavel', 'cw6-tool-labor-hammer']))
A.append(ach(
    'ach-three-star-50', '五十颗完美星', '50 个真实关卡达到三星。',
    'levels', 'epic', condition('threeStarLevels', 50,
        counting='按唯一 levelProgress key 统计 stars>=3；同一关反复重打不重复计数。'),
    progress('threeStarLevels', 50, ' 关'),
    ['cw5-hat-koala', 'cw5-hat-penguin', 'cw2-hat-fox', 'cw6-clip-coral']))

# 2 legendary + 1 mythic.
A.append(ach(
    'ach-five-subjects-300', '五科根基', '五个学科各有 300 道不同题目至少答对一次。',
    'subject', 'legendary', condition('subjectCorrectDistinctMin', 300,
        formula='min(history, geography, morality, biology, chemistry of subjectCorrectDistinct) >= 300',
        counting='与单项百题使用同一 question.id 去重集合，取五科不同答对题数的最小值；任一科不足 300 都不达成。不要把旧 subjectCorrectMin 的累计答对次数直接套入本条件。'),
    progress('subjectCorrectDistinctMin', 300, ' 题（五科各自）'),
    ['cw4-clip-dove', 'cw3-clip-salt', 'cw6-back-time-capsule', 'cw6-back-moss-bottle', 'cw8-back-closed-bottle']))
A.append(ach(
    'ach-first-pass-accuracy-90', '严谨学者', '近 30 个本地自然日首通作答满 500 题，且首通正确率不低于 90%。',
    'accuracy', 'legendary', condition('firstPassAccuracy30d', 90, sample=500, rate=90,
        window='rolling-local-30-days', first_correct_only=True,
        daily_cap='沿用 dailyStats 每设备每日 2,000 题异常截断；不另设新上限。',
        counting='只使用首通 answered/correct；至少 500 题才判定，避免少量题刷满。30 日窗口只覆盖现有 dailyStats 保留期，不补造 lifetime 首通数据。'),
    progress('firstPassAccuracy30d', 90, sample=500, rate=90),
    ['cw3-clip-letter', 'cw4-clip-civilized-web', 'cw8-clip-color-chart', 'cw4-clip-unity']))
A.append(ach(
    'ach-challenge-stars-300', '三百星远征', '真实挑战关累计获得 300 星。不替换、不改名旧 challenge_star_300。',
    'challenge', 'mythic', condition('challengeStarsSum', 300,
        counting='与旧 challenge_star_300 使用同一 challengeStarsSum 最佳星级口径；新 ID 只负责本批饰品，旧成就的金币/经验和已有奖励保持不变。'),
    progress('challengeStarsSum', 300, ' 星'),
    ['cw2-clip-satellite', 'cw2-tool-compass', 'cw8-clip-plant-cell', 'cw3-tool-potion']))

# 3 content-gated tracks. These still have ordinary computable gameplay conditions.
A.append(ach(
    'ach-content-civic-law-review', '法治与公共记忆·审核后发放', '道德与法治有 150 道不同题目至少答对一次；组内物品须逐件完成内容审核后发放。',
    'contentHold', 'epic', condition('subjectCorrectDistinct', 150, subject='morality',
        counting='与五科百题使用同一 question.id 去重口径；玩法达成与内容批准分开记录。'),
    progress('subjectCorrectDistinct', 150, ' 题', subject='morality'),
    ['cw4-clip-flag', 'cw2-clip-constitution', 'cw7-clip-class-scroll', 'cw7-back-civil-code-scroll', 'cw4-clip-medal-rays'],
    hold=True,
    note='cw4-clip-flag (mor-007) remains locked until explicit compliance approval; no coin sale and no ordinary achievement binding. Preserve flag texture, proportions and upright display; suggested price 0.'))
A.append(ach(
    'ach-content-history-print-review', '历史记忆与文字·审核后发放', '历史有 150 道不同题目至少答对一次；原有文字、纪念符号和历史主题物品须审核后发放。',
    'contentHold', 'epic', condition('subjectCorrectDistinct', 150, subject='history',
        counting='与五科百题使用同一 question.id 去重口径；玩法达成不代表内容获批。'),
    progress('subjectCorrectDistinct', 150, ' 题', subject='history'),
    ['cw4-clip-founding-medal', 'cw5-clip-typeblock', 'cw5-back-scroll', 'cw7-clip-may-fourth', 'cw7-back-bamboo-roll'],
    hold=True,
    note='Do not transcribe, interpret or add text. May Fourth, founding/official themes, Dunhuang and movable-type source glyphs require the stated review.'))
A.append(ach(
    'ach-content-bronze-review', '青铜与军阵·审核后发放', '完成 30 个真实关卡；组内历史器物与甲胄须完成内容审核后发放。',
    'contentHold', 'legendary', condition('completedLevels', 30,
        counting='只计当前配置真实关卡的唯一 completed 记录；重打不增加。'),
    progress('completedLevels', 30, ' 关'),
    ['cw7-clip-bronze-ding', 'cw8-hat-general-plume', 'cw8-clip-armor', 'cw8-tool-bronze-jue'],
    hold=True,
    note='Historical-theme decorative reinterpretation only; no replica, provenance, dating, ritual or official-authorization claim.'))

# Load the authoritative item identities.
ledger_rows = list(csv.DictReader(TOTAL_LEDGER.open(encoding='utf-8-sig')))
source_names = {r['sourceId']: r['sourceName'] for r in ledger_rows if r['status'] == 'MADE'}
source_names.update({r['sourceId']: r['sourceName'] for r in ledger_rows if r['sourceId'] not in source_names})
source_text = (WORKSPACE / 'src/data/collectibles.js').read_text(encoding='utf-8')
source_rarities = {
    match.group(1): match.group(2)
    for match in re.finditer(
        r"\{ id: '([^']+)', subject: '[^']+', subjectName: '[^']+', rarity: '([^']+)'",
        source_text,
    )
}
assert len(source_rarities) == 100, len(source_rarities)

items: dict[str, dict] = {}
for batch in range(2, 9):
    path = PACKS / f'xingya-collectible-wearables-b{batch}/items.json'
    doc = json.loads(path.read_text(encoding='utf-8'))
    for row in doc['items']:
        sid = row['source']['id']
        items[row['id']] = {
            'itemId': row['id'], 'itemName': row['name'], 'slot': row['slot'],
            'sourceKind': 'collectible-100', 'originalCollectionId': sid,
            'originalCollectionName': source_names.get(sid, ''),
            'sourceRarity': source_rarities[sid],
            'sourceDesignBatch': f'b{batch}',
        }

ah1_tar = PACKS / 'xingya-apparel-head-b1/xingya-apparel-head-b1.tar.gz'
with tarfile.open(ah1_tar, 'r:gz') as tf:
    member = tf.getmember('xingya-apparel-head-b1/items.json')
    ah1 = json.load(tf.extractfile(member))
for row in ah1['items']:
    items[row['id']] = {
        'itemId': row['id'], 'itemName': row['name'], 'slot': row['slot'],
        'sourceKind': 'apparel-head-original', 'originalCollectionId': '',
        'originalCollectionName': '', 'sourceRarity': 'apparel-original', 'sourceDesignBatch': 'ah1',
    }

# Validate the exact scope and one-to-one binding before writing anything.
reward_to_ach: dict[str, str] = {}
duplicates: list[str] = []
unknown: list[str] = []
for row in A:
    for iid in row['rewardItemIds']:
        if iid not in items:
            unknown.append(f'{row["id"]}:{iid}')
            continue
        if iid in reward_to_ach:
            duplicates.append(f'{iid}: {reward_to_ach[iid]} / {row["id"]}')
            continue
        reward_to_ach[iid] = row['id']
missing = sorted(set(items) - set(reward_to_ach))
extra = sorted(set(reward_to_ach) - set(items))
assert not unknown, f'unknown {unknown}'
assert not duplicates, f'duplicates {duplicates}'
assert not missing, f'missing {missing}'
assert not extra, f'extra {extra}'
assert len(items) == 100, len(items)

# Existing IDs and old item rewards are scanned, never rewritten.
existing_ids = set(re.findall(r"\bid:\s*['\"]([^'\"]+)['\"]", SRC_ACHIEVEMENTS.read_text(encoding='utf-8')))
assert len(existing_ids) >= 190
new_ids = [row['id'] for row in A]
assert len(new_ids) == len(set(new_ids))
assert not (set(new_ids) & existing_ids), set(new_ids) & existing_ids
partner_text = SRC_PARTNER_ITEMS.read_text(encoding='utf-8')
old_reward_block = partner_text.split('const ACHIEVEMENT_UNLOCK = {', 1)[1].split('}', 1)[0]
old_reward_items = set(re.findall(r"['\"]([^'\"]+)['\"]\s*:\s*\{\s*achievement:", old_reward_block))
assert not (set(reward_to_ach) & old_reward_items), set(reward_to_ach) & old_reward_items
assert 'challenge_star_300' in existing_ids

metric_registry = {
    'totalAnsweredAll': {
        'source': 'getUnifiedAnswerTotals(user).answered',
        'status': 'existing-calculation',
        'note': 'user.totalAnswered 与 metrics.answeredAll 取最大值；不是首通专用字段。',
    },
    'studyDays': {'source': 'user.studyDays', 'status': 'existing-calculation', 'note': '每个本地自然日最多 +1。'},
    'streakDays': {'source': 'store.streakDays', 'status': 'existing-calculation', 'note': '统一打卡/每日一题连续天数。'},
    'masteredCount': {'source': 'calculateStats(store).masteredCount', 'status': 'existing-calculation', 'note': 'masteredQuestionIds 去重数量；掌握后又答错会移出名册，因此必须闩锁。'},
    'cardReadDistinct': {'source': 'calculateStats(store).cardReadDistinct', 'status': 'existing-calculation', 'note': 'cardReview 中 views>0 的不同 canonical 卡 ID。'},
    'challengeStarsSum': {'source': 'calculateStats(store).challengeStarsSum', 'status': 'existing-calculation', 'note': '仅真实挑战 key 的最佳星数。'},
    'completedLevels': {'source': 'calculateStats(store).completedLevels', 'status': 'existing-calculation'},
    'threeStarLevels': {'source': 'calculateStats(store).threeStarLevels', 'status': 'existing-calculation'},
    'subjectCorrectDistinct': {
        'source': 'questionStats keys with correct>=1 + getQuestionSubjectById',
        'status': 'derived-new-readonly-selector',
        'note': '按 question.id 去重，不使用 subjectCorrect 的累计 correct 次数。标准 key 为 history/geography/morality/biology/chemistry；与 atlas 的 his/geo/mor/bio/che 映射需在 adapter 显式完成。',
    },
    'subjectCorrectDistinctMin': {
        'source': 'min(five subjectCorrectDistinct values)',
        'status': 'derived-formula',
        'note': '不能复用旧 subjectCorrectMin；旧字段是累计答对次数的最小值，两者口径不同。',
    },
    'subjectCorrectMinLegacy': {'source': 'calculateStats(store).subjectCorrectMin', 'status': 'existing-calculation-not-used-by-new-subject-achievements'},
    'collectionUniqueOwned': {
        'source': 'user.companionCollection.owned',
        'status': 'derived-new-readonly-view',
        'note': '过滤当前 100 种藏品并用 Set 去重；不要改变旧 collectionOwned 的计算。',
    },
    'fragmentsBalance': {
        'source': 'user.companionCollection.fragments',
        'status': 'existing-user-field-needs-stats-exposure',
        'note': '当前余额而非累计获得；在残片增加事务后立即做阈值闩锁，再允许兑换消费。',
    },
    'firstPassAnswered30d': {
        'source': 'getAnswerStatsInRange(store, now-29-local-day-start, now) + dailyStats',
        'status': 'derivable-from-existing-dailyStats',
        'note': '首通 answered，按设备桶合并；只保留最近 30 个本地自然日。',
    },
    'firstPassCorrect30d': {
        'source': 'getAnswerStatsInRange(...).correct',
        'status': 'derivable-from-existing-dailyStats',
        'note': '首通 correct；重打、挑战、冲刺、复习不进入首通题数。',
    },
    'firstPassAccuracy30d': {
        'source': 'floor(100 * firstPassCorrect30d / firstPassAnswered30d)',
        'status': 'derived-formula',
        'note': '必须与最低样本量同时判定； answered=0 时进度显示 0%，不能判为达标。',
    },
}

rarity_counts = Counter(row['rarity'] for row in A)
category_counts = Counter(row['category'] for row in A)
slot_counts = Counter(items[iid]['slot'] for iid in reward_to_ach)

doc = {
    'schema': 'xingya-achievement-unlocks/v1',
    'designDate': DATE,
    'status': 'design-only-not-registered-in-production; no business code changed',
    'scope': {
        'requestedTotal': 100,
        'collectibleWearables': 82,
        'headFaceApparel': 18,
        'bodyAndShoesExcluded': 18,
        'slots': sorted(slot_counts),
        'slotCounts': dict(slot_counts),
    },
    'existingAchievementAudit': {
        'source': 'src/utils/achievements.js',
        'scannedIdDeclarations': len(existing_ids),
        'newIdPrefix': 'ach-',
        'idCollisionCount': 0,
        'legacyChallengeStar300': {
            'id': 'challenge_star_300', 'metric': 'challengeStarsSum', 'target': 300,
            'action': 'unchanged; ach-challenge-stars-300 is a separate reward achievement',
        },
        'legacyRewardItemIds': sorted(old_reward_items),
        'rewardItemCollisionCount': 0,
        'note': 'The historical achievement IDs do not use ach- prefix. Do not rename or reuse them.',
    },
    'rewardPolicy': {
        'itemsPerAchievement': [3, 6],
        'actualRewardCounts': dict(Counter(len(row['rewardItemIds']) for row in A)),
        'eachItemExactlyOneAchievement': True,
        'grantMode': 'one-time per achievement and item; threshold latch; no duplicate grants after cloud sync',
        'coinsOrExp': 'none from this design; legacy achievement reward tables remain unchanged',
        'pricePolicy': 'reward-only, not coins. This supersedes only the earlier ah1 coins-suggestion for this design proposal.',
        'contentHold': 'Item-level release gate. Gameplay completion may be recorded while approval is pending; unapproved items are not granted or shown as owned.',
        'cloudAndIdempotency': 'Use achievement ID + item ID as the grant idempotency key. Repeated evaluation and multi-device sync must not grant duplicates.',
    },
    'metricRegistry': metric_registry,
    'questionBankCapacityAudit': {
        'source': 'src/packageQuiz/quizKit/quiz-book-map.json + src/static/quiz/manifest.json',
        'method': 'Load each registered non-empty quiz JSON, count unique q.id within each subject. Duplicate IDs across books, if any, must be deduplicated again at runtime.',
        'uniqueQuestionIdsBySubject': {
            'history': 6044, 'morality': 2346, 'geography': 2091,
            'biology': 1308, 'chemistry': 813,
        },
        'allFiveSubjectsHaveAtLeast300': True,
        'reachabilityAudit': 'src/utils/subjectVisibility.js sets biology:true and chemistry:true (updated 2026-11-05); volume-select.vue uses getVisibleSubjects. The older questionLoader comment saying biology/chemistry are hidden by default is stale. Keep the visibility switch in regression tests: setting either subject to false would make its distinct-question achievements de facto locked.',
        'notClaimed': 'This does not validate every question, grade availability, future content changes, or an individual learner\'s progress.',
    },
    'raritySupport': {
        'used': dict(rarity_counts),
        'existingAchievementRarities': ['common', 'rare', 'epic', 'legendary'],
        'mythicNote': 'mythic is already used by collectibles but not in ACHIEVEMENT_REWARDS. The achievement page needs a mythic style mapping; no coins/exp entry is required because this track grants items only. Do not silently convert it to legendary.',
    },
    'contentHoldPolicy': {
        'normalAchievementCount': sum(not row['contentHold'] for row in A),
        'contentHoldAchievementCount': sum(row['contentHold'] for row in A),
        'heldItemCount': sum(len(row['contentHoldItemIds']) for row in A),
        'flagItem': 'cw4-clip-flag',
        'flagSourceId': 'mor-007',
        'flagRule': 'Only in ach-content-civic-law-review; never in the ordinary reward track, never coin-purchasable; remains locked until compliance approval. Approval does not require replaying the achievement.',
    },
    'achievementCount': len(A),
    'achievements': A,
}

(HERE / 'achievements.json').write_text(json.dumps(doc, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

csv_fields = [
    'sourceKind', 'originalCollectionId', 'originalCollectionName', 'sourceRarity', 'sourceDesignBatch',
    'itemId', 'itemName', 'slot', 'achievementId', 'achievementName', 'category', 'rarity',
    'unlockType', 'contentHold', 'conditionFormula', 'progressDisplay', 'pricePolicy', 'reviewNote',
]
with (HERE / 'item-achievement-map.csv').open('w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=csv_fields)
    writer.writeheader()
    for row in A:
        for iid in row['rewardItemIds']:
            item = items[iid]
            hold = iid in row['contentHoldItemIds']
            is_flag = iid == 'cw4-clip-flag'
            writer.writerow({
                **item,
                'achievementId': row['id'], 'achievementName': row['name'],
                'category': row['category'], 'rarity': row['rarity'],
                'unlockType': 'achievement-after-content-approval' if hold else 'achievement',
                'contentHold': 'true' if hold else 'false',
                'conditionFormula': row['condition']['formula'],
                'progressDisplay': row['progress']['display'],
                'pricePolicy': 'locked-pending-compliance; no coin sale; suggested price 0' if is_flag else 'reward-only-not-for-sale',
                'reviewNote': row['designNote'] if hold else '',
            })

# A compact machine-readable audit; the standalone validator recomputes everything.
audit = {
    'date': DATE,
    'achievementCount': len(A),
    'mappedItemCount': len(reward_to_ach),
    'uniqueItemCount': len(items),
    'rewardCountHistogram': dict(Counter(len(row['rewardItemIds']) for row in A)),
    'rarityCounts': dict(rarity_counts),
    'categoryCounts': dict(category_counts),
    'slotCounts': dict(slot_counts),
    'ordinaryAchievements': [row['id'] for row in A if not row['contentHold']],
    'contentHoldAchievements': [row['id'] for row in A if row['contentHold']],
    'contentHoldItemIds': [iid for row in A for iid in row['contentHoldItemIds']],
    'existingIdCollisionCount': 0,
    'legacyRewardItemCollisionCount': 0,
    'checks': [
        '100 scope item identities loaded from authoritative batch/head packs',
        'every item appears exactly once in rewardItemIds and CSV',
        'every achievement has 3-6 rewards and non-empty condition/progress',
        'all new IDs use ach- prefix and avoid all scanned legacy IDs',
        'no item already listed in legacy ACHIEVEMENT_UNLOCK',
        'mor-007/cw4-clip-flag only in the content-gated civic/law achievement',
        'five subjects, collection, fragments, mastered questions, distinct cards, first-pass accuracy, streak, study, levels and challenge tracks present',
    ],
}
(HERE / 'build-audit.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps(audit, ensure_ascii=False, indent=2))
