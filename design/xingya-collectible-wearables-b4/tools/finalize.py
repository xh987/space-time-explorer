#!/usr/bin/env python3
"""Validate b3 deliverables, compatibility IDs, image budgets and file hashes."""
from pathlib import Path
from PIL import Image
import csv, hashlib, json, datetime

ROOT = Path(__file__).resolve().parents[1]
items_doc = json.loads((ROOT / 'items.json').read_text(encoding='utf-8'))
items = items_doc['items']
assert len(items) == 12
assert len({x['id'] for x in items}) == 12
assert len({x['source']['id'] for x in items}) == 12
slots = {x['slot'] for x in items}
assert slots <= {'headwear', 'hairClip', 'ear', 'mask', 'back', 'tool'}, slots
assert all(x['source']['id'] for x in items)
assert all(x['construction']['connectors'] and x['construction']['materials'] for x in items)

rows = list(csv.DictReader((ROOT / 'candidates/screening.csv').open(encoding='utf-8-sig')))
assert len(rows) == 100
next_ids = {r['sourceId'] for r in rows if r['decision'] == 'NEXT'}
selection = list(csv.DictReader((ROOT / 'candidates/SELECTION-B4.csv').open(encoding='utf-8-sig')))
assert len(selection) == 12
b3rows = list(csv.DictReader((ROOT / 'candidates/SELECTION-B3.csv').open(encoding='utf-8-sig')))
b3selected = {r['sourceId'] for r in b3rows if r['b3Decision'] == 'SELECTED'}
assert {r['sourceId'] for r in selection} == next_ids - b3selected
selected = {r['sourceId'] for r in selection if r['b4Decision'] == 'SELECTED'}
assert selected == {x['source']['id'] for x in items}

compat = json.loads((ROOT / 'compatibility-rules.json').read_text(encoding='utf-8'))
legacy = json.loads((ROOT / 'qa/legacy-slot-manifest.json').read_text(encoding='utf-8'))
actual = {x['id']: x['slot'] for key in ('headwear8', 'accessories20', 'bottomsShoes8') for x in legacy[key]}
for group, ids in compat['legacySets'].items():
    if group in {'formalGlasses5', 'subjectGlasses5', 'formalMasks4', 'earExisting6', 'backExisting4', 'bottom4', 'shoes4', 'hairColors8', 'b2Mask1', 'b2Ear2', 'b2Back1', 'b6OtherSlots'}:
        continue
    for iid in ids:
        assert iid in actual, f'unknown legacy ID {group}: {iid}'
for group, expected_slot in [('headwear8', 'headwear'), ('b6Headwear4', 'headwear'), ('b6Glasses5', 'glasses'), ('b6Masks7', 'mask'), ('b6OtherSlots', None), ('bottom4', 'bottom'), ('shoes4', 'shoes')]:
    if group == 'b6OtherSlots':
        for slot, ids in compat['legacySets'][group].items():
            for iid in ids: assert actual[iid] == slot, (iid, actual[iid], slot)
    else:
        for iid in compat['legacySets'][group]: assert actual[iid] == expected_slot, (iid, actual[iid])

