#!/usr/bin/env python3
"""Independent validator for achievements.json + item-achievement-map.csv."""
from __future__ import annotations

import csv
import hashlib
import json
import os
import re
import tarfile
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORKSPACE = Path(os.environ.get('XINGYA_WORKSPACE', HERE.parents[1]))
ROOT = Path(os.environ.get(
    'XINGYA_PACK_ROOT',
    '/trae/shared/agv2_97119af71f6d6b53a7c27dcfc7d668e4fb3d9a15',
))
JSON_PATH = HERE / 'achievements.json'
CSV_PATH = HERE / 'item-achievement-map.csv'
REPORT_PATH = HERE / 'validation-report.json'


def scope_items() -> dict[str, dict]:
    result: dict[str, dict] = {}
    for batch in range(2, 9):
        path = ROOT / f'xingya-collectible-wearables-b{batch}/items.json'
        doc = json.loads(path.read_text(encoding='utf-8'))
        assert len(doc['items']) in (10, 12)
        for item in doc['items']:
            assert item['id'] not in result
            result[item['id']] = {'name': item['name'], 'slot': item['slot'], 'batch': f'b{batch}'}
    archive = ROOT / 'xingya-apparel-head-b1/xingya-apparel-head-b1.tar.gz'
    with tarfile.open(archive, 'r:gz') as tf:
        data = json.load(tf.extractfile('xingya-apparel-head-b1/items.json'))
    assert len(data['items']) == 18
    for item in data['items']:
        assert item['id'] not in result
        result[item['id']] = {'name': item['name'], 'slot': item['slot'], 'batch': 'ah1'}
    assert len(result) == 100
    return result


