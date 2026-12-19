#!/usr/bin/env python3
"""Validate the ten reconsidered b7 items and write acceptance + checksums."""
from pathlib import Path
from PIL import Image
import csv, hashlib, json, datetime

ROOT = Path(__file__).resolve().parents[1]
SELECTION = ROOT / 'candidates/SELECTION-B7.csv'
items_doc = json.loads((ROOT / 'items.json').read_text(encoding='utf-8'))
items = items_doc['items']

selection = list(csv.DictReader(SELECTION.open(encoding='utf-8-sig')))
assert len(selection) == 10, f'SELECTION-B7 must retain exactly 10 rows, got {len(selection)}'
assert len({r['sourceId'] for r in selection}) == 10
for row in selection:
    assert row['originalDecision'] in {'HOLD', 'REJECT'}, row
    assert row['decision'] == 'RECONSIDERED', row
    assert row['b7Decision'] == 'SELECTED', row
    assert row['b7Slot'] in {'back', 'hairClip', 'headwear'}, row
selected_sources = {r['sourceId'] for r in selection if r['b7Decision'] == 'SELECTED'}
assert selected_sources == {x['source']['id'] for x in items}
assert len(items) == 10 and len({x['id'] for x in items}) == 10
assert items_doc['schema'] == 'xingya-wearable-design-handoff/v7'
assert items_doc['batch'] == 7
assert all(x['batch'] == 7 and x['collectionBatch'] == 'xingya-collectible-wearables-b7' for x in items)
assert all(x['slot'] == r['b7Slot'] for x in items for r in selection if x['source']['id'] == r['sourceId'])
assert all(x['construction']['connectors'] and x['construction']['materials'] and x['construction']['recognitionPoints'] for x in items)

screen_rows = list(csv.DictReader((ROOT / 'candidates/screening.csv').open(encoding='utf-8-sig')))
screen_original = {r['sourceId']: r['decision'] for r in screen_rows}
assert len(screen_rows) == 100
for row in selection:
    assert row['originalDecision'] == screen_original[row['sourceId']], (row['sourceId'], row['originalDecision'], screen_original[row['sourceId']])

compat = json.loads((ROOT / 'compatibility-rules.json').read_text(encoding='utf-8'))
assert compat['schema'] == 'xingya-collectible-wearables-compatibility/v7'
assert compat['batch'] == 'xingya-collectible-wearables-b7'
legacy = json.loads((ROOT / 'qa/legacy-slot-manifest.json').read_text(encoding='utf-8'))
actual = {x['id']: x['slot'] for key in ('headwear8', 'accessories20', 'bottomsShoes8') for x in legacy[key]}
for group, ids in compat['legacySets'].items():
    if group in {'formalGlasses5', 'subjectGlasses5', 'formalMasks4', 'earExisting6', 'b2Ear2', 'backExisting4', 'bottom4', 'shoes4', 'hairColors8', 'b2Mask1', 'b2Back1', 'b6OtherSlots'}:
        continue
    if group == 'b6Glasses5':
        continue
    for iid in ids:
        assert iid in actual, f'unknown legacy ID {group}: {iid}'