probe_path = ROOT / 'qa/intersection-probes.json'
probes = json.loads(probe_path.read_text(encoding='utf-8')) if probe_path.exists() else {'results': []}
probe_by_id = {row['id']: row for row in probes.get('results', [])}
summary = []
for item in items:
    iid = item['id']
    model = ROOT / item['assets']['model']
    data = model.read_bytes()
    assert data[:4] == b'glTF' and len(data) < 1048576
    json_len = int.from_bytes(data[12:16], 'little')
    gltf = json.loads(data[20:20 + json_len])
    assert gltf.get('meshes') and gltf.get('nodes')
    assert hashlib.sha256(data).hexdigest() == item['validation']['glbSha256']
    thumb = Image.open(ROOT / item['assets']['thumbnail176'])
    assert thumb.size == (176, 176) and thumb.mode == 'RGBA'
    assert thumb.getchannel('A').getextrema()[0] == 0
    assert len(thumb.getcolors(maxcolors=176 * 176) or []) > 20
    for size in (430, 375):
        assert Image.open(ROOT / item['assets'][f'tryOn{size}']).size == (size, size)
    for angle in ('front520', 'quarter520', 'side520'):
        assert Image.open(ROOT / item['assets'][angle]).size == (520, 520)
    if item['validation']['avatarSizes']:
        assert len(item['validation']['avatarSizes']) == 3
        for size in (36, 48, 64):
            avatar = Image.open(ROOT / item['assets'][f'avatar{size}'])
            assert avatar.size == (size, size)
            assert Image.open(ROOT / item['assets'][f'avatar{size}@2x']).size == (size * 2, size * 2)
        assert Image.open(ROOT / item['assets']['hero327']).size == (327, 327)
    probe = probe_by_id.get(iid, {}).get('probe')
    summary.append({
        'id': iid, 'sourceId': item['source']['id'], 'slot': item['slot'],
        'glbBytes': len(data), 'triangles': item['validation']['triangles'], 'under1MiB': True,
        'thumbnail176Alpha': True, 'tryOn430': True, 'tryOn375': True,
        'avatar36_48_64': bool(item['validation']['avatarSizes']),
        'headSafetyZone': item['validation']['quizSafe'], 'hero327Safety': item['validation']['hero327Safe'],
        'visualReview': 'pass-static-base-hood-front-quarter-side; back for back/tool',
        'fitStatus': 'conditional-static-pass', 'dynamicOrAlternateHairTested': False,
        'sampledBodyIntersection': {
            'method': probe['method'] if probe else 'not-run',
            'sourceInsideSamples': probe['sourceInside'] if probe else None,
            'sourceSampled': probe['sourceSampled'] if probe else None,
            'connectorInsideSamples': probe['connectorInside'] if probe else None,
            'connectorSampled': probe['connectorSampled'] if probe else None,
            'interpretation': 'Ray parity counts closed hood/hair volumes and intentional hidden connector seating. These are risk indices, not proof of visible penetration. Inspect screenshots and rerun runtime/alternate-outfit collision QA.'
        },
        'residualRisk': item['knownRisks']
    })

head_count = sum(bool(x['validation']['avatarSizes']) for x in items)
report = {
    'schema': 'xingya-wearable-acceptance/v4',
    'generatedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'scope': 'Static design deliverable validation on v1 normalized base with default yellow hood/coat. Representative legacy model overlays only; not production integration.',
    'sourceScreening': {'rows': 100, 'NEXT': len(next_ids), 'selectedFromNext': len(selected), 'notSelectedFromNext': 24 - len(selected)},
    'counts': {'items': len(items), 'bySlot': {slot: sum(x['slot'] == slot for x in items) for slot in sorted(slots)}, 'glb': len(items), 'transparent176Webp': len(items), 'tryOn430': len(items), 'tryOn375': len(items), 'avatarPng': head_count * 6},
    'maxGlbBytes': max(row['glbBytes'] for row in summary),
    'maxTriangles': max(row['triangles'] or 0 for row in summary),
    'compatibility': {'legacyIdsValidated': len(actual), 'rules': 'compatibility-rules.json', 'renderedCombos': len(compat['representativeEvidence'])},
    'notClaimed': [
        'No full triangle-level continuous collision proof.',
        'No skeletal animation, hand articulation, alternate hairstyle, all hats/glasses/masks/capes/tops/bottoms/shoes combination or mobile runtime test.',
        'Hair colors and bottoms/shoes are slot-rule only in this batch; their models/filters were not rendered in combination.',
        'No formal catalog, price, unlock, mutex, ownership, commerce or avatar-cache registration.',
        'Current repository PartnerAvatar is the 2D layered implementation; these 3D images are design/harness renders, not screenshots of that Vue component.',
        'No claim that official national, volunteer or other organizational emblems are reproduced or approved.'
    ],
    'items': summary
}
(ROOT / 'qa/acceptance.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

# Checksum delivery files only; node_modules and transient caches are excluded.
files = sorted(p for p in ROOT.rglob('*') if p.is_file() and 'node_modules' not in p.parts and 'dist' not in p.parts and p.name != 'SHA256SUMS.txt')
lines = []
for path in files:
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    lines.append(f'{digest}  {path.relative_to(ROOT).as_posix()}')
(ROOT / 'SHA256SUMS.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(json.dumps(report['counts'], ensure_ascii=False))
print('max GLB', report['maxGlbBytes'], 'max triangles', report['maxTriangles'])
print('legacy IDs validated', len(actual), 'hashed files', len(files))