def main() -> None:
    checks: list[dict] = []

    def check(name: str, condition: bool, detail='') -> None:
        checks.append({'name': name, 'pass': bool(condition), 'detail': str(detail)})
        if not condition:
            raise AssertionError(f'{name}: {detail}')

    doc = json.loads(JSON_PATH.read_text(encoding='utf-8'))
    achievements = doc['achievements']
    expected = scope_items()
    check('scope exactly 100 authoritative item IDs', len(expected) == 100, len(expected))

    ids = [a['id'] for a in achievements]
    check('achievement IDs unique', len(ids) == len(set(ids)), len(ids))
    check('all achievement IDs have ach- prefix', all(i.startswith('ach-') for i in ids))
    check('no empty achievement list', len(achievements) > 0)

    required = {'id', 'name', 'desc', 'category', 'rarity', 'condition', 'progress', 'rewardItemIds'}
    for a in achievements:
        check(f'{a["id"]} required fields', required <= set(a), sorted(required - set(a)))
        check(f'{a["id"]} reward count 3-6', 3 <= len(a['rewardItemIds']) <= 6, len(a['rewardItemIds']))
        c = a['condition']
        check(f'{a["id"]} condition complete',
              bool(c.get('metric')) and c.get('operator') == '>=' and isinstance(c.get('target'), int)
              and bool(c.get('formula')) and bool(c.get('counting')), c.get('formula'))
        p = a['progress']
        check(f'{a["id"]} progress complete', bool(p.get('fields')) and bool(p.get('display')) and bool(p.get('percentageFormula')))
        check(f'{a["id"]} rarity valid', a['rarity'] in {'common', 'rare', 'epic', 'legendary', 'mythic'})
        check(f'{a["id"]} category valid', bool(a['category']))
        if c['metric'] == 'firstPassAccuracy30d':
            check(f'{a["id"]} accuracy has sample and rate',
                  c.get('sample') in (100, 500) and c.get('rate') in (75, 90)
                  and c.get('firstCorrectOnly') is True and c.get('window') == 'rolling-local-30-days')
        if c['metric'] == 'subjectCorrectDistinct':
            check(f'{a["id"]} subject key valid', c.get('subject') in {'history', 'geography', 'morality', 'biology', 'chemistry'})

    bindings: dict[str, list[str]] = defaultdict(list)
    for a in achievements:
        for iid in a['rewardItemIds']:
            bindings[iid].append(a['id'])
    check('no duplicate item binding', all(len(v) == 1 for v in bindings.values()),
          {k: v for k, v in bindings.items() if len(v) != 1})
    check('no unknown reward IDs', not (set(bindings) - set(expected)), sorted(set(bindings) - set(expected)))
    check('no missing item binding', not (set(expected) - set(bindings)), sorted(set(expected) - set(bindings)))
    check('100 reward bindings', len(bindings) == 100, len(bindings))

    with CSV_PATH.open(encoding='utf-8-sig', newline='') as f:
        rows = list(csv.DictReader(f))
    check('CSV has 100 rows', len(rows) == 100, len(rows))
    check('CSV IDs unique', len({r['itemId'] for r in rows}) == 100)
    check('CSV exactly matches scope', {r['itemId'] for r in rows} == set(expected))
    ach_by_id = {a['id']: a for a in achievements}
    for r in rows:
        a = ach_by_id[r['achievementId']]
        check(f'CSV {r["itemId"]} achievement agrees', r['itemId'] in a['rewardItemIds'])
        check(f'CSV {r["itemId"]} name agrees', r['itemName'] == expected[r['itemId']]['name'])
        should_hold = r['itemId'] in a['contentHoldItemIds']
        check(f'CSV {r["itemId"]} hold agrees', (r['contentHold'] == 'true') == should_hold)
        check(f'CSV {r["itemId"]} formula agrees', r['conditionFormula'] == a['condition']['formula'])

    source = (WORKSPACE / 'src/utils/achievements.js').read_text(encoding='utf-8')
    legacy_ids = set(re.findall(r"\bid:\s*['\"]([^'\"]+)['\"]", source))
    check('no collision with legacy achievement IDs', not (set(ids) & legacy_ids), sorted(set(ids) & legacy_ids))
    check('challenge_star_300 remains present', 'challenge_star_300' in legacy_ids)
    check('new challenge 300 uses ach- prefix', 'ach-challenge-stars-300' in ids and 'ach-challenge-stars-300' not in legacy_ids)

    partner = (WORKSPACE / 'src/utils/partnerItems.js').read_text(encoding='utf-8')
    block = partner.split('const ACHIEVEMENT_UNLOCK = {', 1)[1].split('}', 1)[0]
    old_items = set(re.findall(r"['\"]([^'\"]+)['\"]\s*:\s*\{\s*achievement:", block))
    check('no collision with legacy item rewards', not (set(bindings) & old_items), sorted(set(bindings) & old_items))

    # Full-src textual reference check: these are design IDs, not yet registered.
    referenced_in_src = []
    for source_file in (WORKSPACE / 'src').rglob('*'):
        if not source_file.is_file() or source_file.suffix not in {'.js', '.vue', '.json', '.mjs', '.ts'}:
            continue
        try:
            text = source_file.read_text(encoding='utf-8')
        except UnicodeDecodeError:
            continue
        for iid in bindings:
            if iid in text:
                referenced_in_src.append(f'{iid}@{source_file.relative_to(WORKSPACE)}')
    check('100 item IDs have no existing src references', not referenced_in_src, referenced_in_src[:30])

    flag = 'cw4-clip-flag'
    flag_achievements = [a['id'] for a in achievements if flag in a['rewardItemIds']]
    check('flag has exactly one binding', flag_achievements == ['ach-content-civic-law-review'], flag_achievements)
    flag_ach = ach_by_id[flag_achievements[0]]
    check('flag is content-held and not ordinary', flag in flag_ach['contentHoldItemIds'] and flag_ach['contentHold'] is True)
    check('flag no coin sale in CSV', next(r for r in rows if r['itemId'] == flag)['pricePolicy'].startswith('locked-pending-compliance'))
    check('all held items are in held achievement',
          all((iid in a['contentHoldItemIds']) == a['contentHold'] for a in achievements for iid in a['rewardItemIds']))
    check('ordinary tracks do not contain held items',
          all(not a['contentHoldItemIds'] for a in achievements if not a['contentHold']))

    categories = Counter(a['category'] for a in achievements)
    for category in ['subject', 'collection', 'challenge', 'accuracy', 'study', 'streak', 'levels', 'wrong', 'cards']:
        check(f'category track present: {category}', categories[category] >= 1)
    subjects = {a['condition'].get('subject') for a in achievements if a['condition']['metric'] == 'subjectCorrectDistinct'}
    check('five subject tracks present', {'history', 'geography', 'morality', 'biology', 'chemistry'} <= subjects, sorted(subjects))

    capacity = doc['questionBankCapacityAudit']['uniqueQuestionIdsBySubject']
    check('question capacity covers distinct thresholds',
          all(capacity[s] >= 300 for s in ['history', 'geography', 'morality', 'biology', 'chemistry']))
    visibility = (WORKSPACE / 'src/utils/subjectVisibility.js').read_text(encoding='utf-8')
    check('biology/chemistry currently visible',
          re.search(r'biology:\s*true', visibility) and re.search(r'chemistry:\s*true', visibility))
    check('subject visibility regression note recorded',
          'visibility switch' in doc['questionBankCapacityAudit']['reachabilityAudit'])

    # Verify the actual current bank counts used by the capacity audit.
    quiz_root = WORKSPACE / 'src/static/quiz'
    manifest = json.loads((quiz_root / 'manifest.json').read_text(encoding='utf-8'))
    book_map = json.loads((WORKSPACE / 'src/packageQuiz/quizKit/quiz-book-map.json').read_text(encoding='utf-8'))
    actual: dict[str, set] = defaultdict(set)
    for entry in book_map:
        book = manifest['books'][entry['id']]
        data = json.loads((quiz_root / book['f']).read_text(encoding='utf-8'))
        questions = data if isinstance(data, list) else data.get('questions', [])
        for q in questions:
            if q.get('id'):
                actual[entry['subject']].add(q['id'])
    actual_counts = {s: len(v) for s, v in actual.items()}
    check('capacity audit matches current quiz assets', actual_counts == capacity,
          {'recorded': capacity, 'actual': actual_counts})

    report = {
        'status': 'PASS',
        'date': '2026-12-20',
        'checksPassed': len(checks),
        'achievementCount': len(achievements),
        'mappedItems': len(bindings),
        'rewardCounts': dict(Counter(len(a['rewardItemIds']) for a in achievements)),
        'rarityCounts': dict(Counter(a['rarity'] for a in achievements)),
        'ordinaryAchievements': sum(not a['contentHold'] for a in achievements),
        'contentHoldAchievements': sum(a['contentHold'] for a in achievements),
        'contentHoldItems': sum(len(a['contentHoldItemIds']) for a in achievements),
        'categoryCounts': dict(categories),
        'questionBankUniqueIds': actual_counts,
        'files': {
            'achievements.json': hashlib.sha256(JSON_PATH.read_bytes()).hexdigest(),
            'item-achievement-map.csv': hashlib.sha256(CSV_PATH.read_bytes()).hexdigest(),
        },
        'notes': [
            'Validation covers design data and source-ID collision, not runtime implementation.',
            'Biology/chemistry entry reachability remains a product/development gate.',
            'No business code was modified by this validator.',
        ],
        'checks': checks,
    }
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({k: v for k, v in report.items() if k != 'checks'}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