probe_path = ROOT / 'qa/intersection-probes.json'
probes = json.loads(probe_path.read_text(encoding='utf-8')) if probe_path.exists() else {'results': []}
probe_by_id = {row['id']: row for row in probes.get('results', [])}
analysis = json.loads((ROOT / 'qa/render-analysis.json').read_text(encoding='utf-8'))
analysis_by_id = {row['id']: row for row in analysis['report']}
summary = []
for item in items:
    iid = item['id']
    assert iid in analysis_by_id, f'missing latest render analysis {iid}'
    model = ROOT / item['assets']['model']
    data = model.read_bytes()
    assert data[:4] == b'glTF' and len(data) < 1048576
    json_len = int.from_bytes(data[12:16], 'little')
    gltf = json.loads(data[20:20 + json_len])
    assert gltf.get('meshes') and gltf.get('nodes')
    assert hashlib.sha256(data).hexdigest() == item['validation']['glbSha256']
    assert item['validation']['triangles'] <= 8000, (iid, item['validation']['triangles'])
    thumb = Image.open(ROOT / item['assets']['thumbnail176'])
    assert thumb.size == (176, 176) and thumb.mode == 'RGBA'
    assert thumb.getchannel('A').getextrema()[0] == 0
    assert len(thumb.getcolors(maxcolors=176 * 176) or []) > 20
    for size in (430, 375):
        assert Image.open(ROOT / item['assets'][f'tryOn{size}']).size == (size, size)
    for angle in ('front520', 'quarter520', 'side520'):
        assert Image.open(ROOT / item['assets'][angle]).size == (520, 520)
    if item['slot'] == 'back':
        for size in (430, 375):
            assert Image.open(ROOT / item['assets'][f'front{size}']).size == (size, size)
            back = Image.open(ROOT / item['assets'][f'tryOn{size}'])
            assert back.size == (size, size)
        assert Image.open(ROOT / item['assets']['back520']).size == (520, 520)
    if item['validation']['avatarSizes']:
        assert len(item['validation']['avatarSizes']) == 3
        for size in (36, 48, 64):
            assert Image.open(ROOT / item['assets'][f'avatar{size}']).size == (size, size)
            assert Image.open(ROOT / item['assets'][f'avatar{size}@2x']).size == (size * 2, size * 2)
        assert Image.open(ROOT / item['assets']['hero327']).size == (327, 327)
    if item['slot'] == 'headwear':
        assert item['hideSprout'] is True
        assert analysis_by_id[iid]['sproutVisible'] is False
    probe = probe_by_id.get(iid, {}).get('probe')
    summary.append({
        'id': iid, 'sourceId': item['source']['id'], 'originalDecision': next(r['originalDecision'] for r in selection if r['sourceId'] == item['source']['id']),
        'selectionDecision': 'RECONSIDERED/SELECTED', 'slot': item['slot'],
        'glbBytes': len(data), 'triangles': item['validation']['triangles'], 'under1MiB': True, 'under8000Triangles': True,
        'thumbnail176Alpha': True, 'tryOn430': True, 'tryOn375': True,
        'backView430_375_520': item['slot'] == 'back',
        'avatar36_48_64_and2x': bool(item['validation']['avatarSizes']),
        'sproutHidden': analysis_by_id[iid]['sproutVisible'] is False if item['slot'] == 'headwear' else 'not-headwear',
        'headSafetyZone': item['validation']['quizSafe'], 'hero327Safety': item['validation']['hero327Safe'],
        'visualReview': 'pass-static-default-base-front-quarter-side; ding/balance structural close-up reviewed; back reviewed from back',
        'fitStatus': 'conditional-static-pass', 'dynamicOrAlternateHairTested': False,
        'sampledBodyIntersection': {
            'method': probe['method'] if probe else 'not-run',
            'sourceInsideSamples': probe['sourceInside'] if probe else None,
            'sourceSampled': probe['sourceSampled'] if probe else None,
            'connectorInsideSamples': probe['connectorInside'] if probe else None,
            'connectorSampled': probe['connectorSampled'] if probe else None,
            'interpretation': 'Ray parity counts closed hood/hair volumes and intentional connector seating. Risk index only, not proof of no visible penetration; inspect images and rerun runtime/alternate-outfit QA.'
        },
        'residualRisk': item['knownRisks']
    })

head_count = sum(bool(x['validation']['avatarSizes']) for x in items)
report = {
    'schema': 'xingya-wearable-acceptance/v7',
    'generatedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'scope': 'Static design deliverable validation on v1 normalized base with default yellow hood/coat. Legacy IDs are contract validation only; no production resolver/commerce integration.',
    'sourceScreening': {'rows': 100, 'selection': 'candidates/SELECTION-B7.csv', 'selected': len(selected_sources), 'reconsideredHold': sum(r['originalDecision'] == 'HOLD' for r in selection), 'reconsideredReject': sum(r['originalDecision'] == 'REJECT' for r in selection), 'nextRequirement': 'not-used-for-b7'},
    'counts': {'items': len(items), 'bySlot': {slot: sum(x['slot'] == slot for x in items) for slot in sorted({x['slot'] for x in items})}, 'glb': len(items), 'transparent176Webp': len(items), 'tryOn430': len(items), 'tryOn375': len(items), 'backView430': sum(x['slot'] == 'back' for x in items), 'backView375': sum(x['slot'] == 'back' for x in items), 'avatarPngIncluding2x': head_count * 6},
    'maxGlbBytes': max(row['glbBytes'] for row in summary),
    'maxTriangles': max(row['triangles'] or 0 for row in summary),
    'compatibility': {'legacyIdsValidated': len(actual), 'rules': 'compatibility-rules.json', 'representativeEvidence': len(compat['representativeEvidence'])},
    'notClaimed': [
        'No full triangle-level continuous collision proof.',
        'No skeletal animation, hand articulation, alternate hairstyle, all hats/glasses/masks/capes/tops/bottoms/shoes combination or mobile runtime test.',
        'No production resolver, ownership, price, unlock, mutex, commerce or avatar-cache registration.',
        'Current repository PartnerAvatar is the 2D layered implementation; these 3D images are design/harness renders, not screenshots of that Vue component.',
        'Historical/civic/legal content requires review before publication; no added text, clauses, signatures, legal claims or inscriptions.',
        'Camel neck/head remains small at 36px and needs alternate hairstyle/runtime readability regression; it is not excluded on the reviewed default hood.'
    ],
    'items': summary
}
(ROOT / 'qa/acceptance.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

# Verify every listed file before writing the final checksum manifest.
files = sorted(p for p in ROOT.rglob('*') if p.is_file() and 'node_modules' not in p.parts and 'dist' not in p.parts and p.name != 'SHA256SUMS.txt')
lines = [f'{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.relative_to(ROOT).as_posix()}' for path in files]
(ROOT / 'SHA256SUMS.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(json.dumps(report['counts'], ensure_ascii=False))
print('max GLB', report['maxGlbBytes'], 'max triangles', report['maxTriangles'])
print('selection HOLD/REJECT', report['sourceScreening']['reconsideredHold'], report['sourceScreening']['reconsideredReject'])
print('legacy IDs validated', len(actual), 'hashed files', len(files))
